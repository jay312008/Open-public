import React, { useEffect, useState } from 'react';
import { Image, Linking, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import {
  dismissAnnouncement,
  fetchActiveAnnouncement,
  RemoteAnnouncement,
} from '@/services/announcements/RemoteAnnouncementService';

export function RemoteAnnouncementModal() {
  const { colors } = useTheme();
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<RemoteAnnouncement | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    void fetchActiveAnnouncement().then((item) => {
      if (mounted && item) {
        setAnnouncement(item);
        setSlideIndex(0);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!announcement) return null;

  const slides = announcement.slides ?? [];
  const currentSlide = slides[slideIndex];

  const handleClose = async () => {
    await dismissAnnouncement(announcement.id);
    setAnnouncement(null);
  };

  const handlePrimaryAction = async () => {
    const target = announcement.ctaTarget;
    await dismissAnnouncement(announcement.id);
    setAnnouncement(null);
    if (!target) return;
    if (/^https?:\/\//i.test(target)) {
      void Linking.openURL(target);
    } else {
      router.push(target as never);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.headerRow}>
            <View style={[styles.badge, { backgroundColor: colors.surfaceCoralSoft }]}>
              <Ionicons
                name={announcement.isStoreUpdate ? 'cloud-download-outline' : 'megaphone-outline'}
                size={14}
                color={colors.coral}
              />
              <Text style={{ color: colors.coral, fontSize: 11, fontWeight: '900' }}>
                {announcement.isStoreUpdate ? 'APP UPDATE' : 'WHAT’S NEW'}
              </Text>
            </View>
            {announcement.allowSkip !== false && (
              <AnimatedPressable onPress={handleClose} style={{ padding: 4 }}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </AnimatedPressable>
            )}
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{announcement.title}</Text>
          {announcement.message ? (
            <Text style={[styles.body, { color: colors.textSecondary }]}>{announcement.message}</Text>
          ) : null}

          {/* Multi-image slide carousel */}
          {currentSlide && (
            <View style={{ gap: 8 }}>
              <Image
                source={{ uri: currentSlide.imageUrl }}
                style={[styles.slideImg, { backgroundColor: colors.surfaceMuted }]}
                resizeMode="cover"
              />
              {currentSlide.caption ? (
                <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
                  {currentSlide.caption}
                </Text>
              ) : null}
              {slides.length > 1 && (
                <View style={styles.slideNav}>
                  <AnimatedPressable
                    onPress={() => setSlideIndex((i) => Math.max(0, i - 1))}
                    disabled={slideIndex === 0}
                    style={[styles.navBtn, { backgroundColor: colors.surfaceMuted, opacity: slideIndex === 0 ? 0.4 : 1 }]}
                  >
                    <Ionicons name="chevron-back" size={16} color={colors.text} />
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>Prev</Text>
                  </AnimatedPressable>
                  <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '800' }}>
                    {slideIndex + 1} / {slides.length}
                  </Text>
                  <AnimatedPressable
                    onPress={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                    disabled={slideIndex === slides.length - 1}
                    style={[
                      styles.navBtn,
                      { backgroundColor: colors.surfaceMuted, opacity: slideIndex === slides.length - 1 ? 0.4 : 1 },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>Next</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.text} />
                  </AnimatedPressable>
                </View>
              )}
            </View>
          )}

          {/* Optional video link */}
          {announcement.videoUrl ? (
            <AnimatedPressable
              onPress={() => void Linking.openURL(announcement.videoUrl!)}
              style={[styles.videoBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
            >
              <Ionicons name="play-circle-outline" size={18} color={colors.coral} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>Watch Demo Video</Text>
            </AnimatedPressable>
          ) : null}

          {/* Primary CTA + Optional Skip */}
          <View style={{ gap: 8, marginTop: 4 }}>
            {announcement.ctaTarget ? (
              <AnimatedPressable
                onPress={handlePrimaryAction}
                style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>
                  {announcement.ctaLabel || 'Open'}
                </Text>
              </AnimatedPressable>
            ) : null}
            {announcement.allowSkip !== false && (
              <AnimatedPressable onPress={handleClose} style={{ alignItems: 'center', paddingVertical: 6 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700' }}>
                  {announcement.isStoreUpdate ? 'Skip for Now' : 'Got It'}
                </Text>
              </AnimatedPressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: { fontSize: 18, fontWeight: '900', lineHeight: 23 },
  body: { fontSize: 13.5, lineHeight: 20 },
  slideImg: { width: '100%', height: 180, borderRadius: 14 },
  slideNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  videoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
  },
});
