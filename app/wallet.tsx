import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { WalletPlanAssets } from '@/constants/assets';
import {
  FEATURE_CREDIT_RULES,
  ONE_TIME_COIN_PACKS,
  PlanTierId,
  SUBSCRIPTION_TIERS,
} from '@/constants/pricing';
import {
  getNextMonthResetLabel,
  getPlanEntitlement,
} from '@/services/economy/EntitlementConfig';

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

type PaymentMethodId = 'momo' | 'orange' | 'card' | 'paypal';

const PAYMENT_METHODS: {
  id: PaymentMethodId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  caption: string;
}[] = [
  {
    id: 'momo',
    label: 'MTN MoMo',
    icon: 'phone-portrait-outline',
    tint: '#D97706',
    caption: 'Paying via MTN Mobile Money (Fapshi)',
  },
  {
    id: 'orange',
    label: 'Orange Money',
    icon: 'wallet-outline',
    tint: '#EA580C',
    caption: 'Paying via Orange Money (Fapshi)',
  },
  {
    id: 'card',
    label: 'Visa / Card',
    icon: 'card-outline',
    tint: '#2563EB',
    caption: 'Paying via Debit / Credit Card',
  },
  {
    id: 'paypal',
    label: 'PayPal',
    icon: 'logo-paypal',
    tint: '#0284C7',
    caption: 'Paying via PayPal Checkout',
  },
];

