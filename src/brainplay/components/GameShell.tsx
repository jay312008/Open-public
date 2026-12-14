import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { useSoundSettings } from '@/services/sound/useSoundSettings';
import {
  BalanceModeState,
  GameComponentProps,
  GameDefinition,
  GameDifficulty,
  GameProgressRecord,
  GameSessionResult,
} from '../types';
import {
  formatRemainingTime,
  loadBalanceModeState,
  recordBalancePlaySeconds,
} from '../BalanceModeAdapter';
import {
  loadBrainPlayStats,
  recordCompletedSession,
  saveInProgressGameState,
} from '../GameProgressService';
import { playGameSound } from '../GameAudioService';

interface GameShellProps {
  game: GameDefinition;
  GameComponent: React.ComponentType<GameComponentProps>;
}

const DIFF_META: Record<GameDifficulty, { label: string; hint: string }> = {
  easy: { label: 'Easy', hint: 'Gentle pace & core concepts' },
  medium: { label: 'Medium', hint: 'School GCE standard' },
  hard: { label: 'Hard', hint: 'Challenge mode & higher bonus' },
};

export function GameShell({ game, GameComponent }: GameShellProps) {
  const { colors, isDark } = useTheme();
  const { profile, completedLessonIds, awardActivityXp, logStudyActivity } = useApp();
  const router = useRouter();
  const [soundSettings, updateSoundSettings] = useSoundSettings();

  const userId = profile.email || profile.username || profile.displayName || 'student';

  const [phase, setPhase] = useState<'intro' | 'playing' | 'results'>('intro');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('medium');
  const [isPaused, setIsPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [record, setRecord] = useState<GameProgressRecord | null>(null);
  const [balance, setBalance] = useState<BalanceModeState | null>(null);
  const [balanceNotice, setBalanceNotice] = useState<string | null>(null);
  const [showExpiredModal, setShowExpiredModal] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [sessionResult, setSessionResult] = useState<GameSessionResult | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [gameKey, setGameKey] = useState(1);

  const sessionStartRef = useRef<number>(Date.now());
  const sessionTokenRef = useRef<string>(`${game.id}-${Date.now()}`);
  const savedStateRef = useRef<Record<string, unknown> | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadBrainPlayStats(userId),
      loadBalanceModeState(userId, completedLessonIds.length),
    ]).then(([stats, bal]) => {
      if (!active) return;
      const rec = stats.records[game.id] ?? null;
      setRecord(rec);
      if (rec?.preferredDifficulty) {
        setDifficulty(rec.preferredDifficulty);
      }
      if (rec?.savedState) {
        savedStateRef.current = rec.savedState;
      }
      setBalance(bal);
      if (bal.isExpired) {
        setShowExpiredModal(true);
      }
    });
    return () => {
      active = false;
    };
  }, [userId, game.id, completedLessonIds.length]);

  // Pause automatically if the app goes to background so background time is never counted
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && phase === 'playing') {
        setIsPaused(true);
        void saveInProgressGameState(userId, game.id, difficulty, savedStateRef.current);
      }
    });
    return () => sub.remove();
  }, [phase, userId, game.id, difficulty]);

  // Active-only Balance Mode ticker (counts 1s every second ONLY while actively playing & unpaused)
  useEffect(() => {
    if (phase !== 'playing' || isPaused || showExpiredModal) return;
    const interval = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      void recordBalancePlaySeconds(userId, 1, completedLessonIds.length).then(
        ({ state, justCrossed10Min, justCrossed2Min, justExpired }) => {
          setBalance(state);
          if (justCrossed10Min) {
            setBalanceNotice('Balance Mode: About 10 minutes of play time remaining today.');
          } else if (justCrossed2Min) {
            setBalanceNotice('Balance Mode: 2 minutes left — wrap up this round soon!');
          }
          if (justExpired || state.isExpired) {
            setIsPaused(true);
            setShowExpiredModal(true);
            void saveInProgressGameState(userId, game.id, difficulty, savedStateRef.current);
          }
        }
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, isPaused, showExpiredModal, userId, completedLessonIds.length, game.id, difficulty]);

  // Auto-dismiss transient Balance Mode toast after 5 seconds
  useEffect(() => {
    if (!balanceNotice) return;
    const t = setTimeout(() => setBalanceNotice(null), 5000);
    return () => clearTimeout(t);
  }, [balanceNotice]);

  const handleSaveState = useCallback(
    (state: Record<string, unknown> | null) => {
      savedStateRef.current = state;
      void saveInProgressGameState(userId, game.id, difficulty, state);
    },
    [userId, game.id, difficulty]
  );

  const handleScoreChange = useCallback((nextScore: number, nextStreak = 0) => {
    setScore(nextScore);
    setStreak(nextStreak);
  }, []);

  const handleStartGame = (useSaved = false) => {
    if (balance?.isExpired) {
      setShowExpiredModal(true);
      return;
    }
    if (!useSaved) {
      savedStateRef.current = null;
      void saveInProgressGameState(userId, game.id, difficulty, null);
    }
    sessionStartRef.current = Date.now();
    sessionTokenRef.current = `${game.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setScore(0);
    setStreak(0);
    setIsPaused(false);
    setSessionResult(null);
    setGameKey((k) => k + 1);
    setPhase('playing');
    playGameSound('start');
  };

  const handleComplete = useCallback(
    async (partial: Omit<GameSessionResult, 'gameId' | 'difficulty' | 'durationSeconds'>) => {
      const durationSeconds = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const fullResult: GameSessionResult = {
        ...partial,
        gameId: game.id,
        difficulty,
        durationSeconds,
      };
      setSessionResult(fullResult);
      setPhase('results');
      playGameSound('complete');

      const { stats, isNewBest: newBest } = await recordCompletedSession(
        userId,
        sessionTokenRef.current,
        fullResult,
        game.skills
      );
      setRecord(stats.records[game.id] ?? null);
      setIsNewBest(newBest);
      savedStateRef.current = null;

      // Award meaningful Learning More XP & log activity
      const xpEarned = Math.max(10, Math.min(60, Math.round(fullResult.score / 15) + 10));
      awardActivityXp(xpEarned, `BrainPlay: ${game.name}`);
      logStudyActivity(`Completed BrainPlay: ${game.name} (${fullResult.score} pts)`);
    },
    [game.id, game.name, game.skills, difficulty, userId, awardActivityXp, logStudyActivity]
  );

  const handleExit = () => {
    if (phase === 'playing') {
      void saveInProgressGameState(userId, game.id, difficulty, savedStateRef.current);
    }
    router.back();
  };

  const toggleMute = () => {
    void updateSoundSettings({ enabled: !soundSettings.enabled });
  };

  const accuracy =
    sessionResult && sessionResult.totalCount > 0
      ? Math.round((sessionResult.correctCount / sessionResult.totalCount) * 100)
      : 0;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Top Game Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <AnimatedPressable
            onPress={handleExit}
            style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
            accessibilityLabel="Back to BrainPlay"
          >
            <Ionicons name="arrow-back" size={19} color={colors.text} />
          </AnimatedPressable>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {game.name}
            </Text>
            {phase === 'playing' ? (
              <View style={styles.scoreRow}>
                <Text style={[styles.scoreBadgeText, { color: game.accentColor }]}>
                  Score {score}
                </Text>
                {streak >= 2 && (
                  <View style={[styles.streakPill, { backgroundColor: 'rgba(245,158,11,0.16)' }]}>
                    <Ionicons name="flame" size={11} color="#D97706" />
                    <Text style={styles.streakText}>{streak}x</Text>
                  </View>
                )}
              </View>
            ) : (
              <Text style={[styles.headerSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {game.subject}
              </Text>
            )}
          </View>

          <View style={styles.headerRight}>
            {balance && (
              <View
                style={[
                  styles.balancePill,
                  {
                    backgroundColor:
                      balance.remainingSeconds <= 120
                        ? 'rgba(239,68,68,0.14)'
                        : isDark
                          ? 'rgba(74,222,128,0.15)'
                          : '#EBF8EE',
                  },
                ]}
              >
                <Ionicons
                  name="hourglass-outline"
                  size={12}
                  color={balance.remainingSeconds <= 120 ? '#EF4444' : colors.brandGreen}
                />
                <Text
                  style={[
                    styles.balancePillText,
                    { color: balance.remainingSeconds <= 120 ? '#EF4444' : colors.mintDark },
                  ]}
                >
                  {formatRemainingTime(balance.remainingSeconds)}
                </Text>
              </View>
            )}

            <AnimatedPressable
              onPress={toggleMute}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
              accessibilityLabel={soundSettings.enabled ? 'Mute game sounds' : 'Unmute game sounds'}
            >
              <Ionicons
                name={soundSettings.enabled ? 'volume-high-outline' : 'volume-mute-outline'}
                size={18}
                color={soundSettings.enabled ? colors.text : colors.textMuted}
              />
            </AnimatedPressable>

            {phase === 'playing' && (
              <>
                <AnimatedPressable
                  onPress={() => setShowInstructions(true)}
                  style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
                  accessibilityLabel="Game instructions"
                >
                  <Ionicons name="help-circle-outline" size={18} color={colors.text} />
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => setIsPaused(true)}
                  style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
                  accessibilityLabel="Pause game"
                >
                  <Ionicons name="pause" size={17} color={colors.text} />
                </AnimatedPressable>
              </>
            )}
          </View>
        </View>

        {/* Balance Mode Warning Toast */}
        {balanceNotice && (
          <View style={[styles.toastBar, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
            <Ionicons name="time-outline" size={16} color="#B45309" />
            <Text style={styles.toastText}>{balanceNotice}</Text>
          </View>
        )}

        {/* PHASE 1: INTRO / INSTRUCTIONS + DIFFICULTY */}
        {phase === 'intro' && (
          <ScrollView contentContainerStyle={styles.introScroll} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.heroCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Image source={game.artwork} style={styles.heroImg} resizeMode="cover" />
              <View style={styles.heroBody}>
                <View style={styles.metaTagRow}>
                  <View style={[styles.catBadge, { backgroundColor: `${game.accentColor}20` }]}>
                    <Text style={[styles.catBadgeText, { color: game.accentColor }]}>
                      {game.subject}
                    </Text>
                  </View>
                  <Text style={[styles.estText, { color: colors.textMuted }]}>
                    ~{game.estimatedMinutes} min
                  </Text>
                  {record && record.bestScore > 0 && (
                    <Text style={[styles.bestBadgeText, { color: colors.brandGreen }]}>
                      Best: {record.bestScore} pts
                    </Text>
                  )}
                </View>

                <Text style={[styles.introTitle, { color: colors.text }]}>{game.name}</Text>
                <Text style={[styles.introDesc, { color: colors.textSecondary }]}>
                  {game.description}
                </Text>

                {/* How to Play */}
                <View
                  style={[
                    styles.howToBox,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC', borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>How to Play</Text>
                  {game.instructions.map((line, i) => (
                    <View key={i} style={styles.instrRow}>
                      <View style={[styles.instrNum, { backgroundColor: `${game.accentColor}22` }]}>
                        <Text style={[styles.instrNumText, { color: game.accentColor }]}>{i + 1}</Text>
                      </View>
                      <Text style={[styles.instrText, { color: colors.textSecondary }]}>{line}</Text>
                    </View>
                  ))}
                </View>

                {/* Difficulty Selector */}
                <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 4 }]}>
                  Select Difficulty
                </Text>
                <View style={styles.diffRow}>
                  {game.difficulties.map((d) => {
                    const active = difficulty === d;
                    return (
                      <AnimatedPressable
                        key={d}
                        onPress={() => {
                          playGameSound('select');
                          setDifficulty(d);
                        }}
                        style={[
                          styles.diffCard,
                          {
                            backgroundColor: active ? game.accentColor : colors.surface,
                            borderColor: active ? game.accentColor : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.diffLabel,
                            { color: active ? '#FFFFFF' : colors.text },
                          ]}
                        >
                          {DIFF_META[d].label}
                        </Text>
                        <Text
                          style={[
                            styles.diffHint,
                            { color: active ? 'rgba(255,255,255,0.86)' : colors.textMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {DIFF_META[d].hint}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </View>

                {/* Primary Play / Resume Buttons */}
                <View style={{ gap: 10, marginTop: 6 }}>
                  {record?.savedState && (
                    <AnimatedPressable
                      onPress={() => handleStartGame(true)}
                      style={[styles.primaryBtn, { backgroundColor: colors.brandGreen }]}
                    >
                      <Ionicons name="play-forward" size={18} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Resume Saved Session</Text>
                    </AnimatedPressable>
                  )}
                  <AnimatedPressable
                    onPress={() => handleStartGame(false)}
                    style={[styles.primaryBtn, { backgroundColor: game.accentColor }]}
                  >
                    <Ionicons name="play" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {record?.savedState ? 'Start Fresh Game' : `Play ${game.name}`}
                    </Text>
                  </AnimatedPressable>
                </View>
              </View>
            </View>
          </ScrollView>
        )}

        {/* PHASE 2: ACTIVE GAMEPLAY */}
        {phase === 'playing' && (
          <View style={{ flex: 1 }}>
            <GameComponent
              key={gameKey}
              difficulty={difficulty}
              savedState={savedStateRef.current}
              onSaveState={handleSaveState}
              onScoreChange={handleScoreChange}
              onComplete={handleComplete}
              isPaused={isPaused || showExpiredModal}
            />
          </View>
        )}

        {/* PHASE 3: COMPLETION / RESULTS SCREEN */}
        {phase === 'results' && sessionResult && (
          <ScrollView contentContainerStyle={styles.resultsScroll} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.resultsCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.trophyCircle, { backgroundColor: `${game.accentColor}20` }]}>
                <Ionicons name="trophy" size={40} color={game.accentColor} />
              </View>

              <Text style={[styles.resultsTitle, { color: colors.text }]}>
                {accuracy >= 80 ? 'Brilliant Work!' : accuracy >= 50 ? 'Great Effort!' : 'Keep Practising!'}
              </Text>
              <Text style={[styles.resultsSub, { color: colors.textSecondary }]}>
                {game.name} · {DIFF_META[difficulty].label}
              </Text>

              {isNewBest && (
                <View style={[styles.newBestPill, { backgroundColor: 'rgba(245,158,11,0.18)' }]}>
                  <Ionicons name="star" size={14} color="#D97706" />
                  <Text style={styles.newBestText}>New Personal Best!</Text>
                </View>
              )}

              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[styles.statVal, { color: game.accentColor }]}>{sessionResult.score}</Text>
                  <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Score</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[styles.statVal, { color: colors.brandGreen }]}>{accuracy}%</Text>
                  <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Accuracy</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {sessionResult.correctCount}/{sessionResult.totalCount}
                  </Text>
                  <Text style={[styles.statLbl, { color: colors.textSecondary }]}>Solved</Text>
                </View>
              </View>

              {sessionResult.summaryNote && (
                <View
                  style={[
                    styles.summaryNoteBox,
                    { backgroundColor: isDark ? 'rgba(74,222,128,0.12)' : '#F0FDF4', borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="sparkles-outline" size={16} color={colors.brandGreen} />
                  <Text style={[styles.summaryNoteText, { color: colors.text }]}>
                    {sessionResult.summaryNote}
                  </Text>
                </View>
              )}

              <View style={{ width: '100%', gap: 10, marginTop: 8 }}>
                <AnimatedPressable
                  onPress={() => handleStartGame(false)}
                  style={[styles.primaryBtn, { backgroundColor: game.accentColor }]}
                >
                  <Ionicons name="refresh" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Play Again</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => router.back()}
                  style={[
                    styles.secondaryBtn,
                    { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="grid-outline" size={17} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                    Back to BrainPlay
                  </Text>
                </AnimatedPressable>
              </View>
            </View>
          </ScrollView>
        )}

        {/* PAUSE MODAL */}
        <Modal visible={isPaused && !showExpiredModal} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="pause-circle-outline" size={40} color={game.accentColor} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>Game Paused</Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                Your Balance Mode timer is paused and your progress is safely saved.
              </Text>
              <View style={{ width: '100%', gap: 9, marginTop: 8 }}>
                <AnimatedPressable
                  onPress={() => setIsPaused(false)}
                  style={[styles.primaryBtn, { backgroundColor: game.accentColor }]}
                >
                  <Ionicons name="play" size={17} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Resume</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => handleStartGame(false)}
                  style={[styles.secondaryBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                >
                  <Ionicons name="refresh" size={17} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Restart</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={handleExit}
                  style={[styles.secondaryBtn, { backgroundColor: 'transparent', borderColor: colors.border }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}>
                    Save & Exit to BrainPlay
                  </Text>
                </AnimatedPressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* IN-GAME INSTRUCTIONS MODAL */}
        <Modal visible={showInstructions} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="help-circle-outline" size={38} color={game.accentColor} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>How to Play {game.name}</Text>
              <View style={{ width: '100%', gap: 8, marginVertical: 4 }}>
                {game.instructions.map((line, i) => (
                  <View key={i} style={styles.instrRow}>
                    <View style={[styles.instrNum, { backgroundColor: `${game.accentColor}22` }]}>
                      <Text style={[styles.instrNumText, { color: game.accentColor }]}>{i + 1}</Text>
                    </View>
                    <Text style={[styles.instrText, { color: colors.textSecondary }]}>{line}</Text>
                  </View>
                ))}
              </View>
              <AnimatedPressable
                onPress={() => setShowInstructions(false)}
                style={[styles.primaryBtn, { backgroundColor: game.accentColor, width: '100%', marginTop: 6 }]}
              >
                <Text style={styles.primaryBtnText}>Back to Game</Text>
              </AnimatedPressable>
            </View>
          </View>
        </Modal>

        {/* BALANCE MODE EXPIRED MODAL */}
        <Modal visible={showExpiredModal} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="leaf-outline" size={42} color={colors.brandGreen} />
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Time for a Study Boost!
              </Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                Your Balance Mode play allowance for today has reached 0:00. Your progress in {game.name} ({DIFF_META[difficulty].label}, Score {score}) is safely saved!
              </Text>
              <Text style={[styles.modalSub, { color: colors.textMuted, fontSize: 12 }]}>
                Daily allowance resets at midnight, or earn +5 bonus minutes right away for each lesson you complete.
              </Text>
              <View style={{ width: '100%', gap: 9, marginTop: 8 }}>
                <AnimatedPressable
                  onPress={() => {
                    setShowExpiredModal(false);
                    router.replace('/(tabs)/subjects' as never);
                  }}
                  style={[styles.primaryBtn, { backgroundColor: colors.brandGreen }]}
                >
                  <Ionicons name="book-outline" size={17} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Go to My Subjects</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => {
                    setShowExpiredModal(false);
                    router.back();
                  }}
                  style={[styles.secondaryBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                    Back to BrainPlay
                  </Text>
                </AnimatedPressable>
              </View>
            </View>
          </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 15.5, fontWeight: '900' },
  headerSub: { fontSize: 11.5, fontWeight: '600' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  scoreBadgeText: { fontSize: 12.5, fontWeight: '900' },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 99,
  },
  streakText: { fontSize: 10.5, fontWeight: '900', color: '#D97706' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 99,
  },
  balancePillText: { fontSize: 11.5, fontWeight: '800' },
  toastBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  toastText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#92400E' },
  introScroll: { padding: 14, paddingBottom: 28 },
  heroCard: { borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
  heroImg: { width: '100%', height: 190 },
  heroBody: { padding: 16, gap: 12 },
  metaTagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  catBadgeText: { fontSize: 11.5, fontWeight: '800' },
  estText: { fontSize: 12, fontWeight: '600' },
  bestBadgeText: { fontSize: 12, fontWeight: '800', marginLeft: 'auto' },
  introTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  introDesc: { fontSize: 14, lineHeight: 21 },
  howToBox: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 8 },
  sectionTitle: { fontSize: 13.5, fontWeight: '900' },
  instrRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  instrNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  instrNumText: { fontSize: 11.5, fontWeight: '900' },
  instrText: { flex: 1, fontSize: 13, lineHeight: 19 },
  diffRow: { flexDirection: 'row', gap: 8 },
  diffCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 3,
  },
  diffLabel: { fontSize: 13.5, fontWeight: '900' },
  diffHint: { fontSize: 10.5, lineHeight: 14 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '800' },
  resultsScroll: { padding: 18, flexGrow: 1, justifyContent: 'center' },
  resultsCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  trophyCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  resultsTitle: { fontSize: 23, fontWeight: '900' },
  resultsSub: { fontSize: 13.5, fontWeight: '700' },
  newBestPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
  },
  newBestText: { fontSize: 12, fontWeight: '900', color: '#B45309' },
  statsGrid: { flexDirection: 'row', gap: 10, width: '100%', marginVertical: 6 },
  statBox: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
  statVal: { fontSize: 20, fontWeight: '900' },
  statLbl: { fontSize: 11.5, fontWeight: '700' },
  summaryNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    width: '100%',
  },
  summaryNoteText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: { fontSize: 19, fontWeight: '900', textAlign: 'center' },
  modalSub: { fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
});
