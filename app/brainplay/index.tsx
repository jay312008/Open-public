import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  BRAINPLAY_CATEGORIES,
  BRAINPLAY_GAMES,
  filterGames,
  getFeaturedGame,
  getPlayableGames,
} from '@/brainplay/GameRegistry';
import {
  BRAINPLAY_ACHIEVEMENTS,
  createEmptyStats,
  loadBrainPlayStats,
} from '@/brainplay/GameProgressService';
import {
  formatRemainingTime,
  loadBalanceModeState,
} from '@/brainplay/BalanceModeAdapter';
import { BalanceModeState, BrainPlayGameId, BrainPlayStats, GameCategory } from '@/brainplay/types';
import { playGameSound } from '@/brainplay/GameAudioService';

export default function BrainPlayLibraryScreen() {
  const { colors, isDark } = useTheme();
  const { profile, completedLessonIds } = useApp();
  const router = useRouter();
  const userId = profile.email || profile.username || profile.displayName || 'student';

  const [category, setCategory] = useState<GameCategory>('all');
  const [query, setQuery] = useState('');
  const [stats, setStats] = useState<BrainPlayStats>(() => createEmptyStats(userId));
  const [balance, setBalance] = useState<BalanceModeState | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        loadBrainPlayStats(userId),
        loadBalanceModeState(userId, completedLessonIds.length),
      ]).then(([st, bal]) => {
        if (!active) return;
        setStats(st);
        setBalance(bal);
      });
      return () => {
        active = false;
      };
    }, [userId, completedLessonIds.length])
  );

  const recentlyPlayed = useMemo(() => {
    return Object.values(stats.records)
      .filter((r): r is NonNullable<typeof r> => Boolean(r && r.lastPlayedAt))
      .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
      .slice(0, 5);
  }, [stats.records]);

  const featuredGame = useMemo(
    () => getFeaturedGame(recentlyPlayed.map((r) => r.gameId)),
    [recentlyPlayed]
  );

  const filteredGames = useMemo(() => {
    const list = filterGames(category, query);
    // Keep playable games first, then upcoming Stage 3–4 games
    return [...list].sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === 'playable' ? -1 : 1;
    });
  }, [category, query]);

  const playableCount = getPlayableGames().length;

  const openGame = (id: BrainPlayGameId) => {
    playGameSound('tap');
    router.push(`/brainplay/${id}` as never);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* A. Header */}
        <View style={styles.header}>
          <AnimatedPressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            accessibilityLabel="Back to Home"
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </AnimatedPressable>

          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>BrainPlay</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Play, think and discover.
            </Text>
          </View>

          {balance && (
            <View
              style={[
                styles.balanceChip,
                {
                  backgroundColor: balance.isExpired
                    ? 'rgba(239,68,68,0.14)'
                    : isDark
                      ? 'rgba(74,222,128,0.16)'
                      : '#EBF8EE',
                  borderColor: balance.isExpired ? '#FCA5A5' : colors.border,
                },
              ]}
            >
              <Ionicons
                name="hourglass-outline"
                size={13}
                color={balance.isExpired ? '#EF4444' : colors.brandGreen}
              />
              <Text
                style={[
                  styles.balanceText,
                  { color: balance.isExpired ? '#EF4444' : colors.mintDark },
                ]}
              >
                {formatRemainingTime(balance.remainingSeconds)}
              </Text>
            </View>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Compact Progress Summary Strip */}
          <View
            style={[
              styles.summaryStrip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.summaryItem}>
              <Ionicons name="game-controller-outline" size={16} color={colors.coral} />
              <Text style={[styles.summaryVal, { color: colors.text }]}>{playableCount}</Text>
              <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Playable</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.summaryItem}>
              <Ionicons name="checkmark-done-circle-outline" size={16} color={colors.brandGreen} />
              <Text style={[styles.summaryVal, { color: colors.text }]}>{stats.totalCompleted}</Text>
              <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Completed</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.summaryItem}>
              <Ionicons name="flame-outline" size={16} color="#D97706" />
              <Text style={[styles.summaryVal, { color: colors.text }]}>{stats.currentStreakDays}d</Text>
              <Text style={[styles.summaryLbl, { color: colors.textSecondary }]}>Streak</Text>
            </View>
          </View>

          {/* D. Search Field */}
          <View
            style={[
              styles.searchBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by game, subject, topic or skill..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {query.length > 0 && (
              <AnimatedPressable onPress={() => setQuery('')} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </AnimatedPressable>
            )}
          </View>

          {/* C. Category Filters */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {BRAINPLAY_CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <AnimatedPressable
                  key={c.id}
                  onPress={() => {
                    playGameSound('tap');
                    setCategory(c.id);
                  }}
                  style={[
                    styles.catPill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.catPillText, { color: active ? '#FFFFFF' : colors.text }]}>
                    {c.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </ScrollView>

          {/* B. Featured Game (shown when no search filter is active) */}
          {!query.trim() && category === 'all' && (
            <AnimatedPressable
              onPress={() => openGame(featuredGame.id)}
              scaleTo={0.985}
              style={[
                styles.featuredCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Image source={featuredGame.artwork} style={styles.featuredImg} resizeMode="cover" />
              <View style={styles.featuredBody}>
                <View style={styles.featuredTagRow}>
                  <View style={[styles.tagPill, { backgroundColor: `${featuredGame.accentColor}20` }]}>
                    <Text style={[styles.tagText, { color: featuredGame.accentColor }]}>
                      FEATURED · {featuredGame.subject.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.estLabel, { color: colors.textMuted }]}>
                    ~{featuredGame.estimatedMinutes} min
                  </Text>
                </View>
                <Text style={[styles.featuredTitle, { color: colors.text }]}>
                  {featuredGame.name}
                </Text>
                <Text style={[styles.featuredDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                  {featuredGame.tagline}
                </Text>
                <View style={styles.featuredFooter}>
                  <View style={[styles.playBtn, { backgroundColor: featuredGame.accentColor }]}>
                    <Ionicons name="play" size={14} color="#FFFFFF" />
                    <Text style={styles.playBtnText}>
                      {stats.records[featuredGame.id]?.savedState ? 'Continue' : 'Play Now'}
                    </Text>
                  </View>
                  {stats.records[featuredGame.id]?.bestScore ? (
                    <Text style={[styles.bestScoreTxt, { color: colors.brandGreen }]}>
                      Best: {stats.records[featuredGame.id]?.bestScore} pts
                    </Text>
                  ) : null}
                </View>
              </View>
            </AnimatedPressable>
          )}

          {/* F. Recently Played */}
          {recentlyPlayed.length > 0 && !query.trim() && (
            <View style={{ gap: 8 }}>
              <Text style={[styles.sectionHeader, { color: colors.text }]}>Recently Played</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
              >
                {recentlyPlayed.map((rec) => {
                  const g = BRAINPLAY_GAMES.find((item) => item.id === rec.gameId);
                  if (!g || g.status !== 'playable') return null;
                  return (
                    <AnimatedPressable
                      key={rec.gameId}
                      onPress={() => openGame(g.id)}
                      style={[
                        styles.recentCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <Image source={g.artwork} style={styles.recentImg} resizeMode="cover" />
                      <View style={styles.recentBody}>
                        <Text style={[styles.recentName, { color: colors.text }]} numberOfLines={1}>
                          {g.name}
                        </Text>
                        <Text style={[styles.recentMeta, { color: colors.brandGreen }]}>
                          Best {rec.bestScore} · {rec.bestAccuracy}%
                        </Text>
                      </View>
                    </AnimatedPressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* E. Game Library Grid */}
          <View style={{ gap: 10 }}>
            <View style={styles.sectionRow}>
              <Text style={[styles.sectionHeader, { color: colors.text }]}>
                {category === 'all'
                  ? 'Game Library'
                  : BRAINPLAY_CATEGORIES.find((c) => c.id === category)?.label}
              </Text>
              <Text style={[styles.countMeta, { color: colors.textMuted }]}>
                {filteredGames.length} games
              </Text>
            </View>

            {filteredGames.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>No matching games</Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  Try another subject, skill, or switch back to All Games.
                </Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {filteredGames.map((g) => {
                  const rec = stats.records[g.id];
                  const isPlayable = g.status === 'playable';
                  return (
                    <AnimatedPressable
                      key={g.id}
                      onPress={() => isPlayable && openGame(g.id)}
                      disabled={!isPlayable}
                      style={[
                        styles.gameCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          opacity: isPlayable ? 1 : 0.72,
                        },
                      ]}
                    >
                      <View style={styles.cardImgWrap}>
                        <Image source={g.artwork} style={styles.cardImg} resizeMode="cover" />
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: isPlayable
                                ? g.accentColor
                                : 'rgba(15,23,42,0.78)',
                            },
                          ]}
                        >
                          <Text style={styles.statusBadgeText}>
                            {isPlayable ? g.subject : 'Coming Soon'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardBody}>
                        <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                          {g.name}
                        </Text>
                        <Text
                          style={[styles.cardDesc, { color: colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {g.tagline}
                        </Text>

                        <View style={styles.cardFooter}>
                          {isPlayable ? (
                            <>
                              <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                                {rec?.bestScore ? `Best ${rec.bestScore}` : 'Easy · Med · Hard'}
                              </Text>
                              <View style={[styles.miniPlay, { backgroundColor: `${g.accentColor}20` }]}>
                                <Ionicons name="play" size={12} color={g.accentColor} />
                                <Text style={[styles.miniPlayTxt, { color: g.accentColor }]}>
                                  {rec?.savedState ? 'Resume' : 'Play'}
                                </Text>
                              </View>
                            </>
                          ) : (
                            <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                              Scheduled in next BrainPlay wave
                            </Text>
                          )}
                        </View>
                      </View>
                    </AnimatedPressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* G. Compact Achievements Section */}
          <View
            style={[
              styles.achCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionRow}>
              <Text style={[styles.sectionHeader, { color: colors.text }]}>Achievements</Text>
              <Text style={[styles.countMeta, { color: colors.brandGreen }]}>
                {stats.unlockedAchievements.length}/{BRAINPLAY_ACHIEVEMENTS.length} unlocked
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 9 }}
            >
              {BRAINPLAY_ACHIEVEMENTS.map((a) => {
                const unlocked = stats.unlockedAchievements.includes(a.id);
                return (
                  <View
                    key={a.id}
                    style={[
                      styles.achPill,
                      {
                        backgroundColor: unlocked
                          ? isDark
                            ? 'rgba(245,158,11,0.16)'
                            : '#FFFBEB'
                          : colors.surfaceMuted,
                        borderColor: unlocked ? '#F59E0B' : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={a.icon}
                      size={18}
                      color={unlocked ? '#D97706' : colors.textMuted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.achTitle, { color: colors.text }]} numberOfLines={1}>
                        {a.title}
                      </Text>
                      <Text style={[styles.achSub, { color: colors.textSecondary }]} numberOfLines={2}>
                        {a.subtitle}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  subtitle: { fontSize: 12, fontWeight: '600' },
  balanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  balanceText: { fontSize: 12, fontWeight: '900' },
  scroll: { paddingHorizontal: 14, paddingBottom: 32, gap: 14 },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryVal: { fontSize: 15, fontWeight: '900' },
  summaryLbl: { fontSize: 10.5, fontWeight: '700' },
  divider: { width: 1, height: 28 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 13.5, fontWeight: '600', paddingVertical: 0 },
  catRow: { gap: 7, paddingVertical: 2 },
  catPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  catPillText: { fontSize: 12, fontWeight: '800' },
  featuredCard: { borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  featuredImg: { width: '100%', height: 155 },
  featuredBody: { padding: 14, gap: 6 },
  featuredTagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tagPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  tagText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  estLabel: { fontSize: 11.5, fontWeight: '700' },
  featuredTitle: { fontSize: 19, fontWeight: '900' },
  featuredDesc: { fontSize: 13, lineHeight: 19 },
  featuredFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
  },
  playBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  bestScoreTxt: { fontSize: 12.5, fontWeight: '800' },
  sectionHeader: { fontSize: 16, fontWeight: '900' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  countMeta: { fontSize: 12, fontWeight: '800' },
  recentCard: { width: 152, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  recentImg: { width: '100%', height: 82 },
  recentBody: { padding: 9, gap: 2 },
  recentName: { fontSize: 13, fontWeight: '800' },
  recentMeta: { fontSize: 11, fontWeight: '700' },
  grid: { gap: 12 },
  gameCard: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  cardImgWrap: { position: 'relative' },
  cardImg: { width: '100%', height: 132 },
  statusBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  cardBody: { padding: 12, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '900' },
  cardDesc: { fontSize: 12.5, lineHeight: 18 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  cardMeta: { fontSize: 11.5, fontWeight: '700' },
  miniPlay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  miniPlayTxt: { fontSize: 12, fontWeight: '900' },
  emptyBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '900' },
  emptySub: { fontSize: 12.5, textAlign: 'center' },
  achCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  achPill: {
    width: 170,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  achTitle: { fontSize: 12.5, fontWeight: '900' },
  achSub: { fontSize: 11, lineHeight: 15 },
});