export default function CreditWalletScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const { profile, creditTransactions, claimDailyCoins, applyPurchase } = useApp();

  const [storeTab, setStoreTab] = useState<'plans' | 'packs'>('plans');
  const [activeSlide, setActiveSlide] = useState<number>(1); // Start focused on Scholar Plus or user's tier
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('momo');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const carouselRef = useRef<any>(null);

  const currentTier = profile.planTier ?? 'free';
  const currentTierLabel =
    SUBSCRIPTION_TIERS.find((t) => t.id === currentTier)?.name ?? 'Free Starter';

  const carouselWidth = Math.min(screenWidth, 560);
  const cardWidth = carouselWidth - 36;
  const snapStep = cardWidth + 12;

  const scrollToPlan = (index: number) => {
    const clamped = Math.max(0, Math.min(SUBSCRIPTION_TIERS.length - 1, index));
    setActiveSlide(clamped);
    carouselRef.current?.scrollTo({ x: clamped * snapStep, animated: true });
  };

  const handleCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / Math.max(1, snapStep));
    if (idx !== activeSlide && idx >= 0 && idx < SUBSCRIPTION_TIERS.length) {
      setActiveSlide(idx);
    }
  };

  const handleClaimDaily = () => {
    const res = claimDailyCoins();
    setStatusBanner(res.message);
  };

  const handleCheckout = async (
    itemId: string,
    label: string,
    coins: number,
    planTier?: PlanTierId
  ) => {
    if (busyItemId) return;
    setBusyItemId(itemId);
    setStatusBanner(null);
    try {
      const res = await fetch(`${PAYMENTS_API_BASE}?route=initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId,
          paymentMethod,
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
        Alert.alert(
          'Checkout Unavailable',
          data?.error || 'Could not start payment. Please try again.'
        );
        return;
      }

      if (data.mode === 'sandbox') {
        applyPurchase(coins, `${label} (Preview Mode)`, planTier, data.transId);
        setStatusBanner(
          `+${coins} Learnly Coins added (${label} — Sandbox Preview). Add Fapshi keys in Vercel to collect live MTN MoMo & Orange Money.`
        );
        return;
      }

      if (data.link && data.transId) {
        setPendingCheckout({ transId: data.transId, label, coins, planTier: planTier ?? null });
        await Linking.openURL(data.link);
      }
    } catch {
      Alert.alert(
        'Network Error',
        'Could not reach the payment server. Check your internet connection.'
      );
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
        setStatusBanner(
          `Payment confirmed! +${pendingCheckout.coins} Learnly Coins added to your wallet.`
        );
        setPendingCheckout(null);
      } else {
        setStatusBanner(
          `Payment status: ${data?.status || 'PENDING'}. Complete the Mobile Money prompt on your phone, then tap Verify again.`
        );
      }
    } catch {
      setStatusBanner('Could not check payment status right now. Please try again in a moment.');
    } finally {
      setBusyItemId(null);
    }
  };

  const activeTierObj = SUBSCRIPTION_TIERS[activeSlide] ?? SUBSCRIPTION_TIERS[0];
  const activePaymentObj =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) ?? PAYMENT_METHODS[0];

  const getPlanArtwork = (tierId: PlanTierId) => {
    if (tierId === 'pro' || tierId === 'group_pass') return WalletPlanAssets.pro;
    if (tierId === 'scholar') return WalletPlanAssets.plus;
    return WalletPlanAssets.free;
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Learnly Coins & Plans" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 1. Emerald Hero Balance Card */}
          <LinearGradient
            colors={isDark ? ['#1A5C3A', '#13472C', '#1D5233'] : ['#168B56', '#10784A', '#1E8D52']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceCard}
          >
            <View style={styles.balanceTopRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="sparkles" size={16} color="#FDE68A" />
                <Text style={styles.balanceLabel}>Learnly Coins Balance</Text>
              </View>
              <View style={styles.tierPill}>
                <Text style={styles.tierText}>{currentTierLabel.toUpperCase()}</Text>
              </View>
            </View>

            <View style={styles.balanceAmountRow}>
              <Text style={styles.balanceNum}>{profile.credits}</Text>
              <Text style={styles.balanceUnit}>Coins</Text>
              <View style={styles.coinIconCircle}>
                <Ionicons name="disc" size={22} color="#F59E0B" />
              </View>
            </View>

            <Text style={styles.balanceNote}>
              Pay with MTN MoMo or Orange Money. Core notes, flashcards, timetable, novels & peer
              groups stay free forever.
            </Text>

            <AnimatedPressable onPress={handleClaimDaily} style={styles.claimBtn}>
              <Ionicons name="gift-outline" size={18} color="#127247" />
              <Text style={styles.claimBtnText}>Claim +5 Free Daily Coins</Text>
            </AnimatedPressable>
          </LinearGradient>

          {/* 1b. Active Plan Entitlements & Monthly Image Allowance Summary */}
          {(() => {
            const ent = getPlanEntitlement(currentTier);
            return (
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: 18,
                  padding: 14,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Ionicons name="image-outline" size={16} color={colors.coral} />
                    <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '900' }}>
                      AI Educational Images ({ent.displayName})
                    </Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    Resets {getNextMonthResetLabel()}
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  {ent.imageGenerationEnabled
                    ? `Included allowance: ${ent.monthlyImageAllowance} illustrations / month (max ${ent.dailyImageRateLimit}/day), tracked separately from general Learnly Coins.`
                    : 'Not included on Free Starter (general coins cannot unlock image generation in production). Upgrade to Scholar Plus, Exam Pro, or Group Pass to unlock monthly educational illustrations.'}
                </Text>
              </View>
            );
          })()}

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
                styles.pendingCard,
                { backgroundColor: colors.surface, borderColor: colors.coral },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="time-outline" size={18} color={colors.coral} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Confirm Mobile Money Payment
                </Text>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                Finished approving {pendingCheckout.label} on your phone? Tap below to credit +
                {pendingCheckout.coins} Coins.
              </Text>
              <AnimatedPressable
                onPress={handleVerifyPending}
                disabled={busyItemId === 'verify'}
                style={[styles.primaryCta, { backgroundColor: colors.coral }]}
              >
                {busyItemId === 'verify' ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.primaryCtaText}>Verify Payment & Credit Coins</Text>
              </AnimatedPressable>
            </View>
          )}

          {/* 2. Segmented Store Switcher */}
          <View
            style={[
              styles.segmentWrap,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AnimatedPressable
              onPress={() => setStoreTab('plans')}
              style={[
                styles.segmentBtn,
                storeTab === 'plans' && { backgroundColor: '#128551' },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: storeTab === 'plans' ? '#FFFFFF' : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                Monthly Plans (Best Value)
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setStoreTab('packs')}
              style={[
                styles.segmentBtn,
                storeTab === 'packs' && { backgroundColor: '#128551' },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: storeTab === 'packs' ? '#FFFFFF' : colors.textSecondary },
                ]}
                numberOfLines={1}
              >
                One-Time Coin Packs
              </Text>
            </AnimatedPressable>
          </View>

          {storeTab === 'plans' ? (
            <View style={{ gap: 10 }}>
              {/* 3. Interactive Pagination Dots + Caption */}
              <View style={styles.dotsWrap}>
                <View style={styles.dotsRow}>
                  {SUBSCRIPTION_TIERS.map((tier, idx) => {
                    const isActive = idx === activeSlide;
                    return (
                      <Pressable
                        key={tier.id}
                        onPress={() => scrollToPlan(idx)}
                        hitSlop={8}
                        style={[
                          styles.dot,
                          {
                            width: isActive ? 22 : 8,
                            backgroundColor: isActive
                              ? tier.id === 'pro'
                                ? '#C58B16'
                                : '#128551'
                              : colors.border,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
                <Text style={[styles.dotsCaption, { color: colors.textSecondary }]}>
                  {activeTierObj.name} · {activeSlide + 1} of {SUBSCRIPTION_TIERS.length}
                  {activeSlide === 0
                    ? ' (Swipe for Scholar Plus)'
                    : activeTierObj.badge
                      ? ` (${activeTierObj.badge})`
                      : ''}
                </Text>
              </View>

              {/* 4. Swipeable Plan Carousel */}
              <ScrollView
                ref={carouselRef}
                horizontal
                pagingEnabled={false}
                snapToInterval={snapStep}
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleCarouselScroll}
                contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}
                style={{ marginHorizontal: -18 }}
              >
                {SUBSCRIPTION_TIERS.map((tier) => {
                  const isCurrent = currentTier === tier.id;
                  const isPro = tier.id === 'pro';
                  const isPlus = tier.id === 'scholar';
                  const isFree = tier.id === 'free';
                  const cardBorder = isPro
                    ? isDark
                      ? '#B7791F'
                      : '#E5C675'
                    : isPlus
                      ? '#128551'
                      : colors.border;

                  const breakdownText =
                    tier.bonusCredits > 0
                      ? `${tier.baseCredits} Base + ${tier.bonusCredits} Bonus = ${tier.monthlyCredits.toLocaleString()} Coins${isPro ? ' (MAX VALUE)' : ''}`
                      : `${tier.monthlyCredits.toLocaleString()} Coins / month`;

                  return (
                    <View
                      key={tier.id}
                      style={[
                        styles.carouselCard,
                        {
                          width: cardWidth,
                          backgroundColor: colors.surface,
                          borderColor: cardBorder,
                          borderWidth: isPlus || isPro ? 1.8 : 1.2,
                        },
                      ]}
                    >
                      {/* Card Header: Name + Badge + Price */}
                      <View style={styles.planCardHeader}>
                        <View style={{ flex: 1, gap: 3 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={[styles.planName, { color: colors.text }]}>
                              {tier.name}
                            </Text>
                            {tier.badge && (
                              <View
                                style={[
                                  styles.planBadge,
                                  {
                                    backgroundColor: isPro
                                      ? '#B7791F'
                                      : isPlus
                                        ? colors.coral
                                        : colors.mintDark,
                                  },
                                ]}
                              >
                                <Ionicons
                                  name={isPro ? 'trophy' : 'flame'}
                                  size={10}
                                  color="#FFFFFF"
                                />
                                <Text style={styles.planBadgeText}>{tier.badge}</Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.planTagline, { color: colors.textSecondary }]}>
                            {tier.tagline}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text
                            style={[
                              styles.planPrice,
                              {
                                color: isFree
                                  ? colors.coral
                                  : isPro
                                    ? isDark
                                      ? '#FBBF24'
                                      : '#B7791F'
                                    : '#128551',
                              },
                            ]}
                          >
                            {tier.priceXaf}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                            ({tier.priceUsd})
                          </Text>
                        </View>
                      </View>

                      {/* 3D Plan Artwork */}
                      <View style={styles.artworkWrap}>
                        <Image
                          source={getPlanArtwork(tier.id)}
                          style={styles.artworkImg}
                          resizeMode="contain"
                        />
                      </View>

                      {/* Current Plan Pill */}
                      {isCurrent ? (
                        <View
                          style={[
                            styles.currentPill,
                            { backgroundColor: colors.surfaceMint },
                          ]}
                        >
                          <Ionicons name="checkmark" size={14} color={colors.mintDark} />
                          <Text style={[styles.currentPillText, { color: colors.mintDark }]}>
                            YOUR CURRENT PLAN
                          </Text>
                        </View>
                      ) : null}

                      {/* Highlighted Coins Value Strip */}
                      {!isFree && (
                        <View
                          style={[
                            styles.coinBanner,
                            {
                              backgroundColor: isPro
                                ? isDark
                                  ? 'rgba(217, 119, 6, 0.18)'
                                  : '#FEF3C7'
                                : colors.surfaceMint,
                              borderColor: isPro
                                ? isDark
                                  ? '#B7791F'
                                  : '#F5D061'
                                : colors.mintDark,
                            },
                          ]}
                        >
                          <Ionicons
                            name="sparkles"
                            size={14}
                            color={isPro ? (isDark ? '#FBBF24' : '#B7791F') : colors.mintDark}
                          />
                          <Text
                            style={{
                              color: isPro ? (isDark ? '#FDE68A' : '#92400E') : colors.mintDark,
                              fontSize: 12,
                              fontWeight: '800',
                              flexShrink: 1,
                            }}
                          >
                            {breakdownText}
                          </Text>
                        </View>
                      )}

                      {/* Feature Checkmark List */}
                      <View style={styles.featuresList}>
                        {tier.perks.map((feat: string) => (
                          <View key={feat} style={styles.featureRow}>
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color={isPro ? '#C58B16' : '#128551'}
                            />
                            <Text style={[styles.featureText, { color: colors.text }]}>
                              {feat}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {/* Embedded Secure Payment Gateway + CTA */}
                      {isFree ? (
                        <View style={{ gap: 8, marginTop: 4 }}>
                          <AnimatedPressable
                            onPress={() => scrollToPlan(1)}
                            style={[styles.primaryCta, { backgroundColor: '#128551' }]}
                          >
                            <Text style={styles.primaryCtaText}>Swipe to See Premium Plans</Text>
                            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                          </AnimatedPressable>
                          <Text style={[styles.securityFoot, { color: colors.textMuted }]}>
                            No credit card required · Free forever
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.gatewayBox,
                            {
                              backgroundColor: isDark ? colors.surfaceMuted : '#F8FAFC',
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.gatewayHeader}>
                            <Ionicons name="lock-closed" size={13} color={colors.textSecondary} />
                            <Text style={[styles.gatewayTitle, { color: colors.text }]}>
                              Secure Payment Gateway
                            </Text>
                          </View>

                          <View style={styles.methodsGrid}>
                            {PAYMENT_METHODS.map((pm) => {
                              const selected = paymentMethod === pm.id;
                              return (
                                <AnimatedPressable
                                  key={pm.id}
                                  onPress={() => setPaymentMethod(pm.id)}
                                  style={[
                                    styles.methodPill,
                                    {
                                      backgroundColor: selected
                                        ? isDark
                                          ? 'rgba(18, 133, 81, 0.22)'
                                          : '#EBF8F1'
                                        : colors.surface,
                                      borderColor: selected ? '#128551' : colors.border,
                                      borderWidth: selected ? 1.6 : 1,
                                    },
                                  ]}
                                >
                                  <Ionicons name={pm.icon} size={13} color={pm.tint} />
                                  <Text
                                    style={{
                                      color: colors.text,
                                      fontSize: 11,
                                      fontWeight: selected ? '800' : '600',
                                    }}
                                    numberOfLines={1}
                                  >
                                    {pm.label}
                                  </Text>
                                </AnimatedPressable>
                              );
                            })}
                          </View>

                          <Text style={[styles.payingCaption, { color: colors.textSecondary }]}>
                            {activePaymentObj.caption}
                          </Text>

                          <AnimatedPressable
                            onPress={() =>
                              handleCheckout(
                                `plan_${tier.id}`,
                                `${tier.name} Monthly`,
                                tier.monthlyCredits,
                                tier.id
                              )
                            }
                            disabled={Boolean(busyItemId)}
                            style={[
                              styles.subscribeBtn,
                              {
                                backgroundColor: isPro ? '#127A4B' : '#128551',
                                borderColor: isPro ? '#D99B26' : '#128551',
                                borderWidth: isPro ? 1.5 : 0,
                              },
                            ]}
                          >
                            {busyItemId === `plan_${tier.id}` ? (
                              <ActivityIndicator color="#FFFFFF" size="small" />
                            ) : (
                              <>
                                <Text style={styles.subscribeBtnMain}>
                                  {isCurrent
                                    ? `Renew ${tier.name} · ${tier.priceXaf}`
                                    : `Subscribe & Pay ${tier.priceXaf}`}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                  <Ionicons name="lock-closed" size={11} color="#FDE68A" />
                                  <Text style={styles.subscribeBtnSub}>
                                    Pay & Get +{tier.monthlyCredits.toLocaleString()} Coins
                                  </Text>
                                </View>
                              </>
                            )}
                          </AnimatedPressable>

                          <Text style={[styles.securityFoot, { color: colors.textMuted }]}>
                            Secure payment · Cancel anytime via App Settings
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            /* One-Time Coin Refill Packs */
            <View style={{ gap: 10 }}>
              <View
                style={[
                  styles.infoNote,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Ionicons name="bulb-outline" size={16} color={colors.coral} />
                <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
                  Need extra coins before exams? One-time refills never expire — or switch to Monthly
                  Plans for up to 3x more coins per FCFA.
                </Text>
              </View>

              {ONE_TIME_COIN_PACKS.map((pack) => (
                <View
                  key={pack.id}
                  style={[
                    styles.packCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
                      {pack.name}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
                      {pack.coins} Learnly Coins · {pack.priceXaf} ({pack.priceUsd})
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                      {pack.description}
                    </Text>
                  </View>
                  <AnimatedPressable
                    onPress={() => handleCheckout(pack.id, pack.name, pack.coins)}
                    disabled={Boolean(busyItemId)}
                    style={[styles.packBuyBtn, { backgroundColor: '#128551' }]}
                  >
                    {busyItemId === pack.id ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                        Buy
                      </Text>
                    )}
                  </AnimatedPressable>
                </View>
              ))}
            </View>
          )}

          {/* 5. Coin Usage Guide */}
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.mintDark} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Transparent Coin Costs
              </Text>
            </View>
            {FEATURE_CREDIT_RULES.map((rule) => (
              <View
                key={rule.id}
                style={[styles.ruleRow, { borderBottomColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                    {rule.label}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                    {rule.avgTokens}
                  </Text>
                </View>
                <View
                  style={[
                    styles.costChip,
                    {
                      backgroundColor:
                        rule.credits === 0 ? colors.surfaceMint : colors.surfaceCoralSoft,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: rule.credits === 0 ? colors.mintDark : colors.coral,
                      fontSize: 11.5,
                      fontWeight: '800',
                    }}
                  >
                    {rule.credits === 0
                      ? 'FREE'
                      : `${rule.credits} Coin${rule.credits > 1 ? 's' : ''}`}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* 6. Recent Wallet History */}
          {creditTransactions.length > 0 && (
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
              {creditTransactions.slice(0, 8).map((tx) => (
                <View
                  key={tx.id}
                  style={[styles.ruleRow, { borderBottomColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}>
                      {tx.reason}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: tx.delta >= 0 ? colors.mintDark : colors.coral,
                      fontSize: 13,
                      fontWeight: '800',
                    }}
                  >
                    {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 48,
    gap: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  balanceCard: {
    borderRadius: 24,
    padding: 18,
    gap: 10,
    shadowColor: '#0A4D2E',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  balanceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: { color: '#E8F7EE', fontSize: 13.5, fontWeight: '700' },
  tierPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tierText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 },
  balanceAmountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  balanceNum: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', letterSpacing: -1 },
  balanceUnit: { color: '#E8F7EE', fontSize: 16, fontWeight: '800', marginTop: 8 },
  coinIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(254, 243, 199, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  balanceNote: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, lineHeight: 18 },
  claimBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  claimBtnText: { color: '#127247', fontSize: 14, fontWeight: '800' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  pendingCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 12.5, fontWeight: '800' },
  dotsWrap: { alignItems: 'center', gap: 5 },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  dotsCaption: { fontSize: 12, fontWeight: '700' },
  carouselCard: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  planCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  planName: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  planBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.4 },
  planTagline: { fontSize: 12.5, lineHeight: 17 },
  planPrice: { fontSize: 16, fontWeight: '900' },
  artworkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 116,
    marginVertical: 2,
  },
  artworkImg: { width: 116, height: 116 },
  currentPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  currentPillText: { fontSize: 10.5, fontWeight: '900', letterSpacing: 0.4 },
  coinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  featuresList: { gap: 8 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  gatewayBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 9,
    marginTop: 2,
  },
  gatewayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  gatewayTitle: { fontSize: 12, fontWeight: '800' },
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  methodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  payingCaption: { fontSize: 11.5, fontWeight: '600', textAlign: 'center' },
  subscribeBtn: {
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  subscribeBtnMain: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  subscribeBtnSub: { color: '#FDE68A', fontSize: 11.5, fontWeight: '800' },
  primaryCta: {
    borderRadius: 13,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  securityFoot: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  packCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  smallBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  packBuyBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  costChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});
