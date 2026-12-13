import { Alert } from 'react-native';
import type { CreditTransactionItem } from '@/types/models';

/**
 * Enforces Learnly Coins balance before running a paid AI feature.
 * Returns true if deducted, or alerts the user with a shortcut to `/wallet` and returns false.
 */
export function requireCoins(
  consumeCredits: (amount: number, reason?: string, category?: CreditTransactionItem['category']) => boolean,
  cost: number,
  reason: string,
  category: CreditTransactionItem['category'],
  router: { push: (path: any) => void }
): boolean {
  if (cost <= 0) return true;
  const ok = consumeCredits(cost, reason, category);
  if (ok) return true;

  Alert.alert(
    'Not Enough Learnly Coins',
    `This feature needs ${cost} ${cost === 1 ? 'Coin' : 'Coins'}. Claim your free daily Coins or top up with MTN MoMo / Orange Money in the Coins Store.`,
    [
      { text: 'Not Now', style: 'cancel' },
      { text: 'Get Coins', onPress: () => router.push('/wallet') },
    ]
  );
  return false;
}
