import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { RankBadgeEmblem } from '@/components/RankBadgeEmblem';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { getRankProgress, RANK_TIERS, RankLeague } from '@/data/rankSystem';
import {
  getWeeklyOfficialLeaderboard,
  OfficialQuizConfig,
  OfficialQuizSubmission,
} from '@/services/challenge/OfficialChallengeService';

const FILTERS = ['Weekly', 'Monthly', 'All-Time'] as const;
const LEAGUES: RankLeague[] = ['Spark', 'Bronze', 'Silver', 'Gold', 'Sapphire', 'Celestial'];

export default function LeaderboardScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { profile, publicStudents, completedLessonIds } = useApp();
  const [tab, setTab] = useState<'board' | 'official' | 'ranks'>('board');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All-Time');
  const [officialCfg, setOfficialCfg] = useState<OfficialQuizConfig | null>(null);
  const [officialEntries, setOfficialEntries] = useState<
    (OfficialQuizSubmission & { rank: number; rewardCredits: number })[]
  >([]);

  useEffect(() => {
    void getWeeklyOfficialLeaderboard().then(({ config, entries }) => {
      setOfficialCfg(config);
      setOfficialEntries(entries);
    });
  }, [tab]);

  const myRank = useMemo(
    () => getRankProgress(profile.xp, completedLessonIds.length),
    [profile.xp, completedLessonIds.length]
  );

  const ranked = useMemo(() => {
    const meScore = Math.max(0, profile.xp);

    const me = {
      id: profile.id,
      displayName: profile.displayName || 'Student',
      username: profile.username || 'learner',
      avatarBg: profile.avatarBg || '#FF6B4A',
      score: meScore,
      totalXp: profile.xp,
      lessonsCount: completedLessonIds.length,
      rank: myRank.current,
      isMe: true,
    };

    const others = publicStudents.map((s) => {
      const score = filter === 'Weekly' ? s.weeklyXp : filter === 'Monthly' ? s.monthlyXp : s.xp;
      const peerRank = getRankProgress(s.xp).current;
      return {
        id: s.id,
        displayName: s.displayName,
        username: s.username,
        avatarBg: s.avatarBg || '#7C3AED',
        score,
        totalXp: s.xp,
        lessonsCount: Math.max(1, Math.floor(s.xp / 180)),
        rank: peerRank,
        isMe: false,
      };
    });

    return [me, ...others].sort((a, b) => b.score - a.score);
  }, [profile, publicStudents, filter, completedLessonIds.length, myRank.current]);

  const myPosition = Math.max(1, ranked.findIndex((r) => r.isMe) + 1);
  const top3 = ranked.slice(0, 3);
  const rest = ranked.slice(3);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Leaderboards & Ranks" />

        {/* Dual Leaderboard + 30 Ranks Switcher */}
        <View style={styles.topTabs}>
          <AnimatedPressable
            onPress={() => setTab('board')}
            style={[
              styles.modePill,
              {
                backgroundColor: tab === 'board' ? colors.coral : colors.surface,
                borderColor: tab === 'board' ? colors.coral : colors.border,
              },
            ]}
          >
            <Ionicons name="trophy-outline" size={14} color={tab === 'board' ? '#FFFFFF' : colors.text} />
            <Text style={{ color: tab === 'board' ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
              XP Board
            </Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setTab('official')}
            style={[
              styles.modePill,
              {
                backgroundColor: tab === 'official' ? colors.mintDark : colors.surface,
                borderColor: tab === 'official' ? colors.mintDark : colors.border,
              },
            ]}
          >
            <Ionicons name="ribbon-outline" size={14} color={tab === 'official' ? '#FFFFFF' : colors.text} />
            <Text style={{ color: tab === 'official' ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
              Official Quiz
            </Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setTab('ranks')}
            style={[
              styles.modePill,
              {
                backgroundColor: tab === 'ranks' ? colors.purple : colors.surface,
                borderColor: tab === 'ranks' ? colors.purple : colors.border,
              },
            ]}
          >
            <Ionicons name="medal-outline" size={14} color={tab === 'ranks' ? '#FFFFFF' : colors.text} />
            <Text style={{ color: tab === 'ranks' ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
              30 Ranks
            </Text>
          </AnimatedPressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Your Current Rank & Milestone Hero Card */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: colors.surface,
                borderColor: myRank.current.primaryColor,
                shadowColor: colors.shadowColor,
              },
            ]}
          >
            <View style={styles.heroTop}>
              <RankBadgeEmblem rank={myRank.current} size={66} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <View style={[styles.leaguePill, { backgroundColor: myRank.current.secondaryColor }]}>
                    <Text style={{ color: myRank.current.accentColor, fontSize: 10.5, fontWeight: '900' }}>
                      {myRank.current.league.toUpperCase()} LEAGUE · LVL {myRank.current.level}/30
                    </Text>
                  </View>
                  <View style={[styles.leaguePill, { backgroundColor: colors.surfaceCoralSoft }]}>
                    <Text style={{ color: colors.coral, fontSize: 10.5, fontWeight: '900' }}>
                      #{myPosition} ON BOARD
                    </Text>
                  </View>
                </View>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>
                  {myRank.current.name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                  {profile.xp.toLocaleString()} XP · {completedLessonIds.length} lessons completed
                </Text>
              </View>
            </View>

            {/* Next Rank Milestone Progress */}
            {myRank.next ? (
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '800' }}>
                    Next Rank: <Text style={{ color: colors.purple }}>{myRank.next.name}</Text> (Lvl {myRank.next.level})
                  </Text>
                  <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '900' }}>
                    {myRank.overallPct}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(4, myRank.overallPct)}%`,
                        backgroundColor: myRank.current.primaryColor,
                      },
                    ]}
                  />
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                  Milestone: {myRank.xpRemaining > 0 ? `+${myRank.xpRemaining.toLocaleString()} XP` : 'XP Ready ✓'}
                  {'  ·  '}
                  {myRank.lessonsRemaining > 0
                    ? `+${myRank.lessonsRemaining} lesson${myRank.lessonsRemaining === 1 ? '' : 's'}`
                    : 'Lessons Ready ✓'}
                </Text>
              </View>
            ) : (
              <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '800' }}>
                Maximum Rank Achieved — You are a LearnyMol Immortal!
              </Text>
            )}
          </View>

          {tab === 'official' ? (
            <View style={{ gap: 12 }}>
              <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.mintDark }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name="ribbon" size={28} color={colors.mintDark} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>
                      {officialCfg?.title || 'Weekly Official Challenge'}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                      {officialCfg?.weekLabel || 'This Week'} · Top 20 earn free credits (#1: 500 · #2: 350 · #3: 250 · #4-10: 150 · #11-20: 75)
                    </Text>
                  </View>
                </View>
                <AnimatedPressable
                  onPress={() => router.push('/tools/quiz-generator' as never)}
                  style={{
                    backgroundColor: colors.mintDark,
                    paddingVertical: 11,
                    borderRadius: 999,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                    Enter Official Weekly Quiz
                  </Text>
                </AnimatedPressable>
              </View>

              {officialEntries.length === 0 ? (
                <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, borderWidth: 1 }, { backgroundColor: colors.surface, borderColor: colors.border, justifyContent: 'center', paddingVertical: 24 }]}>
                  <View style={{ alignItems: 'center', gap: 6 }}>
                    <Ionicons name="time-outline" size={28} color={colors.textMuted} />
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                      Awaiting Released Weekly Results
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center' }}>
                      Official Quiz scores appear here once the 2-day release window passes or the Admin releases results.
                    </Text>
                  </View>
                </View>
              ) : (
                officialEntries.map((entry) => {
                  const isMe = entry.userId === profile.id;
                  return (
                    <View
                      key={entry.id}
                      style={[
                        { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, borderWidth: 1 },
                        {
                          backgroundColor: isMe ? colors.surfaceMint : colors.surface,
                          borderColor: isMe ? colors.mintDark : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ width: 28, fontSize: 14, fontWeight: '900', color: entry.rank <= 3 ? '#D97706' : colors.textMuted }}>
                        #{entry.rank}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                          {entry.displayName} {isMe ? '(You)' : ''}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                          {entry.level} · {entry.subjects.join(', ')}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ color: colors.mintDark, fontWeight: '900', fontSize: 15 }}>
                          {entry.scorePct}%
                        </Text>
                        {entry.rewardCredits > 0 && (
                          <Text style={{ color: '#D97706', fontWeight: '800', fontSize: 11 }}>
                            +{entry.rewardCredits} credits
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : tab === 'board' ? (
            <>
              {/* Weekly / Monthly / All-Time Filter */}
              <View style={[styles.filterBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {FILTERS.map((f) => {
                  const active = filter === f;
                  return (
                    <AnimatedPressable
                      key={f}
                      onPress={() => setFilter(f)}
                      style={[
                        styles.filterPill,
                        { backgroundColor: active ? colors.coral : 'transparent' },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#FFFFFF' : colors.textSecondary,
                          fontSize: 12.5,
                          fontWeight: '800',
                        }}
                      >
                        {f}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              {/* Elevated Top 3 Podium */}
              <View style={styles.podiumRow}>
                {[top3[1], top3[0], top3[2]].map((entry, idx) => {
                  if (!entry) return null;
                  const place = idx === 1 ? 1 : idx === 0 ? 2 : 3;
                  const isFirst = place === 1;
                  const pedestalColor =
                    place === 1 ? '#F59E0B' : place === 2 ? '#64748B' : '#CD7F32';
                  const pedestalHeight = place === 1 ? 74 : place === 2 ? 54 : 44;

                  return (
                    <View key={entry.id} style={[styles.podiumCol, isFirst && { marginTop: -12 }]}>
                      <RankBadgeEmblem rank={entry.rank} size={isFirst ? 60 : 48} />
                      <Text style={[styles.podiumName, { color: colors.text }]} numberOfLines={1}>
                        {entry.displayName.split(' ')[0]}
                        {entry.isMe ? ' (You)' : ''}
                      </Text>
                      <Text style={{ color: colors.purple, fontSize: 10, fontWeight: '800' }} numberOfLines={1}>
                        {entry.rank.name}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '800' }}>
                        {entry.score.toLocaleString()} XP
                      </Text>
                      <View
                        style={[
                          styles.pedestal,
                          {
                            height: pedestalHeight,
                            backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surface,
                            borderColor: pedestalColor,
                          },
                        ]}
                      >
                        <Text style={{ color: pedestalColor, fontSize: 18, fontWeight: '900' }}>
                          #{place}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Ranked Student List */}
              <View style={[styles.listCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {rest.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.rankRow,
                      { borderTopColor: colors.border },
                      idx === 0 && { borderTopWidth: 0 },
                      item.isMe && {
                        backgroundColor: isDark ? 'rgba(255,107,74,0.16)' : '#FFF5F2',
                        borderRadius: 14,
                        paddingHorizontal: 10,
                      },
                    ]}
                  >
                    <Text style={[styles.rankNum, { color: colors.textSecondary }]}>#{idx + 4}</Text>
                    <RankBadgeEmblem rank={item.rank} size={38} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }} numberOfLines={1}>
                        {item.displayName} {item.isMe ? '(You)' : ''}
                      </Text>
                      <Text style={{ color: item.rank.primaryColor, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                        Lvl {item.rank.level} · {item.rank.name}
                      </Text>
                    </View>
                    <View style={[styles.xpPill, { backgroundColor: colors.surfacePurpleSoft }]}>
                      <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '900' }}>
                        {item.score.toLocaleString()} XP
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          ) : (
            /* ALL 30 RANKS PROGRESSION ROADMAP */
            <View style={{ gap: 16 }}>
              {LEAGUES.map((league) => {
                const leagueTiers = RANK_TIERS.filter((t) => t.league === league);
                return (
                  <View key={league} style={{ gap: 8 }}>
                    <Text style={{ color: colors.purple, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 }}>
                      {league.toUpperCase()} LEAGUE (RANKS {leagueTiers[0].level}–{leagueTiers[leagueTiers.length - 1].level})
                    </Text>
                    <View style={{ gap: 8 }}>
                      {leagueTiers.map((tier) => {
                        const unlocked = myRank.current.level >= tier.level;
                        const isCurrent = myRank.current.level === tier.level;
                        return (
                          <View
                            key={tier.level}
                            style={[
                              styles.tierCard,
                              {
                                backgroundColor: colors.surface,
                                borderColor: isCurrent ? tier.primaryColor : colors.border,
                                borderWidth: isCurrent ? 2 : 1,
                              },
                            ]}
                          >
                            <RankBadgeEmblem rank={tier} size={46} locked={!unlocked} />
                            <View style={{ flex: 1, gap: 2 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '900' }}>
                                  {tier.level}. {tier.name}
                                </Text>
                                {isCurrent && (
                                  <View style={[styles.leaguePill, { backgroundColor: colors.coral }]}>
                                    <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' }}>CURRENT</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                                {tier.milestoneLabel}
                              </Text>
                            </View>
                            <Ionicons
                              name={unlocked ? 'checkmark-circle' : 'lock-closed-outline'}
                              size={20}
                              color={unlocked ? colors.mintDark : colors.textMuted}
                            />
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topTabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingBottom: 10 },
  modePill: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  scroll: { paddingHorizontal: 18, paddingBottom: 44, gap: 16 },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1.8,
    padding: 15,
    gap: 12,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  leaguePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  progressTrack: { height: 9, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  filterBar: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 14,
  },
  podiumCol: { flex: 1, alignItems: 'center', gap: 4 },
  podiumName: { fontSize: 13, fontWeight: '900' },
  pedestal: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  rankNum: { width: 30, fontSize: 13, fontWeight: '900', textAlign: 'center' },
  xpPill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 16,
  },
});
