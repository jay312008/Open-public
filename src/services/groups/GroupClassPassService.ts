import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';

export const GROUP_PASS_CONFIG = {
  tierId: 'group_pass' as const,
  name: 'Group / Class Pass',
  badge: 'GROUP VIP',
  priceXaf: 8500,
  baseCoins: 1200,
  bonusCoins: 400,
  totalMonthlyCoins: 1600,
  maxSeats: 15,
  maxAiTeachers: 5,
  inviteExpiryDays: 7,
};

export interface GroupPassMember {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: 'owner' | 'member';
  status: 'active' | 'removed' | 'left';
  joinedAt: string;
}

export interface GroupPassInvitation {
  id: string;
  groupId: string;
  groupName: string;
  invitedEmail: string;
  inviteCode: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  expiresAt: string;
  createdAt: string;
}

export interface GroupWalletTransaction {
  id: string;
  groupId: string;
  userName: string;
  amount: number; // negative = spend, positive = allocation/renewal
  balanceAfter: number;
  txType: 'allocation' | 'bonus' | 'spend' | 'renewal';
  description: string;
  createdAt: string;
}

export interface GroupStudySession {
  id: string;
  groupId: string;
  title: string;
  subject: string;
  topic: string;
  scheduledAt: string; // ISO string or readable time
  createdByName: string;
  reminderSent?: boolean;
}

export interface LiveClassroomMessage {
  id: string;
  lessonId: string;
  senderName: string;
  role: 'teacher' | 'student' | 'quiz';
  content: string;
  createdAt: string;
}

export interface LiveRaisedHand {
  id: string;
  userName: string;
  question: string;
  status: 'waiting' | 'answered' | 'dismissed';
  createdAt: string;
}

export type GroupAIBillingMode = 'group_wallet' | 'owner_personal' | 'member_personal';
export type GroupQuestionLimitWindow = 'hour' | 'day' | 'forever';

export interface GroupPassSubscription {
  id: string;
  name: string;
  subject: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  subscriptionStatus: 'active' | 'cancelled_pending_expiry' | 'expired';
  cancelAtPeriodEnd: boolean;
  isTestMode: boolean;
  expiresAt: string;
  sharedCoinsBalance: number;
  monthlyBaseCoins: number;
  monthlyBonusCoins: number;
  monthlyTotalCoins: number;
  maxSeats: number;
  aiBillingMode: GroupAIBillingMode;
  memberQuestionLimit: number; // 0 = unlimited
  memberQuestionWindow: GroupQuestionLimitWindow;
  memberQuestionTimestamps: Record<string, number[]>;
  members: GroupPassMember[];
  invitations: GroupPassInvitation[];
  transactions: GroupWalletTransaction[];
  timetable: GroupStudySession[];
}

const STORAGE_KEY = 'learnymol_group_class_pass_v1';

