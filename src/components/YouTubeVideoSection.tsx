import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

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
}

const YT_CACHE_PREFIX = '@learnymol_yt_v1_';

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) return '/api/ai';
  return 'https://learny-nu.vercel.app/api/ai';
}

export function YouTubeVideoSection({ topic, subject, level = 'O-Level', mode }: YouTubeVideoSectionProps) {
  const { colors, isDark } = useTheme();
  const [videos, setVideos] = useState<EducationalVideoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const cleanTopic = topic.trim();
    if (!cleanTopic || cleanTopic.length < 3) return;
    let mounted = true;
    const cacheKey = `${YT_CACHE_PREFIX}${mode}_${subject}_${cleanTopic}`
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .slice(0, 96);

    setActiveVideoId(null);
    setErrorMsg(null);

    (async () => {
      try {
        const cachedRaw = await AsyncStorage.getItem(cacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as EducationalVideoItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (mounted) setVideos(parsed);
            return;
          }
        }
      } catch {
        // ignore cache read error
      }

      if (mounted) setLoading(true);
      try {
        const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('youtube-search')}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic: cleanTopic, subject, level, mode }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data?.videos) && data.videos.length > 0) {
          if (mounted) setVideos(data.videos);
          AsyncStorage.setItem(cacheKey, JSON.stringify(data.videos)).catch(() => {});
        } else if (data?.error && mounted) {
          setErrorMsg(String(data.error));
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
  }, [topic, subject, level, mode]);

  const handlePlay = async (vid: EducationalVideoItem) => {
    if (Platform.OS === 'web') {
      setActiveVideoId((curr) => (curr === vid.videoId ? null : vid.videoId));
    } else {
      await WebBrowser.openBrowserAsync(vid.watchUrl, {
        toolbarColor: isDark ? '#1E293B' : '#FFFFFF',
        controlsColor: '#FF6B4A',
      });
    }
  };

  if (!loading && videos.length === 0 && !errorMsg) {
    return null;
  }

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBadge, { backgroundColor: '#FEE2E2' }]}>
          <Ionicons name="logo-youtube" size={16} color="#DC2626" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '900' }}>
            {mode === 'practical' ? 'Real Lab Demonstration Videos' : 'Video Lessons'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
            {mode === 'practical'
              ? 'Watch real laboratory teachers perform this experiment'
              : `Curated YouTube explanations for ${topic}`}
          </Text>
        </View>
      </View>

      {loading && videos.length === 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 }}>
          <ActivityIndicator size="small" color={colors.coral} />
          <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
            Finding educational videos...
          </Text>
        </View>
      )}

      {errorMsg && videos.length === 0 && (
        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{errorMsg}</Text>
      )}

      {/* Inline Embedded Player on Web when a video is tapped */}
      {Platform.OS === 'web' && activeVideoId && (
        <View style={styles.iframeBox}>
          {React.createElement('iframe', {
            src: `https://www.youtube.com/embed/${activeVideoId}?autoplay=1&rel=0&modestbranding=1`,
            style: { width: '100%', height: 215, border: 'none', borderRadius: 12 },
            allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
            allowFullScreen: true,
          })}
        </View>
      )}

      {videos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {videos.map((v) => {
            const playing = activeVideoId === v.videoId;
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, borderWidth: 1, padding: 13, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  iconBadge: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  iframeBox: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#000000' },
  videoCard: { width: 224, borderRadius: 14, overflow: 'hidden' },
  thumbWrap: { width: '100%', height: 122, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  thumb: { width: '100%', height: '100%' },
  playOverlay: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(220,38,38,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
