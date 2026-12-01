import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { FEATURE_CREDIT_RULES, SUBSCRIPTION_TIERS } from '@/constants/pricing';

export default function CreditWalletScreen() {
  const { colors } = useTheme();
  const { profile, creditTransactions, grantTestCredits } = useApp();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Credit Wallet" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Balance Card */}
          <View style={[styles.balanceCard, { backgroundColor: colors.mintDark }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.balanceLabel}>Available Test Credits</Text>
              <View style={styles.sandboxPill}>
                <Text style={styles.sandboxText}>SANDBOX MODE</Text>
              </View>
            </View>
            <Text style={styles.balanceNum}>{profile.credits}</Text>
            <Text style={styles.balanceNote}>
              No real payments or subscriptions are active. Test credits let you try AI features transparently.
            </Text>
            <AnimatedPressable
              onPress={() => grantTestCredits(100, 'Sandbox test credit top-up (+100)')}
              style={styles.topupBtn}
            >
              <Ionicons name="add-circle-outline" size={18} color={colors.mintDark} />
              <Text style={[styles.topupText, { color: colors.mintDark }]}>Add +100 Free Test Credits</Text>
            </AnimatedPressable>
          </View>

          {/* Token-Weighted Feature Credit Schedule */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Token-Weighted Credit Schedule</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              1 credit ≈ 1,000–1,500 AI tokens. Core reading & peer features stay free forever.
            </Text>
            {FEATURE_CREDIT_RULES.map((row) => (
              <View key={row.id} style={styles.ruleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.ruleLabel, { color: colors.text }]}>{row.label}</Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>{row.avgTokens}</Text>
                </View>
                <View
                  style={[
                    styles.costBadge,
                    { backgroundColor: row.credits === 0 ? colors.surfaceMint : 'rgba(255, 107, 74, 0.14)' },
                  ]}
                >
                  <Text
                    style={{
                      color: row.credits === 0 ? colors.mintDark : colors.coral,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    {row.credits === 0 ? 'FREE' : `${row.credits} cr`}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Student Plans Preview */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Planned Student Tiers (Preview)</Text>
            {SUBSCRIPTION_TIERS.map((tier) => (
              <View
                key={tier.id}
                style={{
                  borderRadius: 16,
                  borderWidth: tier.highlight ? 1.5 : 1,
                  borderColor: tier.highlight ? colors.coral : colors.border,
                  backgroundColor: tier.highlight ? colors.surfaceCoralSoft : colors.surfaceMuted,
                  padding: 12,
                  gap: 5,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: colors.text }}>{tier.name}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '900', color: colors.coral }}>
                    {tier.priceUsd} · {tier.priceXaf}
                  </Text>
                </View>
                {tier.perks.map((perk) => (
                  <View key={perk} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="checkmark-circle" size={13} color={colors.mintDark} />
                    <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>{perk}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>

          {/* Transaction Ledger */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Credit Activity</Text>
            {creditTransactions.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>No credit activity yet.</Text>
            ) : (
              creditTransactions.map((tx) => (
                <View
                  key={tx.id}
                  style={[styles.txRow, { borderTopColor: colors.borderSubtle }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.txReason, { color: colors.text }]}>{tx.reason}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{tx.createdAt}</Text>
                  </View>
                  <Text
                    style={{
                      color: tx.delta >= 0 ? colors.mintDark : colors.coral,
                      fontWeight: '900',
                      fontSize: 14,
                    }}
                  >
                    {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
                  </Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 14 },
  balanceCard: { borderRadius: 24, padding: 20, gap: 8 },
  balanceLabel: { color: '#E8F7EE', fontSize: 13, fontWeight: '700' },
  sandboxPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  sandboxText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  balanceNum: { color: '#FFFFFF', fontSize: 42, fontWeight: '900', letterSpacing: -1 },
  balanceNote: { color: '#E8F7EE', fontSize: 12.5, lineHeight: 18 },
  topupBtn: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  topupText: { fontWeight: '800', fontSize: 13.5 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  ruleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  ruleLabel: { flex: 1, fontSize: 13, fontWeight: '600' },
  costBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  txReason: { fontSize: 13.5, fontWeight: '700' },
});
