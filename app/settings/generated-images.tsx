import React, { useCallback, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AppBackground } from '@/components/AppBackground';
import { useTheme } from '@/theme/ThemeContext';
import {
  GeneratedImageRecord,
  listGeneratedImages,
  removeGeneratedImageRecord,
  resolveDisplayImageUrl,
} from '@/services/visuals/GeneratedImagesStore';

const FILTERS: { id: 'all' | GeneratedImageRecord['feature']; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'chat', label: 'Molly Chat' },
  { id: 'live_teacher', label: 'Live Teacher' },
  { id: 'practical', label: 'Practical' },
];

const FEATURE_LABELS: Record<GeneratedImageRecord['feature'], string> = {
  notes: 'Subject Notes',
  chat: 'Molly Chat',
  live_teacher: 'Live Teacher',
  practical: 'Practical Lab',
};

export default function GeneratedImagesScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const [items, setItems] = useState<GeneratedImageRecord[]>([]);
  const [filter, setFilter] = useState<'all' | GeneratedImageRecord['feature']>('all');
  const [activeItem, setActiveItem] = useState<GeneratedImageRecord | null>(null);

  useFocusEffect(
    useCallback(() => {
      listGeneratedImages().then(setItems);
    }, [])
  );

  const visibleItems =
    filter === 'all' ? items : items.filter((item) => item.feature === filter);

  const handleOpenSource = (item: GeneratedImageRecord) => {
    setActiveItem(null);
    router.push(item.sourceRoute as never);
  };

  const handleDelete = async (id: string) => {
    const next = await removeGeneratedImageRecord(id);
    setItems(next);
    if (activeItem?.id === id) setActiveItem(null);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => router.back()}
            style={[
              styles.backBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </AnimatedPressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>Generated Images</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {items.length} saved diagram{items.length === 1 ? '' : 's'} · tap any to revisit its lesson or chat
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={{ flexGrow: 0 }}
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <AnimatedPressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.coral : colors.surface,
                    borderColor: active ? colors.coral : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </ScrollView>

        {/* Gallery List */}
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {visibleItems.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.emptyIcon,
                  { backgroundColor: isDark ? 'rgba(240,120,103,0.16)' : '#FEECE9' },
                ]}
              >
                <Ionicons name="images-outline" size={28} color={colors.coral} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No generated diagrams yet
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Whenever you tap "Generate Image" inside Subject Notes or Molly Chat, your diagrams will be saved right here for instant revision.
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {visibleItems.map((item) => {
                const displayUri = resolveDisplayImageUrl(item.imageUrl);
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <AnimatedPressable onPress={() => setActiveItem(item)} scaleTo={0.985}>
                      <View style={styles.thumbFrame}>
                        {Platform.OS === 'web' ? (
                          React.createElement('img', {
                            src: displayUri,
                            alt: item.title,
                            style: {
                              width: '100%',
                              height: 170,
                              objectFit: 'contain',
                              backgroundColor: '#FFFFFF',
                              display: 'block',
                            },
                          })
                        ) : (
                          <Image
                            source={{ uri: displayUri }}
                            style={styles.thumbImg}
                            resizeMode="contain"
                          />
                        )}
                      </View>
                    </AnimatedPressable>

                    <View style={styles.cardBody}>
                      <View style={styles.badgeRow}>
                        <View
                          style={[
                            styles.sourceBadge,
                            { backgroundColor: isDark ? 'rgba(87,154,112,0.18)' : '#E5F1E6' },
                          ]}
                        >
                          <Ionicons name="book-outline" size={11} color={colors.mintDark} />
                          <Text style={[styles.sourceBadgeText, { color: colors.mintDark }]}>
                            {item.subject} · {FEATURE_LABELS[item.feature]}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {!!item.description && (
                        <Text
                          style={[styles.cardDesc, { color: colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {item.description}
                        </Text>
                      )}

                      <View style={styles.cardActions}>
                        <AnimatedPressable
                          onPress={() => handleOpenSource(item)}
                          style={[styles.openBtn, { backgroundColor: colors.coral }]}
                        >
                          <Ionicons name="arrow-forward-circle-outline" size={14} color="#FFFFFF" />
                          <Text style={styles.openBtnText}>
                            {item.feature === 'notes' ? 'Open Lesson' : 'Open Conversation'}
                          </Text>
                        </AnimatedPressable>
                        <AnimatedPressable
                          onPress={() => handleDelete(item.id)}
                          style={[styles.delBtn, { backgroundColor: colors.surfaceMuted }]}
                          accessibilityLabel="Remove image from gallery"
                        >
                          <Ionicons name="trash-outline" size={15} color={colors.textSecondary} />
                        </AnimatedPressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Fullscreen Modal */}
        <Modal visible={Boolean(activeItem)} transparent animationType="fade">
          <SafeAreaView style={styles.modalWrap}>
            {activeItem && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      {activeItem.title}
                    </Text>
                    <Text style={styles.modalSub}>
                      {activeItem.subject} · {FEATURE_LABELS[activeItem.feature]}
                    </Text>
                  </View>
                  <AnimatedPressable
                    onPress={() => handleOpenSource(activeItem)}
                    style={[styles.modalSourceBtn, { backgroundColor: colors.coral }]}
                  >
                    <Text style={styles.openBtnText}>Go to Source</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => setActiveItem(null)}
                    style={styles.closeBtn}
                  >
                    <Ionicons name="close" size={22} color="#FFFFFF" />
                  </AnimatedPressable>
                </View>
                {Platform.OS === 'web' ? (
                  React.createElement('img', {
                    src: resolveDisplayImageUrl(activeItem.imageUrl),
                    alt: activeItem.title,
                    style: {
                      width: '100%',
                      height: '80vh',
                      objectFit: 'contain',
                      display: 'block',
                      margin: '0 auto',
                    },
                  })
                ) : (
                  <Image
                    source={{ uri: resolveDisplayImageUrl(activeItem.imageUrl) }}
                    style={styles.fullImg}
                    resizeMode="contain"
                  />
                )}
              </>
            )}
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 19, fontWeight: '900' },
  subtitle: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  filterRow: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  filterText: { fontSize: 12.5, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptySub: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  grid: { gap: 14 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  thumbFrame: {
    width: '100%',
    height: 170,
    backgroundColor: '#FFFFFF',
  },
  thumbImg: {
    width: '100%',
    height: 170,
    backgroundColor: '#FFFFFF',
  },
  cardBody: { padding: 12, gap: 7 },
  badgeRow: { flexDirection: 'row', alignItems: 'center' },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  sourceBadgeText: { fontSize: 11, fontWeight: '800' },
  cardTitle: { fontSize: 14.5, fontWeight: '800', lineHeight: 20 },
  cardDesc: { fontSize: 12, lineHeight: 17 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  openBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  openBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  delBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalWrap: { flex: 1, backgroundColor: 'rgba(10,14,18,0.96)', padding: 14 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  modalSub: { color: 'rgba(255,255,255,0.7)', fontSize: 11.5, marginTop: 2 },
  modalSourceBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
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
