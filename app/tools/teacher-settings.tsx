import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { COMPANION_REGISTRY, CompanionId } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  getPersonalityById,
  getVoiceById,
  TEACHER_PERSONALITIES,
  TEACHER_VOICES,
  TeacherConfig,
  TeacherPersonalityId,
} from '@/services/teaching/TeacherPersonalityConfig';
import {
  speakTextEngine,
  stopSpeechEngine,
  unlockSpeechEngine,
} from '@/services/voice/WebAudioSpeech';

export default function TeacherSettingsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { teacherConfig, updateTeacherConfig, setCompanion } = useApp();

  const [draft, setDraft] = useState<TeacherConfig>(teacherConfig);
  const isOnboarding = onboarding === '1' || !teacherConfig.onboardingCompleted;

  const activePersonality = getPersonalityById(draft.personalityId);
  const activeVoice = getVoiceById(draft.voiceId);

  const previewVoiceAndPersonality = (
    pId: TeacherPersonalityId = draft.personalityId,
    vId: string = draft.voiceId,
    spd: number = draft.speakingSpeed
  ) => {
    unlockSpeechEngine();
    const p = getPersonalityById(pId);
    const v = getVoiceById(vId);
    speakTextEngine(p.previewLine, {
      language: v.language,
      pitch: Math.max(0.75, Math.min(1.35, (v.pitch + p.defaultPitch) / 2)),
      rate: Math.max(0.65, Math.min(1.5, (p.defaultRate + v.rateOffset) * spd)),
    });
  };

  const handleSave = () => {
    stopSpeechEngine();
    const finalCfg: TeacherConfig = { ...draft, onboardingCompleted: true };
    updateTeacherConfig(finalCfg);
    setCompanion(finalCfg.characterId);
    if (isOnboarding) {
      router.replace('/tools/live-teacher' as never);
    } else {
      router.back();
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <BrandHeader
          showBack
          title={isOnboarding ? 'Personalize Your AI Teacher' : 'Teacher Settings'}
        />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Live Preview Banner */}
          <View style={[styles.previewCard, { backgroundColor: colors.surface, borderColor: colors.coral }]}>
            <CompanionAvatar companionId={draft.characterId} mood="happy" size={58} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.previewTitle, { color: colors.text }]}>
                {activePersonality.name} · {activeVoice.name}
              </Text>
              <Text style={[styles.previewQuote, { color: colors.textSecondary }]}>
                “{activePersonality.previewLine}”
              </Text>
            </View>
            <AnimatedPressable
              onPress={() => previewVoiceAndPersonality()}
              style={[styles.playBtn, { backgroundColor: colors.coral }]}
              accessibilityLabel="Preview teacher voice"
            >
              <Ionicons name="volume-high" size={18} color="#FFFFFF" />
            </AnimatedPressable>
          </View>

          {/* 1. Character Selection */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>1. Choose Your Teacher Character</Text>
            <View style={styles.grid}>
              {COMPANION_REGISTRY.map((comp) => {
                const selected = draft.characterId === comp.id;
                return (
                  <AnimatedPressable
                    key={comp.id}
                    onPress={() => setDraft((d) => ({ ...d, characterId: comp.id as CompanionId }))}
                    style={[
                      styles.charCard,
                      {
                        backgroundColor: selected ? colors.surfaceCoralSoft : colors.surfaceMuted,
                        borderColor: selected ? colors.coral : colors.border,
                      },
                    ]}
                  >
                    <CompanionAvatar companionId={comp.id} size={46} />
                    <Text style={[styles.charName, { color: colors.text }]}>{comp.name}</Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{comp.subtitle}</Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>

          {/* 2. Teaching Personality (8 Behavioral Styles) */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>2. Choose Teaching Personality</Text>
            <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
              Changes how your AI teacher explains, questions, encourages, and corrects mistakes.
            </Text>
            <View style={{ gap: 8 }}>
              {TEACHER_PERSONALITIES.map((p) => {
                const selected = draft.personalityId === p.id;
                return (
                  <View key={p.id} style={{ gap: 6 }}>
                    <AnimatedPressable
                      onPress={() => {
                        setDraft((d) => ({ ...d, personalityId: p.id }));
                        previewVoiceAndPersonality(p.id, draft.voiceId, draft.speakingSpeed);
                      }}
                      style={[
                        styles.personalityRow,
                        {
                          backgroundColor: selected ? `${p.accent}18` : colors.surfaceMuted,
                          borderColor: selected ? p.accent : colors.border,
                        },
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: p.accent }]} />
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={[styles.pName, { color: colors.text }]}>{p.name}</Text>
                          {p.warningTitle && (
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 3,
                                backgroundColor: '#FEE2E2',
                                paddingHorizontal: 6,
                                paddingVertical: 2,
                                borderRadius: 6,
                              }}
                            >
                              <Ionicons name="warning" size={11} color="#B91C1C" />
                              <Text style={{ fontSize: 10, fontWeight: '900', color: '#B91C1C' }}>WARNING</Text>
                            </View>
                          )}
                        </View>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{p.tagline}</Text>
                      </View>
                      {selected && <Ionicons name="checkmark-circle" size={20} color={p.accent} />}
                    </AnimatedPressable>
                    {p.warningMessage && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: 8,
                          padding: 10,
                          borderRadius: 12,
                          backgroundColor: '#FEF2F2',
                          borderWidth: 1,
                          borderColor: '#FCA5A5',
                        }}
                      >
                        <Ionicons name="warning" size={16} color="#B91C1C" style={{ marginTop: 1 }} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#991B1B' }}>
                            {p.warningTitle}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: '#7F1D1D', lineHeight: 16 }}>
                            {p.warningMessage}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* 3. Voice & Speaking Speed */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>3. Voice & Speaking Speed</Text>
            <View style={{ gap: 8 }}>
              {TEACHER_VOICES.map((v) => {
                const selected = draft.voiceId === v.id;
                return (
                  <AnimatedPressable
                    key={v.id}
                    onPress={() => {
                      setDraft((d) => ({ ...d, voiceId: v.id, language: v.language }));
                      previewVoiceAndPersonality(draft.personalityId, v.id, draft.speakingSpeed);
                    }}
                    style={[
                      styles.personalityRow,
                      {
                        backgroundColor: selected ? colors.surfaceMint : colors.surfaceMuted,
                        borderColor: selected ? colors.mintDark : colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="mic-outline" size={16} color={selected ? colors.mintDark : colors.textSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pName, { color: colors.text }]}>{v.name}</Text>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>{v.accentLabel}</Text>
                    </View>
                    {selected && <Ionicons name="checkmark-circle" size={18} color={colors.mintDark} />}
                  </AnimatedPressable>
                );
              })}
            </View>

            <View style={styles.speedRow}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Speaking Speed:</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[0.75, 1.0, 1.25, 1.5].map((s) => {
                  const active = draft.speakingSpeed === s;
                  return (
                    <AnimatedPressable
                      key={s}
                      onPress={() => {
                        setDraft((d) => ({ ...d, speakingSpeed: s }));
                        previewVoiceAndPersonality(draft.personalityId, draft.voiceId, s);
                      }}
                      style={[
                        styles.speedChip,
                        { backgroundColor: active ? colors.coral : colors.surfaceMuted },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                        {s}x
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* 4. Teaching Preferences */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>4. Teaching Preferences</Text>
            {(
              [
                { key: 'hintsBeforeAnswers', label: 'Give hints before revealing answers' },
                { key: 'autoPracticeQuestion', label: 'Prepare a practice question after each lesson' },
                { key: 'askQuestionsFrequently', label: 'Ask quick check-in questions while teaching' },
                { key: 'guidedSolvingDefault', label: 'Enable "Guide me while I solve" by default' },
              ] as const
            ).map((item) => (
              <View key={item.key} style={styles.switchRow}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.text }}>{item.label}</Text>
                <Switch
                  value={draft[item.key]}
                  onValueChange={(val) => setDraft((d) => ({ ...d, [item.key]: val }))}
                  trackColor={{ false: colors.border, true: colors.coral }}
                />
              </View>
            ))}
          </View>

          <AnimatedPressable onPress={handleSave} style={[styles.saveBtn, { backgroundColor: colors.coral }]}>
            <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
            <Text style={styles.saveText}>
              {isOnboarding ? 'Start Live Teaching Session' : 'Save Teacher Settings'}
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  previewTitle: { fontSize: 14, fontWeight: '800' },
  previewQuote: { fontSize: 12.5, lineHeight: 17, fontStyle: 'italic' },
  playBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  section: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  charCard: {
    width: '47%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  charName: { fontSize: 14, fontWeight: '800' },
  personalityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pName: { fontSize: 13.5, fontWeight: '800' },
  speedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  speedChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 2 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
});
