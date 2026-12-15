import { Alert, Platform } from 'react-native';
import type { CreditTransactionItem } from '@/types/models';

/**
 * Dynamic message Coin cost so long pastes or Vision images can never cause API losses:
 *  - Image attached (Vision OCR): 3 Coins
 *  - Huge paste (> 3,500 chars / ~600+ words): 3 Coins
 *  - Long paste (1,201–3,500 chars / ~200–600 words): 2 Coins
 *  - Normal question (<= 1,200 chars): 1 Coin
 */
export function computeMessageCoinCost(text: string, hasImage = false): number {
  if (hasImage) return 3;
  const len = (text || '').trim().length;
  if (len > 3500) return 3;
  if (len > 1200) return 2;
  return 1;
}

/**
 * Enforces Learnly Coins balance before running a paid AI feature.
 * Returns true if deducted, or alerts the user (both Mobile & Web!) with a shortcut to `/wallet` and returns false.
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

  const msg = `This feature needs ${cost} ${cost === 1 ? 'Coin' : 'Coins'}. Claim your free daily Coins or top up in the Coins Store.`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`Not Enough Learnly Coins\n\n${msg}\n\nOpen Coins Store now?`)) {
      router.push('/wallet');
    }
    return false;
  }

  Alert.alert('Not Enough Learnly Coins', msg, [
    { text: 'Not Now', style: 'cancel' },
    { text: 'Get Coins', onPress: () => router.push('/wallet') },
  ]);
  return false;
}
