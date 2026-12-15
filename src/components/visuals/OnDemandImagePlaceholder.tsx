import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { saveGeneratedImageRecord } from '@/services/visuals/GeneratedImagesStore';

export interface VisualPlaceholderSpec {
  id: string;
  title: string;
  description: string;
  imagePrompt: string;
  visualType?: 'illustration' | 'diagram' | 'cross_section';
  subject?: string;
}

interface OnDemandImagePlaceholderProps {
  spec: VisualPlaceholderSpec;
  feature: 'notes' | 'chat' | 'live_teacher';
  sourceId?: string;
}

const API_BASE =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/ai`
    : 'https://learny-nu.vercel.app/api/ai';

const STORAGE_PREFIX = '@learnymol_visual_img_v1_';

export function OnDemandImagePlaceholder({
  spec,
  feature,
  sourceId,
}: OnDemandImagePlaceholderProps) {
  const { colors, isDark } = useTheme();
  const { profile } = useApp();
  const router = useRouter();

  const cacheKey = `${STORAGE_PREFIX}${sourceId || 'global'}_${spec.id}`;
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [remainingImages, setRemainingImages] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    setImgLoaded(false);
    setImgFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [loading]);

  // Restore persisted image so reopening notes never regenerates automatically
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(cacheKey)
      .then((saved) => {
        if (active && saved) setImageUrl(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cacheKey]);

  const handleGenerate = async (isRegenerate = false) => {
    if (inFlightRef.current || loading) return;
    inFlightRef.current = true;
    setLoading(true);
    setErrorCode(null);
    setErrorMsg(null);

    const requestId = `${spec.id}-${isRegenerate ? Date.now() : 'v1'}`;
    const commonPayload = {
      subject: spec.subject || 'Science',
      topic: spec.title,
      userId: profile.id || profile.email || profile.username || 'student',
      planTier: profile.planTier || 'free',
      feature,
      sourceId: sourceId || spec.id,
      requestId,
    };

    try {
      const res = await fetch(`${API_BASE}?route=generate-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...commonPayload,
          prompt: spec.imagePrompt || spec.description || spec.title,
          async: true,
          forceRegenerate: isRegenerate,
        }),
      });
      let data = await res.json();
      if (!res.ok) {
        if (mountedRef.current) {
          setErrorCode(data?.code || 'FAILED');
          setErrorMsg(
            data?.error ||
              'Could not generate this illustration right now. No coins or image allowance were deducted.'
          );
        }
        return;
      }

      // Client-side polling prevents Vercel serverless timeouts on slower image renders
      if (data?.status === 'pending' && data?.pollUrl) {
        const pollUrl = String(data.pollUrl);
        const model = String(data.model || '');
        for (let attempt = 0; attempt < 45; attempt++) {
          if (!mountedRef.current) return;
          await new Promise((r) => setTimeout(r, 2000));
          if (!mountedRef.current) return;
          const pollRes = await fetch(`${API_BASE}?route=generate-image-poll`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...commonPayload,
              pollUrl,
              model,
            }),
          });
          const pollData = await pollRes.json().catch(() => ({}));
          if (!pollRes.ok) {
            if (mountedRef.current) {
              setErrorCode(pollData?.code || 'FAILED');
              setErrorMsg(
                pollData?.error ||
                  'Image generation failed. No coins or allowance were deducted. Tap Retry.'
              );
            }
            return;
          }
          if (pollData?.status === 'succeeded' && pollData?.imageUrl) {
            data = pollData;
            break;
          }
          if (pollData?.status === 'failed') {
            if (mountedRef.current) {
              setErrorCode('FAILED');
              setErrorMsg(
                pollData?.error ||
                  'Could not finish generating this illustration. No allowance was deducted.'
              );
            }
            return;
          }
        }
      }

      if (data?.imageUrl) {
        if (mountedRef.current) {
          setImageUrl(data.imageUrl);
          if (typeof data?.usage?.remainingThisMonth === 'number') {
            setRemainingImages(data.usage.remainingThisMonth);
          }
        }
        await AsyncStorage.setItem(cacheKey, String(data.imageUrl)).catch(() => {});
        await saveGeneratedImageRecord({
          id: `${sourceId || 'global'}_${spec.id}_${Date.now()}`,
          title: spec.title,
          description: spec.description,
          imageUrl: String(data.imageUrl),
          subject: spec.subject || 'General',
          feature,
          sourceId,
        });
      } else if (mountedRef.current) {
        setErrorCode('FAILED');
        setErrorMsg('Image is taking longer than expected. No allowance was deducted — tap Retry.');
      }
    } catch {
      if (mountedRef.current) {
        setErrorCode('NETWORK');
        setErrorMsg('Connection interrupted — no allowance was deducted. Tap Retry.');
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.035)' : '#FFFBF8',
          borderColor: colors.border,
        },
      ]}
    >
      {/* Compact Header Row */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconBox,
            { backgroundColor: isDark ? 'rgba(240,120,103,0.18)' : '#FEECE9' },
          ]}
        >
          <Ionicons name="image-outline" size={16} color={colors.coral} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {spec.title}
          </Text>
          <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
            {spec.description}
          </Text>
        </View>

        {!imageUrl && (
          <AnimatedPressable
            onPress={() => handleGenerate(false)}
            disabled={loading}
            style={[
              styles.genBtn,
              { backgroundColor: colors.coral, opacity: loading ? 0.7 : 1 },
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="sparkles-outline" size={13} color="#FFFFFF" />
                <Text style={styles.genBtnText}>Generate Image</Text>
              </>
            )}
          </AnimatedPressable>
        )}
      </View>

      {/* Loading Animation Card while generating */}
      {loading && !imageUrl && (
        <View
          style={[
            styles.loadingBox,
            {
              backgroundColor: isDark ? 'rgba(240,120,103,0.12)' : '#FFF5F3',
              borderColor: isDark ? 'rgba(240,120,103,0.35)' : '#FECACA',
            },
          ]}
        >
          <ActivityIndicator size="small" color={colors.coral} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.loadingTitle, { color: colors.text }]}>
              Sketching your educational diagram... {elapsedSec > 0 ? `${elapsedSec}s` : ''}
            </Text>
            <Text style={[styles.loadingSub, { color: colors.textSecondary }]}>
              Rendering high-resolution labeled diagram (usually 15–30s)
            </Text>
          </View>
        </View>
      )}

      {/* Error / Upgrade / Allowance Feedback */}
      {errorMsg && (
        <View
          style={[
            styles.errBox,
            {
              backgroundColor:
                errorCode === 'UPGRADE_REQUIRED'
                  ? isDark
                    ? 'rgba(124,92,250,0.16)'
                    : '#F5F3FF'
                  : isDark
                    ? 'rgba(239,68,68,0.15)'
                    : '#FEF2F2',
              borderColor: errorCode === 'UPGRADE_REQUIRED' ? colors.purple : '#FCA5A5',
            },
          ]}
        >
          <Text style={[styles.errText, { color: colors.text }]}>{errorMsg}</Text>
          {errorCode === 'UPGRADE_REQUIRED' || errorCode === 'ALLOWANCE_EXHAUSTED' ? (
            <AnimatedPressable
              onPress={() => router.push('/wallet' as never)}
              style={[styles.inlineAction, { backgroundColor: colors.purple }]}
            >
              <Text style={styles.inlineActionText}>View Plans</Text>
            </AnimatedPressable>
          ) : (
            <AnimatedPressable
              onPress={() => handleGenerate(false)}
              style={[styles.inlineAction, { backgroundColor: colors.coral }]}
            >
              <Text style={styles.inlineActionText}>Retry</Text>
            </AnimatedPressable>
          )}
        </View>
      )}

      {/* Generated Image Display + View / Regenerate Controls */}
      {imageUrl && (() => {
        const displayUri =
          imageUrl.startsWith('https://') &&
          (imageUrl.includes('.aliyuncs.com/') || imageUrl.includes('atlascloud.ai/')) &&
          !imageUrl.includes('route=proxy-image')
            ? `${API_BASE}?route=proxy-image&url=${encodeURIComponent(imageUrl)}`
            : imageUrl;
        return (
          <View style={styles.imgWrap}>
            <AnimatedPressable
              onPress={() => setViewerOpen(true)}
              scaleTo={0.985}
              style={{ width: '100%' }}
            >
              <View style={styles.previewFrame}>
                {!imgLoaded && !imgFailed && (
                  <View style={styles.imgSpinnerOverlay}>
                    <ActivityIndicator size="small" color={colors.coral} />
                    <Text style={[styles.loadingSub, { color: '#475569' }]}>
                      Loading diagram...
                    </Text>
                  </View>
                )}
                {imgFailed ? (
                  <View style={styles.imgSpinnerOverlay}>
                    <Ionicons name="image-outline" size={24} color={colors.coral} />
                    <Text style={[styles.loadingSub, { color: '#475569' }]}>
                      Could not load image — tap Regenerate
                    </Text>
                  </View>
                ) : Platform.OS === 'web' ? (
                  React.createElement('img', {
                    src: displayUri,
                    alt: spec.title,
                    onLoad: () => {
                      setImgLoaded(true);
                      setImgFailed(false);
                    },
                    onError: () => {
                      setImgLoaded(true);
                      setImgFailed(true);
                    },
                    style: {
                      width: '100%',
                      height: 220,
                      objectFit: 'contain',
                      borderRadius: 12,
                      backgroundColor: '#FFFFFF',
                      display: 'block',
                    },
                  })
                ) : (
                  <Image
                    source={{ uri: displayUri }}
                    style={styles.previewImg}
                    resizeMode="contain"
                    onLoad={() => {
                      setImgLoaded(true);
                      setImgFailed(false);
                    }}
                    onError={() => {
                      setImgLoaded(true);
                      setImgFailed(true);
                    }}
                  />
                )}
              </View>
            </AnimatedPressable>
            <View style={styles.imgFooter}>
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                Educational Illustration
                {remainingImages !== null && remainingImages > 0
                  ? ` · ${remainingImages} left this month`
                  : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <AnimatedPressable
                  onPress={() => setViewerOpen(true)}
                  style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Ionicons name="expand-outline" size={13} color={colors.text} />
                  <Text style={[styles.smallBtnText, { color: colors.text }]}>View</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => handleGenerate(true)}
                  disabled={loading}
                  style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={colors.coral} />
                  ) : (
                    <>
                      <Ionicons name="refresh-outline" size={13} color={colors.text} />
                      <Text style={[styles.smallBtnText, { color: colors.text }]}>Regenerate</Text>
                    </>
                  )}
                </AnimatedPressable>
              </View>
            </View>
          </View>
        );
      })()}

      {/* Fullscreen Image Viewer */}
      <Modal visible={viewerOpen} transparent animationType="fade">
        <SafeAreaView style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {spec.title}
            </Text>
            <AnimatedPressable
              onPress={() => setViewerOpen(false)}
              style={styles.closeBtn}
              accessibilityLabel="Close image viewer"
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </AnimatedPressable>
          </View>
          {imageUrl && (() => {
            const fullUri =
              imageUrl.startsWith('https://') &&
              (imageUrl.includes('.aliyuncs.com/') || imageUrl.includes('atlascloud.ai/')) &&
              !imageUrl.includes('route=proxy-image')
                ? `${API_BASE}?route=proxy-image&url=${encodeURIComponent(imageUrl)}`
                : imageUrl;
            return Platform.OS === 'web' ? (
              React.createElement('img', {
                src: fullUri,
                alt: spec.title,
                style: {
                  width: '100%',
                  height: '85vh',
                  objectFit: 'contain',
                  display: 'block',
                  margin: '0 auto',
                },
              })
            ) : (
              <Image source={{ uri: fullUri }} style={styles.fullImg} resizeMode="contain" />
            );
          })()}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 11,
    gap: 9,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13.5, fontWeight: '800', lineHeight: 18 },
  desc: { fontSize: 11.5, lineHeight: 16 },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 99,
  },
  genBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  loadingTitle: { fontSize: 12.5, fontWeight: '800' },
  loadingSub: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
  },
  errText: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  inlineAction: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  inlineActionText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  imgWrap: { gap: 7 },
  previewFrame: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
  },
  imgSpinnerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    zIndex: 2,
  },
  previewImg: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  imgFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  caption: { fontSize: 11, fontWeight: '600', flex: 1 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
  },
  smallBtnText: { fontSize: 11.5, fontWeight: '800' },
  modalWrap: { flex: 1, backgroundColor: 'rgba(10,14,18,0.95)', padding: 14 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', flex: 1 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImg: { flex: 1, width: '100%' },
});
