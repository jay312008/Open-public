import React, { useEffect, useState } from 'react';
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
  TEACHER_VOICES,
  TeacherConfig,
  TeacherPersonalityId,
} from '@/services/teaching/TeacherPersonalityConfig';
import { TeacherPersonaSelectorList } from '@/components/teaching/TeacherPersonaPickerModal';
import {
  fetchInworldVoices,
  getInstalledVoices,
  InstalledVoiceOption,
  InworldVoiceOption,
  speakTextEngine,
  stopSpeechEngine,
  unlockSpeechEngine,
} from '@/services/voice/WebAudioSpeech';

export default function TeacherSettingsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { profile, teacherConfig, updateTeacherConfig, updateProfile, setCompanion } = useApp();

  const [draft, setDraft] = useState<TeacherConfig>({
    ...teacherConfig,
    naturalStudioVoice: Boolean(teacherConfig.naturalStudioVoice),
    qwenRealtimeEnabled: false,
    qwenRealtimeVoice: teacherConfig.qwenRealtimeVoice || 'Cherry',
    inworldVoiceEnabled: teacherConfig.inworldVoiceEnabled !== false,
    inworldVoiceId: teacherConfig.inworldVoiceId || 'Sarah',
    voiceProvider:
      teacherConfig.voiceProvider ??
      (teacherConfig.inworldVoiceEnabled === false ? 'device' : 'inworld'),
    voicePitch: teacherConfig.voicePitch ?? 1.0,
    acknowledgedWarnings:
      profile.teacherPreferences?.acknowledgedWarnings ?? teacherConfig.acknowledgedWarnings ?? [],
  });
  const [installedVoices, setInstalledVoices] = useState<InstalledVoiceOption[]>([]);
  const [inworldVoices, setInworldVoices] = useState<InworldVoiceOption[]>([]);
  const [inworldLoading, setInworldLoading] = useState(false);
  const [inworldErr, setInworldErr] = useState<string | null>(null);
  const [activeVoiceProvider, setActiveVoiceProvider] = useState<'inworld' | 'atlascloud' | 'device'>(
    draft.voiceProvider || 'inworld'
  );
  const [voiceProviderLabel, setVoiceProviderLabel] = useState<string>('Checking connected voice model...');
  const [voiceFallbackReason, setVoiceFallbackReason] = useState<string | null>(null);
  const isOnboarding = onboarding === '1' || !teacherConfig.onboardingCompleted;

  useEffect(() => {
    let active = true;
    void getInstalledVoices(draft.language || 'en-US').then((list) => {
      if (active) setInstalledVoices(list);
    });
    return () => {
      active = false;
    };
  }, [draft.language]);

  const selectedProvider: 'inworld' | 'atlascloud' | 'device' =
    draft.voiceProvider ?? (draft.inworldVoiceEnabled === false ? 'device' : 'inworld');

  useEffect(() => {
    if (selectedProvider === 'device') {
      setActiveVoiceProvider('device');
      setVoiceProviderLabel('Device Built-in Voice (Free Offline)');
      setVoiceFallbackReason(null);
      setInworldVoices([]);
      return;
    }
    let active = true;
    setInworldLoading(true);
    setInworldErr(null);
    void fetchInworldVoices(draft.language || 'en', selectedProvider, true).then((res) => {
      if (!active) return;
      setInworldLoading(false);
      if (res.error) setInworldErr(res.error);
      setInworldVoices(res.voices);
      if (res.activeProvider) setActiveVoiceProvider(res.activeProvider);
      if (res.providerLabel) setVoiceProviderLabel(res.providerLabel);
      setVoiceFallbackReason(res.fallbackReason ?? null);
      if (res.voices.length > 0 && !res.voices.some((v) => v.voiceId === draft.inworldVoiceId)) {
        setDraft((d) => ({ ...d, inworldVoiceId: res.voices[0].voiceId }));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedProvider, draft.language]);

  const activePersonality = getPersonalityById(draft.personalityId);
  const activeVoice = getVoiceById(draft.voiceId);

  const previewVoiceAndPersonality = (
    pId: TeacherPersonalityId = draft.personalityId,
    vId: string = draft.voiceId,
    spd: number = draft.speakingSpeed,
    overrides?: {
      deviceVoiceIdentifier?: string;
      naturalStudioVoice?: boolean;
      inworldVoiceEnabled?: boolean;
      inworldVoiceId?: string;
      voicePitch?: number;
    }
  ) => {
    unlockSpeechEngine();
    const p = getPersonalityById(pId);
    const v = getVoiceById(vId);
    const pitchMult = overrides?.voicePitch ?? draft.voicePitch ?? 1.0;
    speakTextEngine(p.previewLine, {
      language: v.language,
      pitch: Math.max(0.75, Math.min(1.35, ((v.pitch + p.defaultPitch) / 2) * pitchMult)),
      rate: Math.max(0.65, Math.min(1.5, (p.defaultRate + v.rateOffset) * spd)),
      deviceVoiceIdentifier:
        overrides && 'deviceVoiceIdentifier' in overrides
          ? overrides.deviceVoiceIdentifier
          : draft.deviceVoiceIdentifier,
      naturalStudioVoice:
        overrides && 'naturalStudioVoice' in overrides
          ? Boolean(overrides.naturalStudioVoice)
          : Boolean(draft.naturalStudioVoice),
      inworldVoiceEnabled:
        overrides && 'inworldVoiceEnabled' in overrides
          ? Boolean(overrides.inworldVoiceEnabled)
          : Boolean(draft.inworldVoiceEnabled),
      inworldVoiceId:
        overrides && 'inworldVoiceId' in overrides
          ? overrides.inworldVoiceId
          : draft.inworldVoiceId || 'Sarah',
    });
  };

  const handleSave = () => {
    stopSpeechEngine();
    const finalCfg: TeacherConfig = { ...draft, onboardingCompleted: true };
    updateTeacherConfig(finalCfg);
    updateProfile({
      teacherPreferences: {
        activeTeacherId: finalCfg.personalityId,
        acknowledgedWarnings: finalCfg.acknowledgedWarnings ?? [],
      },
    });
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

          {/* Direct History Button */}
          <AnimatedPressable
            onPress={() => router.push('/saved-resources' as never)}
            style={[
              styles.section,
              {
                backgroundColor: colors.surfacePurpleSoft,
                borderColor: colors.purple,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 12,
              },
            ]}
          >
            <Ionicons name="time-outline" size={20} color={colors.purple} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '900', color: colors.text }}>
                Conversation &amp; Live Board History
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                View &amp; replay your previous AI Live Teacher lessons and chats
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.purple} />
          </AnimatedPressable>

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

          {/* 2. Teaching Personality (All 29 Personas: Standard & Vibe + Harsh with Warning Badges) */}
          <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>2. Choose AI Teacher Persona (29)</Text>
            <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
              Swap between Standard &amp; Vibe personas or Harsh Tough-Love personas (flagged with a warning icon). Accuracy is never sacrificed.
            </Text>
            <TeacherPersonaSelectorList
              selectedId={draft.personalityId}
              acknowledgedWarnings={draft.acknowledgedWarnings ?? []}
              onSelect={(nextId, nextAck) => {
                setDraft((d) => ({ ...d, personalityId: nextId, acknowledgedWarnings: nextAck }));
              }}
              onPreview={(spec) => previewVoiceAndPersonality(spec.id, draft.voiceId, draft.speakingSpeed)}
            />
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

            {/* Voice Pitch */}
            <View style={styles.speedRow}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>Voice Pitch:</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[
                  { val: 0.88, label: 'Deep' },
                  { val: 1.0, label: 'Normal' },
                  { val: 1.12, label: 'Bright' },
                ].map((pt) => {
                  const active = Math.abs((draft.voicePitch ?? 1.0) - pt.val) < 0.05;
                  return (
                    <AnimatedPressable
                      key={pt.label}
                      onPress={() => {
                        setDraft((d) => ({ ...d, voicePitch: pt.val }));
                        previewVoiceAndPersonality(draft.personalityId, draft.voiceId, draft.speakingSpeed, {
                          voicePitch: pt.val,
                        });
                      }}
                      style={[
                        styles.speedChip,
                        { backgroundColor: active ? colors.coral : colors.surfaceMuted },
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                        {pt.label}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>

            {/* Connected Voice Engine Selector (Inworld AI -> Atlas Cloud -> Device Built-in Free) */}
            <View
              style={{
                marginTop: 6,
                padding: 12,
                borderRadius: 14,
                gap: 10,
                backgroundColor: selectedProvider !== 'device' ? colors.surfaceCoralSoft : colors.surfaceMuted,
                borderWidth: 1,
                borderColor: selectedProvider !== 'device' ? colors.coral + '44' : colors.border,
              }}
            >
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>
                    Live Teacher Voice Engine
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                      backgroundColor: activeVoiceProvider === 'inworld' || activeVoiceProvider === 'atlascloud' ? colors.surfaceMint : colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        color: activeVoiceProvider === 'inworld' || activeVoiceProvider === 'atlascloud' ? colors.mintDark : colors.textSecondary,
                      }}
                    >
                      Active: {voiceProviderLabel}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11.5, color: colors.textSecondary, lineHeight: 16 }}>
                  Choose your voice engine. If Inworld AI is unavailable, LearnyMol automatically falls back to Atlas Cloud, then free Device Built-in Voice.
                </Text>
              </View>

              {/* 3-Option Provider Selector */}
              <View style={{ gap: 7 }}>
                {[
                  {
                    id: 'inworld' as const,
                    title: 'Inworld AI (Default)',
                    sub: 'Ultra-low latency realtime & flash voices · Falls back to Atlas Cloud if inactive',
                    icon: 'flash-outline' as const,
                  },
                  {
                    id: 'atlascloud' as const,
                    title: 'Atlas Cloud Studio',
                    sub: 'Natural xai/tts-v1 studio voices (Ara, Eve, Rex, Sal, Leo) · Falls back to Device if inactive',
                    icon: 'cloud-outline' as const,
                  },
                  {
                    id: 'device' as const,
                    title: 'Device Built-in Voice (Free)',
                    sub: 'Instant offline speech using your phone/browser — zero cloud credits',
                    icon: 'phone-portrait-outline' as const,
                  },
                ].map((opt) => {
                  const isSelected = selectedProvider === opt.id;
                  return (
                    <AnimatedPressable
                      key={opt.id}
                      onPress={() =>
                        setDraft((d) => ({
                          ...d,
                          voiceProvider: opt.id,
                          inworldVoiceEnabled: opt.id !== 'device',
                          naturalStudioVoice: false,
                          qwenRealtimeEnabled: false,
                        }))
                      }
                      style={[
                        styles.personalityRow,
                        {
                          paddingVertical: 9,
                          backgroundColor: isSelected ? colors.surface : colors.surfaceMuted,
                          borderColor: isSelected ? colors.coral : colors.border,
                          borderWidth: isSelected ? 1.5 : 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={18}
                        color={isSelected ? colors.coral : colors.textSecondary}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                          {opt.title}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 15 }}>
                          {opt.sub}
                        </Text>
                      </View>
                      <Ionicons
                        name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                        size={19}
                        color={isSelected ? colors.coral : colors.textMuted}
                      />
                    </AnimatedPressable>
                  );
                })}
              </View>

              {selectedProvider !== 'device' && voiceFallbackReason ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Ionicons name="information-circle-outline" size={15} color={colors.mintDark} />
                  <Text style={{ flex: 1, fontSize: 11, fontWeight: '600', color: colors.textSecondary, lineHeight: 15 }}>
                    {voiceFallbackReason}
                  </Text>
                </View>
              ) : null}

              {selectedProvider !== 'device' ? (
                <View style={{ gap: 6, marginTop: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                      {activeVoiceProvider === 'atlascloud'
                        ? `Atlas Cloud Voices (${inworldVoices.length})`
                        : activeVoiceProvider === 'inworld'
                          ? `Inworld Voices (${inworldVoices.length})`
                          : `Available Cloud Voices (${inworldVoices.length})`}
                    </Text>
                    <AnimatedPressable
                      onPress={async () => {
                        if (inworldLoading) return;
                        setInworldLoading(true);
                        setInworldErr(null);
                        try {
                          const langPrefix = draft.language === 'fr' ? 'fr' : draft.language === 'en' ? 'en' : undefined;
                          const res = await fetchInworldVoices(langPrefix, selectedProvider, true);
                          setInworldVoices(res.voices);
                          if (res.activeProvider) setActiveVoiceProvider(res.activeProvider);
                          if (res.providerLabel) setVoiceProviderLabel(res.providerLabel);
                          setVoiceFallbackReason(res.fallbackReason ?? null);
                          if (res.error) {
                            setInworldErr(res.error);
                          } else if (res.voices.length === 0) {
                            setInworldErr('No cloud voices available. Device voice will be used automatically.');
                          }
                        } catch (e: any) {
                          setInworldErr(e?.message || 'Failed to load cloud voices.');
                        } finally {
                          setInworldLoading(false);
                        }
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Ionicons name="refresh-outline" size={13} color={colors.coral} />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.text }}>
                        {inworldLoading ? 'Checking...' : 'Refresh'}
                      </Text>
                    </AnimatedPressable>
                  </View>

                  {inworldErr ? (
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.coral }}>
                      {inworldErr}
                    </Text>
                  ) : null}

                  {!inworldLoading && inworldVoices.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                        Tap any voice below to preview and select it for your live teacher.
                      </Text>
                      {inworldVoices.slice(0, 16).map((v) => {
                        const isPicked = (draft.inworldVoiceId || 'ara') === v.voiceId;
                        return (
                          <AnimatedPressable
                            key={v.voiceId}
                            onPress={() => {
                              setDraft((d) => ({ ...d, inworldVoiceId: v.voiceId, inworldVoiceEnabled: true }));
                              previewVoiceAndPersonality(draft.personalityId, draft.voiceId, draft.speakingSpeed, {
                                inworldVoiceEnabled: true,
                                inworldVoiceId: v.voiceId,
                                naturalStudioVoice: false,
                              });
                            }}
                            style={[
                              styles.personalityRow,
                              {
                                paddingVertical: 8,
                                backgroundColor: isPicked ? colors.surface : colors.surfaceMuted,
                                borderColor: isPicked ? colors.coral : colors.border,
                              },
                            ]}
                          >
                            <View style={{ flex: 1, gap: 2 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                                  {v.displayName || v.voiceId}
                                </Text>
                                {v.isCustom ? (
                                  <View
                                    style={{
                                      paddingHorizontal: 6,
                                      paddingVertical: 1,
                                      borderRadius: 999,
                                      backgroundColor: colors.surfaceMint,
                                    }}
                                  >
                                    <Text style={{ fontSize: 10, fontWeight: '800', color: colors.mintDark }}>
                                      Custom
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                              {v.description ? (
                                <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={2}>
                                  {v.description}
                                </Text>
                              ) : v.tags && v.tags.length > 0 ? (
                                <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={1}>
                                  {v.tags.join(' · ')}
                                </Text>
                              ) : null}
                            </View>
                            <Ionicons
                              name={isPicked ? 'checkmark-circle' : 'volume-high-outline'}
                              size={18}
                              color={isPicked ? colors.coral : colors.textSecondary}
                            />
                          </AnimatedPressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Installed Device Voices (from Speech.getAvailableVoicesAsync / speechSynthesis) */}
            {!draft.naturalStudioVoice && !draft.inworldVoiceEnabled && installedVoices.length > 0 ? (
              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                  Installed Device Voices ({installedVoices.length})
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                  Tap any installed voice to preview and select it.
                </Text>
                <View style={{ gap: 6 }}>
                  {installedVoices.slice(0, 8).map((iv) => {
                    const isPicked = draft.deviceVoiceIdentifier === iv.identifier;
                    return (
                      <AnimatedPressable
                        key={iv.identifier}
                        onPress={() => {
                          setDraft((d) => ({ ...d, deviceVoiceIdentifier: iv.identifier }));
                          previewVoiceAndPersonality(draft.personalityId, draft.voiceId, draft.speakingSpeed, {
                            deviceVoiceIdentifier: iv.identifier,
                            naturalStudioVoice: false,
                          });
                        }}
                        style={[
                          styles.personalityRow,
                          {
                            paddingVertical: 8,
                            backgroundColor: isPicked ? colors.surfaceMint : colors.surfaceMuted,
                            borderColor: isPicked ? colors.mintDark : colors.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name="volume-medium-outline"
                          size={15}
                          color={isPicked ? colors.mintDark : colors.textSecondary}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                            {iv.name}
                          </Text>
                          <Text style={{ fontSize: 10.5, color: colors.textSecondary }}>
                            {iv.language}
                            {iv.qualityScore >= 40 ? ' · Enhanced' : ''}
                          </Text>
                        </View>
                        {isPicked ? <Ionicons name="checkmark-circle" size={16} color={colors.mintDark} /> : null}
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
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
