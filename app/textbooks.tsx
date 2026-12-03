import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { TEXTBOOKS_CATALOG, TextbookEntry } from '@/data/textbooksCatalog';

const LEVELS = ['All', 'O-Level', 'A-Level', 'University'] as const;

export default function TextbooksScreen() {
  const { colors, isDark } = useTheme();
  const [selectedLevel, setSelectedLevel] = useState<(typeof LEVELS)[number]>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEXTBOOKS_CATALOG.filter((tb) => {
      const levelOk = selectedLevel === 'All' || tb.level === selectedLevel;
      const textOk =
        !q ||
        tb.title.toLowerCase().includes(q) ||
        tb.authors.toLowerCase().includes(q) ||
        tb.subject.toLowerCase().includes(q) ||
        tb.publisher.toLowerCase().includes(q);
      return levelOk && textOk;
    });
  }, [selectedLevel, query]);

  const handleOpen = (tb: TextbookEntry) => {
    Linking.openURL(tb.officialUrl).catch(() => {});
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Textbooks" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Attribution & Copyright Respect Banner */}
          <View
            style={[
              styles.banner,
              {
                backgroundColor: isDark ? 'rgba(124,58,237,0.14)' : '#F5F3FF',
                borderColor: isDark ? 'rgba(139,92,246,0.35)' : '#DDD6FE',
              },
            ]}
          >
            <View style={[styles.bannerIcon, { backgroundColor: colors.purple }]}>
              <Ionicons name="library-outline" size={18} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerTitle, { color: colors.text }]}>
                Verified Textbook Directory
              </Text>
              <Text style={[styles.bannerSub, { color: colors.textSecondary }]}>
                Every textbook lists its official title, author(s), publisher, and license — linking directly to official open-access or publisher pages so authors' work is always credited and respected.
              </Text>
            </View>
          </View>

          {/* Level Filter Pills */}
          <View style={styles.levelRow}>
            {LEVELS.map((lvl) => {
              const active = selectedLevel === lvl;
              return (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => setSelectedLevel(lvl)}
                  style={[
                    styles.levelPill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.levelPillText, { color: active ? '#FFFFFF' : colors.text }]}
                    numberOfLines={1}
                  >
                    {lvl}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Search Bar */}
          <View
            style={[
              styles.searchBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search textbook title, author, or subject..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          <Text style={[styles.countLabel, { color: colors.textMuted }]}>
            Showing {filtered.length} textbook{filtered.length === 1 ? '' : 's'}
          </Text>

          {/* Textbook Cards */}
          <View style={styles.list}>
            {filtered.map((tb) => (
              <View
                key={tb.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.tagRow}>
                  <View style={[styles.pill, { backgroundColor: colors.surfaceCoralSoft }]}>
                    <Text style={[styles.pillText, { color: colors.coral }]}>
                      {tb.level} · {tb.subject}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: tb.isFreeOpenAccess
                          ? isDark
                            ? 'rgba(16,185,129,0.18)'
                            : '#ECFDF5'
                          : isDark
                            ? 'rgba(245,158,11,0.18)'
                            : '#FFFBEB',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: tb.isFreeOpenAccess ? colors.mintDark : '#B45309' },
                      ]}
                    >
                      {tb.isFreeOpenAccess ? 'Free Open Access' : 'GCE Reference'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.bookTitle, { color: colors.text }]}>{tb.title}</Text>

                <View style={styles.metaRow}>
                  <Ionicons name="person-outline" size={14} color={colors.purple} />
                  <Text style={[styles.authorText, { color: colors.text }]}>
                    <Text style={{ fontWeight: '800', color: colors.purple }}>Author(s): </Text>
                    {tb.authors}
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  <Ionicons name="business-outline" size={14} color={colors.textSecondary} />
                  <Text style={[styles.metaSub, { color: colors.textSecondary }]}>
                    {tb.publisher} · {tb.license}
                  </Text>
                </View>

                <Text style={[styles.desc, { color: colors.textSecondary }]}>{tb.description}</Text>

                <AnimatedPressable
                  onPress={() => handleOpen(tb)}
                  style={[
                    styles.openBtn,
                    {
                      backgroundColor: tb.isFreeOpenAccess ? colors.purple : colors.surfaceMuted,
                    },
                  ]}
                >
                  <Ionicons
                    name="open-outline"
                    size={15}
                    color={tb.isFreeOpenAccess ? '#FFFFFF' : colors.text}
                  />
                  <Text
                    style={[
                      styles.openBtnText,
                      { color: tb.isFreeOpenAccess ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    {tb.isFreeOpenAccess ? 'Read Free Official Textbook' : 'View Official Publisher'}
                  </Text>
                </AnimatedPressable>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 42, gap: 14 },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  bannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: { fontSize: 15, fontWeight: '900', marginBottom: 3 },
  bannerSub: { fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  levelRow: { flexDirection: 'row', gap: 8 },
  levelPill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  levelPillText: { fontSize: 12.5, fontWeight: '800' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 13,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '600' },
  countLabel: { fontSize: 12, fontWeight: '700' },
  list: { gap: 12 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 8,
  },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '800' },
  bookTitle: { fontSize: 17, fontWeight: '900', lineHeight: 23 },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  authorText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  metaSub: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  desc: { fontSize: 13, lineHeight: 19 },
  openBtn: {
    marginTop: 4,
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  openBtnText: { fontSize: 13, fontWeight: '800' },
});
