import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  FEATURE_CREDIT_RULES,
  ONE_TIME_COIN_PACKS,
  PlanTierId,
  SUBSCRIPTION_TIERS,
} from '@/constants/pricing';

const PAYMENTS_API_BASE =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/payments`
    : 'https://learny-nu.vercel.app/api/payments';

interface PendingCheckout {
  transId: string;
  label: string;
  coins: number;
  planTier?: PlanTierId | null;
}

export default function CreditWalletScreen() {
  const { colors } = useTheme();
  const { profile, creditTransactions, claimDailyCoins, applyPurchase } = useApp();
  const [storeTab, setStoreTab] = useState<'packs' | 'plans'>('plans');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const currentTier = profile.planTier ?? 'free';
  const currentTierLabel =
    SUBSCRIPTION_TIERS.find((t) => t.id === currentTier)?.name ?? 'Free Starter';

  const handleClaimDaily = () => {
    const res = claimDailyCoins();
    setStatusBanner(res.message);
  };

  const handleCheckout = async (itemId: string, label: string, coins: number, planTier?: PlanTierId) => {
    if (busyItemId) return;
    setBusyItemId(itemId);
    setStatusBanner(null);
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}?route=initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          userId: profile.id,
          email: profile.email || undefined,
          redirectUrl:
            Platform.OS === 'web' && typeof window !== 'undefined'
              ? window.location.href
              : 'https://learny-nu.vercel.app/wallet',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Checkout Unavailable', data?.error || 'Could not start payment. Please try again.');
        return;
      }

      if (data.mode === 'sandbox') {
        applyPurchase(coins, `${label} (Preview Mode)`, planTier, data.transId);
        setStatusBanner(`+${coins} Learnly Coins added (${label} — Sandbox Preview). Add Fapshi keys in Vercel to collect live MTN MoMo & Orange Money.`);
        return;
      }

      if (data.link && data.transId) {
        setPendingCheckout({ transId: data.transId, label, coins, planTier: planTier ?? null });
        await Linking.openURL(data.link);
      }
    } catch {
      Alert.alert('Network Error', 'Could not reach the payment server. Check your internet connection.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleVerifyPending = async () => {
    if (!pendingCheckout) return;
    setBusyItemId('verify');
    try {
      const res = await fetch(
        `${PAYMENTS_API_BASE}?route=status&transId=${encodeURIComponent(pendingCheckout.transId)}`
      );
      const data = await res.json();
      if (String(data?.status).toUpperCase() === 'SUCCESSFUL') {
        applyPurchase(
          pendingCheckout.coins,
          `${pendingCheckout.label} (Mobile Money)`,
          pendingCheckout.planTier ?? undefined,
          pendingCheckout.transId
        );
        setStatusBanner(`Payment confirmed! +${pendingCheckout.coins} Learnly Coins added to your wallet.`);
        setPendingCheckout(null);
      } else {
        setStatusBanner(`Payment status: ${data?.status || 'PENDING'}. Complete the Mobile Money prompt on your phone, then tap Verify again.`);
      }
    } catch {
      setStatusBanner('Could not check payment status right now. Please try again in a moment.');
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Learnly Coins & Plans" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Hero Balance Card */}
          <View style={[styles.balanceCard, { backgroundColor: colors.mintDark }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="sparkles" size={16} color="#E8F7EE" />
                <Text style={styles.balanceLabel}>Learnly Coins Balance</Text>
              </View>
              <View style={styles.tierPill}>
                <Text style={styles.tierText}>{currentTierLabel.toUpperCase()}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text style={styles.balanceNum}>{profile.credits}</Text>
              <Text style={{ color: '#E8F7EE', fontSize: 15, fontWeight: '800' }}>Coins</Text>
            </View>
            <Text style={styles.balanceNote}>
              Pay with MTN MoMo or Orange Money. Core notes, flashcards, timetable, novels & peer groups stay free forever.
            </Text>
            <AnimatedPressable onPress={handleClaimDaily} style={styles.topupBtn}>
              <Ionicons name="gift-outline" size={17} color={colors.mintDark} />
              <Text style={[styles.topupText, { color: colors.mintDark }]}>Claim +5 Free Daily Coins</Text>
            </AnimatedPressable>
          </View>

          {statusBanner && (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark },
              ]}
            >
              <Ionicons name="information-circle" size={18} color={colors.mintDark} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, lineHeight: 18 }}>
                {statusBanner}
              </Text>
            </View>
          )}

          {pendingCheckout && (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Confirm Mobile Money Payment
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                Finished approving {pendingCheckout.label} on MTN MoMo or Orange Money? Tap below to credit +{pendingCheckout.coins} Coins.
              </Text>
              <AnimatedPressable
                onPress={handleVerifyPending}
                style={[styles.payBtn, { backgroundColor: colors.coral }]}
              >
                {busyItemId === 'verify' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.payBtnText}>Verify & Claim +{pendingCheckout.coins} Coins</Text>
                )}
              </AnimatedPressable>
            </View>
          )}

          {/* Store Mode Toggle: Monthly Plans vs One-Time Coin Packs */}
          <View style={[styles.segmentWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AnimatedPressable
              onPress={() => setStoreTab('plans')}
              style={[
                styles.segmentBtn,
                storeTab === 'plans' && { backgroundColor: colors.mintDark },
              ]}
            >
              <Text
                style={{
                  color: storeTab === 'plans' ? '#FFFFFF' : colors.textSecondary,
                  fontWeight: '800',
                  fontSize: 13,
                }}
              >
                Monthly Plans (Best Value)
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setStoreTab('packs')}
              style={[
                styles.segmentBtn,
                storeTab === 'packs' && { backgroundColor: colors.coral },
              ]}
            >
              <Text
                style={{
                  color: storeTab === 'packs' ? '#FFFFFF' : colors.textSecondary,
                  fontWeight: '800',
                  fontSize: 13,
                }}
              >
                One-Time Coin Packs
              </Text>
            </AnimatedPressable>
          </View>

          {/* MONTHLY PLANS */}
          {storeTab === 'plans' && (
            <View style={{ gap: 12 }}>
              {SUBSCRIPTION_TIERS.map((tier) => {
                const isCurrent = currentTier === tier.id;
                const isBusy = busyItemId === tier.id;
                return (
                  <View
                    key={tier.id}
                    style={[
                      styles.planCard,
                      {
                        borderWidth: tier.highlight ? 1.8 : 1,
                        borderColor: tier.highlight ? colors.coral : colors.border,
                        backgroundColor: tier.highlight ? colors.surfaceCoralSoft : colors.surface,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>{tier.name}</Text>
                          {tier.badge && (
                            <View style={{ backgroundColor: colors.coral, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                              <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{tier.badge}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{tier.tagline}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 15, fontWeight: '900', color: colors.coral }}>{tier.priceXaf}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{tier.priceUsd}</Text>
                      </View>
                    </View>

                    {tier.bonusCredits > 0 && (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: colors.surfaceMint,
                          borderRadius: 12,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="sparkles" size={14} color={colors.mintDark} />
                          <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '900' }}>
                            {tier.baseCredits} Base + {tier.bonusCredits} Bonus = {tier.monthlyCredits} Coins
                          </Text>
                        </View>
                        {tier.savingsLabel && (
                          <Text style={{ color: colors.coral, fontSize: 10, fontWeight: '900' }}>{tier.savingsLabel}</Text>
                        )}
                      </View>
                    )}

                    <View style={{ gap: 6, marginTop: 4 }}>
                      {tier.perks.map((perk) => (
                        <View key={perk} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                          <Ionicons name="checkmark-circle" size={15} color={colors.mintDark} />
                          <Text style={{ fontSize: 12.5, color: colors.text, flex: 1, lineHeight: 17 }}>{perk}</Text>
                        </View>
                      ))}
                    </View>

                    {tier.amountXaf > 0 && (
                      <AnimatedPressable
                        onPress={() => handleCheckout(tier.id, tier.name, tier.monthlyCredits, tier.id)}
                        disabled={Boolean(busyItemId)}
                        style={[
                          styles.payBtn,
                          {
                            backgroundColor: isCurrent ? colors.surfaceMuted : tier.highlight ? colors.coral : colors.mintDark,
                            marginTop: 6,
                          },
                        ]}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="phone-portrait-outline" size={15} color={isCurrent ? colors.text : '#FFFFFF'} />
                            <Text style={[styles.payBtnText, isCurrent && { color: colors.text }]}>
                              {isCurrent ? 'Renew Plan with MoMo / OM' : `Activate ${tier.name} · ${tier.priceXaf}`}
                            </Text>
                          </>
                        )}
                      </AnimatedPressable>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* ONE-TIME EMERGENCY COIN REFILLS (No bonus, decoy contrast to Monthly Plans) */}
          {storeTab === 'packs' && (
            <View style={{ gap: 12 }}>
              <AnimatedPressable
                onPress={() => setStoreTab('plans')}
                style={[
                  styles.banner,
                  { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral },
                ]}
              >
                <Ionicons name="trending-up" size={18} color={colors.coral} />
                <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, lineHeight: 17, fontWeight: '700' }}>
                  Smart Tip: Quick Refill gives 115 Coins for 1,500 FCFA — Scholar Plus gives 300 Coins + Studio Voice + Rollover for just 500 FCFA more. Tap to switch!
                </Text>
              </AnimatedPressable>
              {ONE_TIME_COIN_PACKS.map((pack) => {
                const isBusy = busyItemId === pack.id;
                return (
                  <View
                    key={pack.id}
                    style={[
                      styles.planCard,
                      {
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>{pack.name}</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 13.5, fontWeight: '800', marginTop: 2 }}>
                          +{pack.coins} Learnly Coins
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text }}>{pack.priceXaf}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{pack.priceUsd}</Text>
                      </View>
                    </View>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
                      {pack.description}
                    </Text>
                    <AnimatedPressable
                      onPress={() => handleCheckout(pack.id, `${pack.name} (+${pack.coins} Coins)`, pack.coins)}
                      disabled={Boolean(busyItemId)}
                      style={[
                        styles.payBtn,
                        { backgroundColor: colors.surfaceMuted, marginTop: 4 },
                      ]}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color={colors.text} />
                      ) : (
                        <>
                          <Ionicons name="wallet-outline" size={15} color={colors.text} />
                          <Text style={[styles.payBtnText, { color: colors.text }]}>
                            Emergency Refill · {pack.priceXaf}
                          </Text>
                        </>
                      )}
                    </AnimatedPressable>
                  </View>
                );
              })}
            </View>
          )}

          {/* Coin Cost Schedule */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Coin Cost per Feature</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              Transparent pricing — you only spend Coins when AI generates new answers, vision OCR, or studio voice.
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
                    { backgroundColor: row.credits === 0 ? colors.surfaceMint : 'rgba(240, 120, 103, 0.16)' },
                  ]}
                >
                  <Text
                    style={{
                      color: row.credits === 0 ? colors.mintDark : colors.coral,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    {row.credits === 0 ? 'FREE' : `${row.credits} ${row.credits === 1 ? 'Coin' : 'Coins'}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Transaction Ledger */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Coin Activity</Text>
            {creditTransactions.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>No Coin activity yet.</Text>
            ) : (
              creditTransactions.map((tx) => (
                <View key={tx.id} style={[styles.txRow, { borderTopColor: colors.borderSubtle }]}>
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
  scroll: { paddingHorizontal: 18, paddingBottom: 44, gap: 14 },
  balanceCard: { borderRadius: 24, padding: 20, gap: 8 },
  balanceLabel: { color: '#E8F7EE', fontSize: 13, fontWeight: '700' },
  tierPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  tierText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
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
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planCard: {
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  payBtn: {
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  payBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 15.5, fontWeight: '900' },
  ruleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 4 },
  ruleLabel: { fontSize: 13, fontWeight: '700' },
  costBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  txRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1 },
  txReason: { fontSize: 13, fontWeight: '700' },
});
