/**
 * Legal, Privacy Policy, Terms of Service & AI Safety Screen
 * ------------------------------------------------------------
 * Required by Google Play Store (Data Safety & AI-Generated Content Policy)
 * and Apple App Store (Guidelines 5.1.1 & 1.2).
 */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

type LegalTab = 'privacy' | 'terms' | 'safety';

export default function LegalScreen() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<LegalTab>('privacy');

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Privacy & Terms" />
        <View style={styles.tabRow}>
          {(
            [
              { id: 'privacy' as const, label: 'Privacy Policy' },
              { id: 'terms' as const, label: 'Terms of Use' },
              { id: 'safety' as const, label: 'AI & Community' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <AnimatedPressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[
                  styles.tabBtn,
                  { backgroundColor: active ? colors.coral : colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                  {t.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {tab === 'privacy' && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.heading, { color: colors.text }]}>LearnyMol Privacy Policy</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>Effective Date: December 2026</Text>

              <Text style={[styles.subhead, { color: colors.text }]}>1. Information We Collect</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                LearnyMol stores your study profile (display name, education level, chosen subjects, study timetable,
                quiz history, and XP progress) locally on your device. If you sign in with an optional cloud account,
                your profile and progress are securely synced using Supabase so you can access them across devices.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>2. Camera, Microphone & Photos</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                Microphone access is used only when you tap the voice button to speak with Molly Live Teacher. Camera
                and photo library access are used only when you choose to upload class notes, exam questions, or
                community study images. We never record audio or capture photos in the background.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>3. AI Processing</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                Questions and study prompts you submit to Molly AI or AI Teachers are sent securely over HTTPS to our
                AI gateway solely to generate educational explanations, quizzes, and study plans. You can disable
                Shared Learning Memory at any time in Settings.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>4. Data Deletion & Control</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                You can delete your account and erase all local study data directly inside Settings → Delete Account &
                Local Data at any time. For additional privacy requests, contact support@learnymol.app.
              </Text>
            </View>
          )}

          {tab === 'terms' && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.heading, { color: colors.text }]}>Terms of Service</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>Effective Date: December 2026</Text>

              <Text style={[styles.subhead, { color: colors.text }]}>1. Educational Purpose</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                LearnyMol is an educational study companion designed to help students learn O-Level, A-Level, and
                University subjects. Always verify critical exam formulas and official syllabus requirements with your
                school or examination board.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>2. Acceptable Community Conduct</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                LearnyMol has zero tolerance for harassment, hate speech, spam, cheating services, or inappropriate
                content in Community posts or Study Groups. Violating content may be removed and offending accounts
                restricted.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>3. App Updates</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                LearnyMol may deliver lightweight Over-the-Air (OTA) improvements and notify you when major updates are
                available on Google Play or the Apple App Store.
              </Text>
            </View>
          )}

          {tab === 'safety' && (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="shield-checkmark" size={22} color={colors.mintDark} />
                <Text style={[styles.heading, { color: colors.text }]}>AI & Community Safety</Text>
              </View>

              <Text style={[styles.subhead, { color: colors.text }]}>AI-Generated Content Notice</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                Explanations, quizzes, and live whiteboard steps from Molly and AI Teachers are generated by artificial
                intelligence. While we validate calculations and filter off-topic content, AI can occasionally make
                mistakes. Please double-check important answers.
              </Text>

              <Text style={[styles.subhead, { color: colors.text }]}>Reporting & Blocking</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>
                In the Community feed or any student profile, tap the menu button to Report inappropriate posts (which
                immediately hides them from your feed) or Block a user so their posts no longer appear.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  tabRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, marginBottom: 12 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, borderWidth: 1, alignItems: 'center' },
  scroll: { paddingHorizontal: 18, paddingBottom: 40 },
  card: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 10 },
  heading: { fontSize: 18, fontWeight: '900' },
  meta: { fontSize: 12, fontWeight: '600' },
  subhead: { fontSize: 14.5, fontWeight: '800', marginTop: 6 },
  body: { fontSize: 13.5, lineHeight: 21 },
});
