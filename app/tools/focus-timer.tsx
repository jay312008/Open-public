import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { getCompanionById } from '@/constants/assets';

interface TimerPreset {
  id: string;
  label: string;
  minutes: number;
  kind: 'study' | 'break';
}

const PRESETS: TimerPreset[] = [
  { id: 'sprint', label: '15m Sprint', minutes: 15, kind: 'study' },
  { id: 'pomodoro', label: '25m Focus', minutes: 25, kind: 'study' },
  { id: 'deep', label: '50m Exam Prep', minutes: 50, kind: 'study' },
  { id: 'break', label: '5m Break', minutes: 5, kind: 'break' },
];

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function FocusTimerScreen() {
  const { colors } = useTheme();
  const { profile, logStudyActivity } = useApp();
  const companion = getCompanionById(profile.companionId);

  const [preset, setPreset] = useState<TimerPreset>(PRESETS[1]);
  const [goal, setGoal] = useState('Finish 1 past-paper section without distractions');
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[1].minutes * 60);
  const [running, setRunning] = useState(false);
  const [sessionsDone, setSessionsDone] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const totalSeconds = preset.minutes * 60;
  const elapsedPct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100));

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setSessionsDone((n) => n + 1);
          if (preset.kind === 'study') {
            logStudyActivity(`Completed ${preset.minutes}m Focus Session: ${goal.trim() || 'Study Sprint'}`);
          }
          Alert.alert(
            preset.kind === 'study' ? 'Focus Session Complete!' : 'Break Over!',
            preset.kind === 'study'
              ? `Great discipline! You completed ${preset.minutes} focused minutes. Take a quick 5-minute break.`
              : 'Ready for your next study block?'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, preset, goal, logStudyActivity]);

  const selectPreset = (p: TimerPreset) => {
    setRunning(false);
    setPreset(p);
    setSecondsLeft(p.minutes * 60);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(preset.minutes * 60);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <BrandHeader showBack title="Focus Study Timer" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Preset Pills */}
          <View style={styles.presetRow}>
            {PRESETS.map((p) => {
              const active = p.id === preset.id;
              return (
                <AnimatedPressable
                  key={p.id}
                  onPress={() => selectPreset(p)}
                  style={[
                    styles.presetPill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                    {p.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Main Timer Card */}
          <View style={[styles.timerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <CompanionAvatar
              companionId={profile.companionId}
              mood={running ? 'thinking' : sessionsDone > 0 ? 'celebrate' : 'happy'}
              size={64}
            />
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.coral, letterSpacing: 0.5 }}>
              {preset.kind === 'study' ? 'DEEP FOCUS BLOCK' : 'RECHARGE BREAK'}
            </Text>
            <Text style={[styles.clockText, { color: colors.text }]}>{formatClock(secondsLeft)}</Text>

            <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${elapsedPct}%`,
                    backgroundColor: preset.kind === 'study' ? colors.coral : colors.mintDark,
                  },
                ]}
              />
            </View>

            <View style={styles.controlsRow}>
              <AnimatedPressable
                onPress={() => {
                  if (secondsLeft === 0) setSecondsLeft(preset.minutes * 60);
                  setRunning((r) => !r);
                }}
                style={[styles.mainBtn, { backgroundColor: running ? colors.purple : colors.coral }]}
              >
                <Ionicons name={running ? 'pause' : 'play'} size={18} color="#FFFFFF" />
                <Text style={styles.mainBtnText}>{running ? 'Pause' : 'Start Focus'}</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={resetTimer}
                style={[styles.resetBtn, { backgroundColor: colors.surfaceMuted }]}
                accessibilityLabel="Reset timer"
              >
                <Ionicons name="refresh" size={18} color={colors.text} />
              </AnimatedPressable>
            </View>

            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center' }}>
              {running
                ? `${companion.name} is keeping watch — stay off other tabs until the timer ends!`
                : `Completed ${sessionsDone} focus block${sessionsDone === 1 ? '' : 's'} this session.`}
            </Text>
          </View>

          {/* Study Goal Input */}
          <View style={[styles.goalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>Current Session Goal</Text>
            <TextInput
              value={goal}
              onChangeText={setGoal}
              placeholder="What will you finish in this study block?"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.goalInput,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border, color: colors.text },
              ]}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  presetPill: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  timerCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  clockText: { fontSize: 54, fontWeight: '900', letterSpacing: 1 },
  track: { width: '100%', height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  fill: { height: '100%', borderRadius: 4 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  mainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: 999,
  },
  mainBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  resetBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  goalCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 8 },
  goalInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13.5 },
});
