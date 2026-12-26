import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

// Native-only WebView (not bundled into the web build)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const NativeWebView: React.ComponentType<any> | null =
  Platform.OS === 'web' ? null : require('react-native-webview').WebView;

export interface EducationalVideoItem {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  embedUrl: string;
  watchUrl: string;
}

interface YouTubeVideoSectionProps {
  topic: string;
  subject: string;
  level?: string;
  mode: 'lesson' | 'practical';
  layout?: 'horizontal' | 'vertical';
}

const YT_CACHE_PREFIX = '@learnymol_yt_v2_';
const PLAYER_ORIGIN = 'https://learny-nu.vercel.app';

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) return '/api/ai';
  return 'https://learny-nu.vercel.app/api/ai';
}

function buildPlayerHtml(videoId: string): string {
  const src =
    `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&fs=1` +
    `&enablejsapi=1&origin=${encodeURIComponent(PLAYER_ORIGIN)}`;
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}
iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}</style>
</head><body>
<iframe src="${src}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
</body></html>`;
}

export function YouTubeVideoSection({
  topic,
  subject,
  level = 'O-Level',
  mode,
  layout = 'horizontal',
}: YouTubeVideoSectionProps) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const [videos, setVideos] = useState<EducationalVideoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [activeVideo, setActiveVideo] = useState<EducationalVideoItem | null>(null);
  const [isLandscape, setIsLandscape] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const variantRef = useRef(0);
  const pageTokenRef = useRef<string | null>(null);

  const cleanTopic = topic.trim();
  const cacheKey = `${YT_CACHE_PREFIX}${mode}_${subject}_${cleanTopic}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .slice(0, 96);

  const fetchVideos = useCallback(
    async (opts: { reload: boolean }) => {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('youtube-search')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: cleanTopic,
          subject,
          level,
          mode,
          variant: variantRef.current,
          pageToken: opts.reload ? pageTokenRef.current ?? undefined : undefined,
          excludeIds: opts.reload ? Array.from(seenIdsRef.current) : [],
        }),
      });
      const data = await res.json();
      return {
        ok: res.ok,
        videos: (Array.isArray(data?.videos) ? data.videos : []) as EducationalVideoItem[],
        nextPageToken: (data?.nextPageToken as string | null) ?? null,
        error: data?.error ? String(data.error) : null,
      };
    },
    [cleanTopic, subject, level, mode]
  );

  useEffect(() => {
    if (!cleanTopic || cleanTopic.length < 3) return;
    let mounted = true;
    setActiveVideo(null);
    setErrorMsg(null);
    seenIdsRef.current = new Set();
    variantRef.current = 0;
    pageTokenRef.current = null;

    (async () => {
      try {
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as EducationalVideoItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            parsed.forEach((v) => seenIdsRef.current.add(v.videoId));
            if (mounted) setVideos(parsed);
            return;
          }
        }
      } catch {
        // ignore cache read error
      }

      if (mounted) setLoading(true);
      try {
        const r = await fetchVideos({ reload: false });
        if (r.ok && r.videos.length > 0) {
          r.videos.forEach((v) => seenIdsRef.current.add(v.videoId));
          pageTokenRef.current = r.nextPageToken;
          if (mounted) setVideos(r.videos);
          AsyncStorage.setItem(cacheKey, JSON.stringify(r.videos)).catch(() => {});
        } else if (r.error && mounted) {
          setErrorMsg(r.error);
        }
      } catch {
        // silent offline fallback
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [cacheKey, cleanTopic, fetchVideos]);

  // Reload: fetch a fresh, different batch of videos on the same topic
  const handleReload = async () => {
    if (reloading || !cleanTopic) return;
    setReloading(true);
    setErrorMsg(null);
    try {
      let r = await fetchVideos({ reload: true });
      if (r.videos.length === 0) {
        // Rotate to a different search phrasing for this topic and try again
        variantRef.current += 1;
        pageTokenRef.current = null;
        r = await fetchVideos({ reload: true });
      }
      if (r.videos.length > 0) {
        r.videos.forEach((v) => seenIdsRef.current.add(v.videoId));
        pageTokenRef.current = r.nextPageToken;
        if (!r.nextPageToken) variantRef.current += 1;
        setVideos(r.videos);
        AsyncStorage.setItem(cacheKey, JSON.stringify(r.videos)).catch(() => {});
      } else {
        setErrorMsg(r.error || 'No more new videos found for this topic right now.');
      }
    } catch {
      setErrorMsg('Could not reload videos. Check your internet connection.');
    } finally {
      setReloading(false);
    }
  };

  const lockOrientation = async (landscape: boolean) => {
    setIsLandscape(landscape);
    if (Platform.OS === 'web') return;
    try {
      await ScreenOrientation.lockAsync(
        landscape ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP
      );
    } catch {
      // device may restrict orientation lock
    }
  };

  const handlePlay = (vid: EducationalVideoItem) => {
    if (Platform.OS === 'web') {
      setActiveVideo((curr) => (curr?.videoId === vid.videoId ? null : vid));
      return;
    }
    setActiveVideo(vid);
  };

  const closePlayer = async () => {
    setActiveVideo(null);
    if (isLandscape) await lockOrientation(false);
  };

  // Always restore portrait if the component unmounts while landscape
  useEffect(() => {
    return () => {
      if (Platform.OS !== 'web') {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      }
    };
  }, []);

  if (!loading && videos.length === 0 && !errorMsg) {
    return null;
  }

  const playerHeight = isLandscape ? height : Math.round((width * 9) / 16);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: '#FEE2E2' }]}>
          <Ionicons name="logo-youtube" size={16} color="#DC2626" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '900' }} numberOfLines={1}>
            {mode === 'practical' ? 'Real Lab Demonstration Videos' : 'Video Lessons'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }} numberOfLines={2}>
            {mode === 'practical'
              ? 'Watch real laboratory teachers perform this experiment'
              : `Curated YouTube explanations for ${topic}`}
          </Text>
        </View>
        <AnimatedPressable
          onPress={handleReload}
          disabled={reloading || loading}
          style={[styles.reloadBtn, { backgroundColor: colors.surfaceCoralSoft }]}
          accessibilityLabel="Load different videos"
        >
          {reloading ? (
            <ActivityIndicator size="small" color={colors.coral} />
          ) : (
            <Ionicons name="refresh" size={15} color={colors.coral} />
          )}
          <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '900' }}>
            {reloading ? 'Finding' : 'More'}
          </Text>
        </AnimatedPressable>
      </View>

      {loading && videos.length === 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
          <ActivityIndicator size="small" color={colors.coral} />
          <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
            Finding educational videos...
          </Text>
        </View>
      )}

      {errorMsg && (
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{errorMsg}</Text>
      )}

      {/* Inline Embedded Player on Web when a video is tapped */}
      {Platform.OS === 'web' && activeVideo && (
        <View style={styles.iframeBox}>
          {React.createElement('iframe', {
            src: `https://www.youtube.com/embed/${activeVideo.videoId}?autoplay=1&rel=0&modestbranding=1&fs=1`,
            style: { width: '100%', aspectRatio: '16 / 9', border: 'none', borderRadius: 12 },
            allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
            allowFullScreen: true,
          })}
        </View>
      )}

      {videos.length > 0 && layout === 'vertical' && (
        <View style={{ gap: 14 }}>
          {videos.map((v) => {
            const playing = activeVideo?.videoId === v.videoId;
            const channelInitial = (v.channelTitle || 'Y').trim().charAt(0).toUpperCase();
            return (
              <AnimatedPressable
                key={v.videoId}
                onPress={() => handlePlay(v)}
                style={[
                  styles.videoCard,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: playing ? colors.coral : colors.border,
                    borderWidth: playing ? 2 : 1,
                  },
                ]}
              >
                <View style={styles.thumbWrap}>
                  <Image source={{ uri: v.thumbnailUrl }} style={styles.thumb} resizeMode="cover" />
                  <View style={styles.playOverlay}>
                    <Ionicons name={playing ? 'pause' : 'play'} size={22} color="#FFFFFF" />
                  </View>
                  {playing && (
                    <View style={styles.playingBadge}>
                      <Text style={styles.playingBadgeText}>NOW PLAYING</Text>
                    </View>
                  )}
                </View>
                <View style={styles.ytMetaRow}>
                  <View style={[styles.channelAvatar, { backgroundColor: colors.coral }]}>
                    <Text style={styles.channelAvatarText}>{channelInitial}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={{ color: colors.text, fontSize: 13.5, fontWeight: '800', lineHeight: 18 }}
                      numberOfLines={2}
                    >
                      {v.title}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                      {v.channelTitle} · Educational Video
                    </Text>
                  </View>
                </View>
              </AnimatedPressable>
            );
          })}
        </View>
      )}

      {videos.length > 0 && layout === 'horizontal' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {videos.map((v) => {
            const playing = activeVideo?.videoId === v.videoId;
            return (
              <AnimatedPressable
                key={v.videoId}
                onPress={() => handlePlay(v)}
                style={[
                  styles.videoCardHorizontal,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: playing ? colors.coral : colors.border,
                    borderWidth: playing ? 2 : 1,
                  },
                ]}
              >
                <View style={styles.thumbWrapHorizontal}>
                  <Image source={{ uri: v.thumbnailUrl }} style={styles.thumb} resizeMode="cover" />
                  <View style={styles.playOverlayHorizontal}>
                    <Ionicons name={playing ? 'pause' : 'play'} size={18} color="#FFFFFF" />
                  </View>
                </View>
                <View style={{ padding: 9, gap: 3 }}>
                  <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800', lineHeight: 17 }} numberOfLines={2}>
                    {v.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }} numberOfLines={1}>
                    {v.channelTitle}
                  </Text>
                </View>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      )}

      {/* In-App Native Video Player (stays inside LearnyMol, supports landscape) */}
      {Platform.OS !== 'web' && NativeWebView && (
        <Modal
          visible={Boolean(activeVideo)}
          animationType="fade"
          transparent={false}
          onRequestClose={closePlayer}
          supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
          statusBarTranslucent
        >
          <StatusBar hidden={isLandscape} barStyle="light-content" />
          <View style={styles.playerScreen}>
            {!isLandscape && (
              <View style={styles.playerTopBar}>
                <AnimatedPressable onPress={closePlayer} style={styles.playerIconBtn} accessibilityLabel="Close video">
                  <Ionicons name="chevron-down" size={22} color="#FFFFFF" />
                </AnimatedPressable>
                <Text style={styles.playerTitle} numberOfLines={1}>
                  {activeVideo?.title}
                </Text>
                <AnimatedPressable
                  onPress={() => lockOrientation(true)}
                  style={styles.playerIconBtn}
                  accessibilityLabel="Rotate to landscape"
                >
                  <Ionicons name="phone-landscape-outline" size={20} color="#FFFFFF" />
                </AnimatedPressable>
              </View>
            )}

            <View style={{ width: '100%', height: playerHeight, backgroundColor: '#000' }}>
              {activeVideo && (
                <NativeWebView
                  key={activeVideo.videoId}
                  source={{ html: buildPlayerHtml(activeVideo.videoId), baseUrl: PLAYER_ORIGIN }}
                  style={{ flex: 1, backgroundColor: '#000' }}
                  javaScriptEnabled
                  domStorageEnabled
                  allowsFullscreenVideo
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction={false}
                  setSupportMultipleWindows={false}
                  originWhitelist={['*']}
                  onShouldStartLoadWithRequest={(req: { url: string }) => {
                    const u = req.url || '';
                    // Keep playback inside the app: block navigation out to the YouTube website/app
                    if (/youtube\.com\/watch|youtu\.be\/|m\.youtube\.com|vnd\.youtube|intent:/i.test(u)) {
                      return false;
                    }
                    return true;
                  }}
                />
              )}

              {isLandscape && (
                <View style={styles.landscapeControls} pointerEvents="box-none">
                  <AnimatedPressable
                    onPress={() => lockOrientation(false)}
                    style={styles.playerIconBtn}
                    accessibilityLabel="Back to portrait"
                  >
                    <Ionicons name="phone-portrait-outline" size={19} color="#FFFFFF" />
                  </AnimatedPressable>
                  <AnimatedPressable onPress={closePlayer} style={styles.playerIconBtn} accessibilityLabel="Close video">
                    <Ionicons name="close" size={20} color="#FFFFFF" />
                  </AnimatedPressable>
                </View>
              )}
            </View>

            {!isLandscape && activeVideo && (
              <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
                <Text style={{ color: '#F8FAFC', fontSize: 16, fontWeight: '900', lineHeight: 22 }}>
                  {activeVideo.title}
                </Text>
                <Text style={{ color: '#94A3B8', fontSize: 12.5, fontWeight: '700' }}>{activeVideo.channelTitle}</Text>

                <AnimatedPressable onPress={() => lockOrientation(true)} style={styles.landscapeCta}>
                  <Ionicons name="phone-landscape-outline" size={17} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>Watch in Landscape</Text>
                </AnimatedPressable>

                {videos.filter((v) => v.videoId !== activeVideo.videoId).length > 0 && (
                  <Text style={{ color: '#CBD5E1', fontSize: 12.5, fontWeight: '900', marginTop: 6 }}>UP NEXT</Text>
                )}
                {videos
                  .filter((v) => v.videoId !== activeVideo.videoId)
                  .map((v) => (
                    <AnimatedPressable key={v.videoId} onPress={() => setActiveVideo(v)} style={styles.upNextRow}>
                      <Image source={{ uri: v.thumbnailUrl }} style={styles.upNextThumb} />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={{ color: '#F1F5F9', fontSize: 12.5, fontWeight: '800' }} numberOfLines={2}>
                          {v.title}
                        </Text>
                        <Text style={{ color: '#94A3B8', fontSize: 11 }} numberOfLines={1}>
                          {v.channelTitle}
                        </Text>
                      </View>
                    </AnimatedPressable>
                  ))}

                <AnimatedPressable onPress={handleReload} disabled={reloading} style={styles.moreVideosBtn}>
                  {reloading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="refresh" size={16} color="#FFFFFF" />
                  )}
                  <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>
                    {reloading ? 'Finding more videos...' : 'Load Different Videos'}
                  </Text>
                </AnimatedPressable>
              </ScrollView>
            )}
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 13, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconBadge: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  reloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    minWidth: 70,
    justifyContent: 'center',
  },
  iframeBox: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  videoCard: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  videoCardHorizontal: { width: 224, borderRadius: 14, overflow: 'hidden' },
  thumbWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  thumbWrapHorizontal: { width: '100%', height: 122, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  thumb: { width: '100%', height: '100%' },
  playOverlay: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(220,38,38,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOverlayHorizontal: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(220,38,38,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playingBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  playingBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  ytMetaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 11 },
  channelAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  channelAvatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  playerScreen: { flex: 1, backgroundColor: '#0B0F17' },
  playerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 38,
    paddingBottom: 10,
  },
  playerTitle: { flex: 1, color: '#F8FAFC', fontSize: 14, fontWeight: '800' },
  playerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeControls: {
    position: 'absolute',
    top: 12,
    right: 14,
    flexDirection: 'row',
    gap: 10,
  },
  landscapeCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#DC2626',
    paddingVertical: 11,
    borderRadius: 999,
  },
  upNextRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  upNextThumb: { width: 120, height: 68, borderRadius: 10, backgroundColor: '#1E293B' },
  moreVideosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
});
