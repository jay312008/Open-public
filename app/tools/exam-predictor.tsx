import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useRouter } from 'expo-router';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';
import { CoinCostHint } from '@/components/ui/CoinIndicators';
import { generateExamPredictions } from '@/lib/aiGateway';

export default function ExamPredictorScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { consumeCredits, profile, learningMemory } = useApp();
  const defaultExam = profile.educationLevel?.includes('A-Level') ? 'GCE A-Level' : 'GCE O-Level';
  const [examType, setExamType] = useState(defaultExam);
  const [subject, setSubject] = useState(profile.selectedSubjects?.[0] ?? 'Mathematics');
  const [topic, setTopic] = useState(learningMemory.weakTopics?.[0] ?? 'Quadratic Equations');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<
    { id: string; question: string; probability: 'High' | 'Medium'; markingTip: string }[]
  >([]);

  const handlePredict = async () => {
    if (loading) return;
    if (!requireCoins(consumeCredits, 2, 'AI Exam Predictor', 'quiz', router)) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await generateExamPredictions({ examType, subject, topic });
      setResults(res.data ?? []);
    } catch {
      setErrorMsg('Could not generate predictions right now. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Exam Predictor" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={[styles.heroIcon, { backgroundColor: colors.surfaceCoralSoft }]}>
              <Ionicons name="radio-button-on" size={30} color={colors.coral} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>Exam Predictor</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              Syllabus-weighted practice forecasts and GCE marking tips tailored to your level.
            </Text>
          </View>

          <View style={[styles.disclaimerBox, { backgroundColor: colors.surfaceAmberSoft, borderColor: colors.border }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
            <Text style={[styles.disclaimerText, { color: colors.textSecondary }]}>
              Note: Likelihood ratings reflect Cameroon GCE syllabus frequency and your weak topics — they are study forecasts, not guaranteed exam questions.
            </Text>
          </View>

          {(learningMemory.weakTopics.length > 0 || (profile.selectedSubjects?.length ?? 0) > 0) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(profile.selectedSubjects ?? []).slice(0, 4).map((subj) => (
                <TouchableOpacity
                  key={`s-${subj}`}
                  onPress={() => setSubject(subj)}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: subject === subj ? colors.coral : colors.surface,
                      borderColor: subject === subj ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.quickChipText, { color: subject === subj ? '#FFFFFF' : colors.text }]}>
                    {subj}
                  </Text>
                </TouchableOpacity>
              ))}
              {learningMemory.weakTopics.slice(0, 4).map((wt) => (
                <TouchableOpacity
                  key={`w-${wt}`}
                  onPress={() => setTopic(wt)}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: topic === wt ? colors.surfacePurpleSoft : colors.surface,
                      borderColor: topic === wt ? colors.purple : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.quickChipText, { color: topic === wt ? colors.purple : colors.textSecondary }]}>
                    Weak: {wt}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.textMuted }]}>Exam Type</Text>
            <TextInput value={examType} onChangeText={setExamType} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <Text style={[styles.label, { color: colors.textMuted }]}>Subject</Text>
            <TextInput value={subject} onChangeText={setSubject} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
            <Text style={[styles.label, { color: colors.textMuted }]}>Topic</Text>
            <TextInput value={topic} onChangeText={setTopic} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
          </View>

          <View style={{ alignItems: 'center', gap: 6 }}>
            <AnimatedPressable
              onPress={handlePredict}
              style={[styles.cta, { backgroundColor: colors.coral, width: '100%', opacity: loading ? 0.7 : 1 }]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.ctaText}>Predict Questions (2 Coins)</Text>
              )}
            </AnimatedPressable>
            <CoinCostHint cost={2} label="AI Exam Forecast" />
          </View>

          {errorMsg && (
            <View style={[styles.card, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.danger }]}>
              <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>{errorMsg}</Text>
            </View>
          )}

          {results.map((r) => (
            <View key={r.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.pill, { backgroundColor: colors.surfaceCoralSoft }]}>
                <Text style={[styles.pillText, { color: colors.coral }]}>{r.probability} Syllabus Priority</Text>
              </View>
              <Text style={[styles.qText, { color: colors.text }]}>{r.question}</Text>
              <Text style={[styles.tipText, { color: colors.mintDark }]}>Marking Tip: {r.markingTip}</Text>
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/tools/ask-molly',
                    params: {
                      subject,
                      initialQuestion: `Walk me through this ${examType} ${subject} (${topic}) practice question step by step:\n${r.question}`,
                    },
                  } as never)
                }
                style={[styles.mollyPracticeBtn, { borderColor: colors.coral }]}
              >
                <Ionicons name="sparkles-outline" size={14} color={colors.coral} />
                <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '700' }}>
                  Solve Step-by-Step with Molly
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 14 },
  hero: { alignItems: 'center', gap: 6 },
  heroIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '900' },
  sub: { fontSize: 13, textAlign: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 8 },
  label: { fontSize: 11.5, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, padding: 10, fontSize: 14, fontWeight: '600' },
  cta: { paddingVertical: 14, borderRadius: 999, alignItems: 'center' },
  ctaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '800' },
  qText: { fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  tipText: { fontSize: 12.5, lineHeight: 18 },
  disclaimerBox: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 14, borderWidth: 1, alignItems: 'flex-start' },
  disclaimerText: { flex: 1, fontSize: 12, lineHeight: 17 },
  chipRow: { gap: 8, paddingVertical: 2 },
  quickChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  quickChipText: { fontSize: 12, fontWeight: '700' },
  mollyPracticeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingVertical: 8, marginTop: 4 },
});