export function isGuestAccount(email?: string | null): boolean {
  if (!email) return true;
  const clean = email.trim().toLowerCase();
  return !clean.includes('@') || clean.endsWith('@guest.local') || clean.startsWith('guest_');
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'GRP-';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function loadGroupPass(): Promise<GroupPassSubscription | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GroupPassSubscription;
    // Enforce expiration automatically
    if (parsed.subscriptionStatus !== 'expired' && new Date(parsed.expiresAt).getTime() < Date.now()) {
      parsed.subscriptionStatus = 'expired';
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveGroupPass(pass: GroupPassSubscription | null): Promise<void> {
  try {
    if (!pass) {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pass));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Activate a Group / Class Pass.
 * NOTE: In production this must be called only after verified RevenueCat/payment webhook confirmation.
 * When payment gateway is not configured, `isTestMode: true` explicitly labels it as Development/Test Mode.
 */
export async function activateGroupPass(params: {
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  groupName: string;
  subject: string;
  isTestMode: boolean;
}): Promise<{ ok: boolean; error?: string; pass?: GroupPassSubscription }> {
  if (isGuestAccount(params.ownerEmail)) {
    return {
      ok: false,
      error: 'Guest accounts must synchronize with a registered email address before owning a Group / Class Pass.',
    };
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const groupId = `gp-${Date.now()}`;

  const pass: GroupPassSubscription = {
    id: groupId,
    name: params.groupName.trim() || 'My Study Crew',
    subject: params.subject.trim() || 'General',
    ownerId: params.ownerId,
    ownerName: params.ownerName,
    ownerEmail: params.ownerEmail.trim().toLowerCase(),
    subscriptionStatus: 'active',
    cancelAtPeriodEnd: false,
    isTestMode: params.isTestMode,
    expiresAt: expires.toISOString(),
    sharedCoinsBalance: GROUP_PASS_CONFIG.totalMonthlyCoins,
    monthlyBaseCoins: GROUP_PASS_CONFIG.baseCoins,
    monthlyBonusCoins: GROUP_PASS_CONFIG.bonusCoins,
    monthlyTotalCoins: GROUP_PASS_CONFIG.totalMonthlyCoins,
    maxSeats: GROUP_PASS_CONFIG.maxSeats,
    aiBillingMode: 'group_wallet',
    memberQuestionLimit: 10,
    memberQuestionWindow: 'day',
    memberQuestionTimestamps: {},
    members: [
      {
        id: `mem-owner-${Date.now()}`,
        userId: params.ownerId,
        email: params.ownerEmail.trim().toLowerCase(),
        displayName: params.ownerName,
        role: 'owner',
        status: 'active',
        joinedAt: now.toISOString(),
      },
    ],
    invitations: [],
    transactions: [
      {
        id: `tx-base-${Date.now()}`,
        groupId,
        userName: 'System',
        amount: GROUP_PASS_CONFIG.baseCoins,
        balanceAfter: GROUP_PASS_CONFIG.baseCoins,
        txType: 'allocation',
        description: 'Monthly Group / Class Pass base allocation (1,200 coins)',
        createdAt: now.toISOString(),
      },
      {
        id: `tx-bonus-${Date.now() + 1}`,
        groupId,
        userName: 'System',
        amount: GROUP_PASS_CONFIG.bonusCoins,
        balanceAfter: GROUP_PASS_CONFIG.totalMonthlyCoins,
        txType: 'bonus',
        description: 'Group VIP monthly bonus (+400 coins)',
        createdAt: now.toISOString(),
      },
    ],
    timetable: [],
  };

  await saveGroupPass(pass);
  return { ok: true, pass };
}

export async function inviteMemberByEmail(
  pass: GroupPassSubscription,
  rawEmail: string
): Promise<{ ok: boolean; error?: string; pass?: GroupPassSubscription; invitation?: GroupPassInvitation }> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (email === pass.ownerEmail.toLowerCase()) {
    return { ok: false, error: 'You cannot invite the group owner.' };
  }
  const activeMembers = pass.members.filter((m) => m.status === 'active');
  if (activeMembers.length >= pass.maxSeats) {
    return { ok: false, error: `All ${pass.maxSeats} seats are occupied. Remove a member before inviting.` };
  }
  if (activeMembers.some((m) => m.email.toLowerCase() === email)) {
    return { ok: false, error: 'This email is already an active member of the group.' };
  }
  const pending = pass.invitations.filter(
    (inv) => inv.status === 'pending' && new Date(inv.expiresAt).getTime() > Date.now()
  );
  if (pending.some((inv) => inv.invitedEmail.toLowerCase() === email)) {
    return { ok: false, error: 'A pending invitation already exists for this email.' };
  }
  if (activeMembers.length + pending.length >= pass.maxSeats) {
    return { ok: false, error: `Pending invitations plus active members would exceed ${pass.maxSeats} seats.` };
  }

  const now = new Date();
  const expires = new Date(now.getTime() + GROUP_PASS_CONFIG.inviteExpiryDays * 24 * 60 * 60 * 1000);
  const invitation: GroupPassInvitation = {
    id: `inv-${Date.now()}`,
    groupId: pass.id,
    groupName: pass.name,
    invitedEmail: email,
    inviteCode: generateInviteCode(),
    status: 'pending',
    expiresAt: expires.toISOString(),
    createdAt: now.toISOString(),
  };

  const updated: GroupPassSubscription = {
    ...pass,
    invitations: [invitation, ...pass.invitations],
  };
  await saveGroupPass(updated);
  return { ok: true, pass: updated, invitation };
}

export async function acceptGroupInvitation(params: {
  pass: GroupPassSubscription;
  inviteCode: string;
  userId: string;
  userEmail: string;
  displayName: string;
}): Promise<{ ok: boolean; error?: string; pass?: GroupPassSubscription }> {
  if (isGuestAccount(params.userEmail)) {
    return {
      ok: false,
      error: 'Guest accounts must synchronize with a registered email address before joining a Group / Class Pass.',
    };
  }
  const code = params.inviteCode.trim().toUpperCase();
  const inv = params.pass.invitations.find((i) => i.inviteCode.toUpperCase() === code);
  if (!inv) return { ok: false, error: 'Invitation code not found.' };
  if (inv.status !== 'pending') return { ok: false, error: `This invitation is already ${inv.status}.` };
  if (new Date(inv.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: 'This invitation has expired.' };
  }
  if (inv.invitedEmail.toLowerCase() !== params.userEmail.trim().toLowerCase()) {
    return {
      ok: false,
      error: `This invitation is bound to ${inv.invitedEmail}. Please sign in with that email.`,
    };
  }
  const activeMembers = params.pass.members.filter((m) => m.status === 'active');
  if (activeMembers.length >= params.pass.maxSeats) {
    return { ok: false, error: 'This group has reached its 15-member limit.' };
  }

  const newMember: GroupPassMember = {
    id: `mem-${Date.now()}`,
    userId: params.userId,
    email: params.userEmail.trim().toLowerCase(),
    displayName: params.displayName,
    role: 'member',
    status: 'active',
    joinedAt: new Date().toISOString(),
  };

  const updated: GroupPassSubscription = {
    ...params.pass,
    members: [...params.pass.members, newMember],
    invitations: params.pass.invitations.map((i) =>
      i.id === inv.id ? { ...i, status: 'accepted' } : i
    ),
  };
  await saveGroupPass(updated);
  return { ok: true, pass: updated };
}

export async function spendGroupSharedCoins(params: {
  pass: GroupPassSubscription;
  userName: string;
  amount: number;
  description: string;
}): Promise<{ ok: boolean; error?: string; pass?: GroupPassSubscription }> {
  if (params.pass.subscriptionStatus === 'expired' || new Date(params.pass.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: 'Group / Class Pass has expired. Renew to use shared coins.' };
  }
  if (params.amount <= 0) return { ok: false, error: 'Invalid coin amount.' };
  if (params.pass.sharedCoinsBalance < params.amount) {
    return {
      ok: false,
      error: `Not enough shared group coins (${params.pass.sharedCoinsBalance} remaining).`,
    };
  }

  const nextBalance = Math.max(0, params.pass.sharedCoinsBalance - params.amount);
  const tx: GroupWalletTransaction = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    groupId: params.pass.id,
    userName: params.userName,
    amount: -params.amount,
    balanceAfter: nextBalance,
    txType: 'spend',
    description: params.description,
    createdAt: new Date().toISOString(),
  };

  const updated: GroupPassSubscription = {
    ...params.pass,
    sharedCoinsBalance: nextBalance,
    transactions: [tx, ...params.pass.transactions].slice(0, 100),
  };
  await saveGroupPass(updated);
  return { ok: true, pass: updated };
}

export async function addGroupStudySession(
  pass: GroupPassSubscription,
  session: Omit<GroupStudySession, 'id' | 'groupId'>
): Promise<GroupPassSubscription> {
  const created: GroupStudySession = {
    ...session,
    id: `gs-${Date.now()}`,
    groupId: pass.id,
  };
  const updated: GroupPassSubscription = {
    ...pass,
    timetable: [created, ...(pass.timetable || [])],
  };
  await saveGroupPass(updated);
  return updated;
}

/**
 * Subscribe to a Shared Live Classroom channel via Supabase Realtime.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToLiveClassroom(
  groupId: string,
  onBroadcast: (msg: LiveClassroomMessage) => void
): () => void {
  if (!supabase) return () => {};
  const channel = supabase.channel(`live-classroom:${groupId}`);
  (channel as any)
    .on('broadcast', { event: 'lesson_message' }, (payload: { payload?: LiveClassroomMessage }) => {
      if (payload?.payload) {
        onBroadcast(payload.payload as LiveClassroomMessage);
      }
    })
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

export async function broadcastLiveClassroomMessage(
  groupId: string,
  msg: LiveClassroomMessage
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.channel(`live-classroom:${groupId}`).send({
      type: 'broadcast',
      event: 'lesson_message',
      payload: msg,
    });
  } catch {
    // fallback silently to local state if offline
  }
}

export async function checkAndRecordMemberQuestionLimit(
  pass: GroupPassSubscription,
  userId: string
): Promise<{ allowed: boolean; used: number; limit: number; windowLabel: string; pass?: GroupPassSubscription }> {
  const limit = pass.memberQuestionLimit ?? 0;
  const win = pass.memberQuestionWindow ?? 'day';
  const windowLabel = win === 'hour' ? 'per hour' : win === 'day' ? 'per day' : 'total';
  if (limit <= 0) {
    return { allowed: true, used: 0, limit: 0, windowLabel, pass };
  }

  const now = Date.now();
  const cutoff =
    win === 'hour'
      ? now - 60 * 60 * 1000
      : win === 'day'
        ? now - 24 * 60 * 60 * 1000
        : 0;

  const existing = (pass.memberQuestionTimestamps?.[userId] || []).filter((ts) => ts >= cutoff);
  if (existing.length >= limit) {
    return { allowed: false, used: existing.length, limit, windowLabel };
  }

  const nextTimestamps = {
    ...(pass.memberQuestionTimestamps || {}),
    [userId]: [...existing, now],
  };
  const updated: GroupPassSubscription = {
    ...pass,
    memberQuestionTimestamps: nextTimestamps,
  };
  await saveGroupPass(updated);
  return { allowed: true, used: existing.length + 1, limit, windowLabel, pass: updated };
}

