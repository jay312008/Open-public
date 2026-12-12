import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { getCompanionById } from '@/constants/assets';

export function AskMollyPanel() {
  const { colors, isDark } = useTheme();
  const { profile, timetableSlots } = useApp();
  const router = useRouter();
  const [quickPrompt, setQuickPrompt] = useState('');
  const companion = getCompanionById(profile.companionId);

  const todayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  const todaySlots = timetableSlots.filter((s) => s.day === todayName).slice(0, 3);

  const handleSend = () => {
    const q = quickPrompt.trim();
    if (!q) {
      router.push('/tools/ask-molly' as never);
      return;
    }
    setQuickPrompt('');
    router.push({ pathname: '/tools/ask-molly', params: { initialQuestion: q } } as never);
  };

  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: isDark ? 'rgba(24, 30, 38, 0.92)' : 'rgba(255, 255, 255, 0.92)',
          borderColor: colors.border,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.avatarRing, { backgroundColor: colors.surfaceMint }]}>
          <CompanionAvatar companionId={profile.companionId} size={38} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Ask {companion.name} AI</Text>
          <View style={styles.onlineRow}>
            <View style={[styles.dot, { backgroundColor: colors.brandGreen }]} />
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>Online · 1-on-1 Tutor</Text>
          </View>
        </View>
      </View>

      {/* Quick Ask Input */}
      <View style={[styles.inputWrap, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
        <TextInput
          value={quickPrompt}
          onChangeText={setQuickPrompt}
          onSubmitEditing={handleSend}
          placeholder={`Ask ${companion.name} anything...`}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
        />
        <AnimatedPressable
          onPress={handleSend}
          style={[styles.sendBtn, { backgroundColor: colors.coral }]}
          accessibilityLabel="Send question to Molly"
        >
          <Ionicons name="arrow-up" size={16} color="#FFFFFF" />
        </AnimatedPressable>
      </View>

      {/* Quick Prompts */}
      <View style={{ gap: 6 }}>
        {[
          'Explain quadratic equations step-by-step',
          'Quiz me on today’s weak topics',
          'Draw a physics circuit diagram',
        ].map((p) => (
          <AnimatedPressable
            key={p}
            onPress={() => router.push({ pathname: '/tools/ask-molly', params: { initialQuestion: p } } as never)}
            style={[styles.promptChip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
          >
            <Ionicons name="sparkles-outline" size={14} color={colors.brandGreen} />
            <Text style={{ fontSize: 12.5, color: colors.text, flex: 1 }} numberOfLines={1}>
              {p}
            </Text>
          </AnimatedPressable>
        ))}
      </View>

      {/* Today's Study Plan */}
      <View style={[styles.section, { borderTopColor: colors.border }]}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Today’s Study Plan</Text>
          <AnimatedPressable onPress={() => router.push('/timetable' as never)}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.coral }}>Edit</Text>
          </AnimatedPressable>
        </View>
        {todaySlots.length > 0 ? (
          <View style={{ gap: 8 }}>
            {todaySlots.map((slot) => (
              <View
                key={slot.id}
                style={[styles.slotCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.brandGreen }}>{slot.timeRange}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                  {slot.subjectName}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textSecondary }} numberOfLines={1}>
                  {slot.topic}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <AnimatedPressable
            onPress={() => router.push('/timetable' as never)}
            style={[styles.emptyPlan, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
          >
            <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
            <Text style={{ fontSize: 12.5, color: colors.textSecondary, flex: 1 }}>
              No sessions scheduled for {todayName}. Tap to generate your study plan.
            </Text>
          </AnimatedPressable>
        )}
      </View>

      {/* Stats */}
      <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
        <View style={[styles.statPill, { backgroundColor: colors.surfaceMint }]}>
          <Ionicons name="flame-outline" size={16} color={colors.mintDark} />
          <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.mintDark }}>
            {profile.streakDays}d Streak
          </Text>
        </View>
        <View style={[styles.statPill, { backgroundColor: colors.surfaceCoralSoft }]}>
          <Ionicons name="flash-outline" size={16} color={colors.coral} />
          <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.coral }}>
            {profile.credits} Credits
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 316,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    alignSelf: 'flex-start',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarRing: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '800' },
  onlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  input: { flex: 1, fontSize: 13.5, paddingVertical: 4 },
  sendBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  section: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 13.5, fontWeight: '800' },
  slotCard: { padding: 10, borderRadius: 12, borderWidth: 1, gap: 2 },
  emptyPlan: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1 },
  statsRow: { borderTopWidth: 1, paddingTop: 12, flexDirection: 'row', gap: 8 },
  statPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
  },
});
