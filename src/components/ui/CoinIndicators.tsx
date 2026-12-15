import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

const COIN_ICON = require('../../../assets/images/learnly_coin.png');

export function CoinIcon({ size = 18 }: { size?: number }) {
  return (
    <Image
      source={COIN_ICON}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="LearnyMol Coin"
    />
  );
}

interface CoinBalancePillProps {
  balance: number;
  onPress: () => void;
}

export function CoinBalancePill({ balance, onPress }: CoinBalancePillProps) {
  const { colors, isDark } = useTheme();
  return (
    <AnimatedPressable
      onPress={onPress}
      style={[
        styles.balancePill,
        {
          backgroundColor: isDark ? 'rgba(39,56,47,0.92)' : 'rgba(255,255,255,0.90)',
          borderColor: isDark ? 'rgba(250,204,21,0.34)' : 'rgba(217,119,6,0.28)',
        },
      ]}
      accessibilityLabel={`Coin balance: ${balance} coins. Tap to open Wallet.`}
    >
      <CoinIcon size={18} />
      <Text style={[styles.balanceText, { color: colors.text }]}>{balance}</Text>
    </AnimatedPressable>
  );
}

interface CoinCostHintProps {
  cost: number | string;
  label?: string;
  align?: 'left' | 'center' | 'right';
}

/**
 * Subtle, low-contrast coin deduction indicator shown on AI features
 * so students always know the cost without visual clutter.
 */
export function CoinCostHint({ cost, label, align = 'center' }: CoinCostHintProps) {
  const { colors } = useTheme();
  const numericCost = typeof cost === 'number' ? cost : null;
  const suffix =
    label ||
    (numericCost === 1 ? 'coin per action' : 'coins per action');

  return (
    <View
      style={[
        styles.hintRow,
        align === 'left'
          ? { justifyContent: 'flex-start' }
          : align === 'right'
            ? { justifyContent: 'flex-end' }
            : { justifyContent: 'center' },
      ]}
    >
      <View style={styles.hintInner}>
        <CoinIcon size={12} />
        <Text style={[styles.hintText, { color: colors.textMuted }]}>
          {cost} {suffix}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  balancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  balanceText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  hintInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    opacity: 0.62,
  },
  hintText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
