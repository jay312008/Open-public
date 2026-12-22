import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface ReferralAccountRow {
  referral_code: string;
  is_authorized: boolean;
  reward_credits_per_referral: number;
  commission_rate_pct: number;
}

interface ReferralEventRow {
  id: string;
  verified: boolean;
  subscribed_plan: string | null;
  commission_amount: number;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  created_at: string;
}

export default function ReferralPortalScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile } = useApp();
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<ReferralAccountRow | null>(null);
  const [events, setEvents] = useState<ReferralEventRow[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isSupabaseConfigured || !supabase) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { data: authData } = await supabase.auth.getUser();
        const uid = authData?.user?.id;
        if (!uid) {
          if (active) setLoading(false);
          return;
        }
        const [{ data: acc }, { data: evs }] = await Promise.all([
          supabase
            .from('referral_accounts')
            .select('referral_code, is_authorized, reward_credits_per_referral, commission_rate_pct')
            .eq('user_id', uid)
            .maybeSingle(),
          supabase
            .from('referral_events')
            .select('id, verified, subscribed_plan, commission_amount, status, created_at')
            .eq('referrer_user_id', uid)
            .order('created_at', { ascending: false }),
        ]);
        if (active) {
          setAccount((acc as ReferralAccountRow) ?? null);
          setEvents((evs as ReferralEventRow[]) ?? []);
        }
      } catch {
        // non-fatal
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const referralLink = account
    ? `https://learny-nu.vercel.app/?ref=${encodeURIComponent(account.referral_code)}`
    : '';

  const pendingTotal = events
    .filter((e) => e.status === 'pending')
    .reduce((sum, e) => sum + Number(e.commission_amount || 0), 0);
  const availableTotal = events
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + Number(e.commission_amount || 0), 0);
  const paidTotal = events
    .filter((e) => e.status === 'paid')
    .reduce((sum, e) => sum + Number(e.commission_amount || 0), 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Beta &amp; Referral Portal</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Authorized student ambassador dashboard
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {loading ? (
          <ActivityIndicator color={colors.coral} style={{ marginTop: 32 }} />
        ) : !account || !account.is_authorized ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="lock-closed-outline" size={30} color={colors.coral} />
            <Text style={[styles.cardTitle, { color: colors.text }]}>Invite-Only Portal</Text>
            <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
              Access to the Selected-Student Beta &amp; Referral Portal is restricted to authorized accounts ({profile.displayName}). Contact an administrator to enable your referral account.
            </Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.label, { color: colors.textMuted }]}>Your Personal Referral Link</Text>
              <Text style={[styles.linkText, { color: colors.coral }]} selectable>
                {referralLink}
              </Text>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                Reward rule: {account.reward_credits_per_referral} Coins per verified referral · Commission rate: {account.commission_rate_pct}%
              </Text>
              <TouchableOpacity
                onPress={() =>
                  Share.share({
                    message: `Join me on LearnyMol (GCE AI Tutor & Labs): ${referralLink}`,
                  })
                }
                style={[styles.shareBtn, { backgroundColor: colors.coral }]}
              >
                <Ionicons name="share-outline" size={16} color="#FFFFFF" />
                <Text style={styles.shareText}>Share Referral Link</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.statsRow}>
              {[
                { label: 'Referrals', val: String(events.length) },
                { label: 'Pending', val: `${pendingTotal.toFixed(0)}` },
                { label: 'Available', val: `${availableTotal.toFixed(0)}` },
                { label: 'Paid', val: `${paidTotal.toFixed(0)}` },
              ].map((s) => (
                <View
                  key={s.label}
                  style={[styles.statBox, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <Text style={[styles.statVal, { color: colors.text }]}>{s.val}</Text>
                  <Text style={[styles.statLbl, { color: colors.textMuted }]}>{s.label}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>Referral Activity (Privacy-Protected)</Text>
            {events.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No verified referrals recorded yet.
              </Text>
            ) : (
              events.map((ev, idx) => (
                <View
                  key={ev.id}
                  style={[styles.eventRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                      Referred Student #{idx + 1} · {ev.verified ? 'Verified' : 'Unverified'}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                      Plan: {ev.subscribed_plan ?? 'Free'} · Status: {ev.status}
                    </Text>
                  </View>
                  <Text style={{ color: colors.coral, fontWeight: '800' }}>
                    {Number(ev.commission_amount || 0).toFixed(0)}
                  </Text>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 12 },
  scroll: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardSub: { fontSize: 12.5, lineHeight: 18 },
  label: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  linkText: { fontSize: 13, fontWeight: '700' },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingVertical: 11 },
  shareText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 10, alignItems: 'center' },
  statVal: { fontSize: 16, fontWeight: '800' },
  statLbl: { fontSize: 11, marginTop: 2 },
  eventRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12 },
});
