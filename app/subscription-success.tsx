import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AnimatedCounterText, SoftSpringCard } from '@/components/motion/MotionPrimitives';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { scheduleSubscriptionExpiryReminders } from '@/services/notifications/NotificationService';

const SPRINKLE_DOTS = [
  { left: '12%', top: '14%', color: '#FF7557', size: 10 },
  { left: '84%', top: '18%', color: '#58D166', size: 12 },
  { left: '24%', top: '28%', color: '#FACC15', size: 9 },
  { left: '76%', top: '30%', color: '#A78BFA', size: 11 },
  { left: '18%', top: '52%', color: '#60A5FA', size: 8 },
  { left: '88%', top: '48%', color: '#FF7557', size: 10 },
];

export default function SubscriptionSuccessScreen() {
  const router = useRouter();
  const { colors, reducedMotion } = useTheme();
  const { profile, pushNotification } = useApp();
  const params = useLocalSearchParams<{
    planName?: string;
    coins?: string;
    planTier?: string;
    expiresAt?: string;
  }>();

  const planName = params.planName || 'Scholar Plus';
  const coinsAdded = Math.max(0, parseInt(params.coins || '300', 10) || 300);
  const expiresAtIso =
    params.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const expiryDateLabel = new Date(expiresAtIso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Gentle celebratory bounce for Molly
  const bounceY = useSharedValue(0);
  const badgeScale = useSharedValue(reducedMotion ? 1 : 0.7);

  useEffect(() => {
    // Schedule 2-week, 1-week, and 1-day MoMo renewal reminders (phone + in-app)
    void scheduleSubscriptionExpiryReminders({
      planName,
      expiresAtIso,
    });
    pushNotification({
      title: `Welcome to ${planName}!`,
      body: `Active until ${expiryDateLabel}. We will remind you 2 weeks and 1 week before expiry so you can renew easily via MTN MoMo.`,
      category: 'achievement',
      route: '/wallet',
    });

    if (reducedMotion) return;
    badgeScale.value = withSpring(1, { damping: 12, stiffness: 180 });
    bounceY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 480, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 480, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
  }, [planName, expiresAtIso, expiryDateLabel, reducedMotion]);

  const avatarStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounceY.value }, { scale: badgeScale.value }],
  }));

  const handleContinue = () => {
    if (params.planTier === 'group_pass') {
      router.replace('/groups/manage' as never);
    } else {
      router.replace('/(tabs)' as never);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Subtle celebratory sprinkles */}
        {SPRINKLE_DOTS.map((d, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: d.left as any,
              top: d.top as any,
              width: d.size,
              height: d.size,
              borderRadius: d.size / 2,
              backgroundColor: d.color,
              opacity: 0.55,
            }}
          />
        ))}

        <View style={styles.center}>
          <Animated.View style={[styles.avatarWrap, { backgroundColor: colors.surfaceMint }, avatarStyle]}>
            <CompanionAvatar companionId={profile.companionId} mood="celebrate" size={110} />
          </Animated.View>

          <View style={[styles.vipPill, { backgroundColor: colors.surfaceCoralSoft }]}>
            <Ionicons name="sparkles" size={14} color={colors.coral} />
            <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '900' }}>
              SUBSCRIPTION ACTIVATED
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>
            Welcome to {planName}, {profile.displayName}!
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Thank you for upgrading. Your VIP learning perks and Coins are ready right now.
          </Text>

          <SoftSpringCard
            delay={120}
            style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700' }}>
                Coins Credited
              </Text>
              <AnimatedCounterText
                value={coinsAdded}
                prefix="+"
                suffix=" Coins"
                style={{ color: colors.coral, fontSize: 17, fontWeight: '900' }}
              />
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700' }}>
                Active Until
              </Text>
              <Text style={{ color: colors.mintDark, fontSize: 14, fontWeight: '900' }}>
                {expiryDateLabel}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <Ionicons name="notifications-outline" size={16} color={colors.mintDark} style={{ marginTop: 2 }} />
              <Text style={{ color: colors.textSecondary, fontSize: 12, flex: 1, lineHeight: 17 }}>
                MTN MoMo Reminder: No silent auto-debit. We will notify you 2 weeks and 1 week before {expiryDateLabel} so you can renew when ready.
              </Text>
            </View>
          </SoftSpringCard>

          <AnimatedPressable
            onPress={handleContinue}
            style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900' }}>
              {params.planTier === 'group_pass' ? 'Open Group Management' : 'Start Learning Now'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 12,
  },
  avatarWrap: {
    width: 136,
    height: 136,
    borderRadius: 68,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  vipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  title: { fontSize: 22, fontWeight: '900', textAlign: 'center', lineHeight: 28 },
  subtitle: { fontSize: 13.5, textAlign: 'center', lineHeight: 20, maxWidth: 320 },
  summaryCard: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginTop: 4,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 1, width: '100%' },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
});
