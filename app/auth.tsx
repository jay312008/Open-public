import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  AuthUserSummary,
  fetchProfileFromCloud,
  getCurrentAuthUser,
  sendPasswordResetEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
  syncProfileToCloud,
} from '@/services/auth/authService';

export default function AuthScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { profile, updateProfile, updateTeacherConfig } = useApp();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState(
    profile.displayName === 'Alex Johnson' ? '' : profile.displayName
  );
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'ok' | 'err' | 'info' } | null>(null);

  const hydrateAfterSignIn = async (user: AuthUserSummary | null) => {
    setAuthUser(user);
    if (!user) return;
    const cloud = await fetchProfileFromCloud();
    if (cloud) {
      updateProfile({
        ...cloud,
        isSignedOut: false,
        onboardingComplete: true,
        email: user.email || cloud.email || profile.email,
        displayName: cloud.displayName || user.displayName || profile.displayName,
      });
      if (cloud.teacherPreferences?.activeTeacherId) {
        updateTeacherConfig({
          personalityId: cloud.teacherPreferences.activeTeacherId as never,
          acknowledgedWarnings: cloud.teacherPreferences.acknowledgedWarnings ?? [],
        });
      }
    } else {
      const nextName = user.displayName || displayName.trim() || profile.displayName;
      updateProfile({
        email: user.email,
        displayName: nextName,
        isSignedOut: false,
        onboardingComplete: true,
      });
      await syncProfileToCloud({ ...profile, email: user.email, displayName: nextName, onboardingComplete: true, isSignedOut: false });
    }
    if (Platform.OS === 'android') {
      try {
        const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
        scheduleAndroidWidgetRefresh();
      } catch {}
    }
  };

  useEffect(() => {
    const handleWebCallback = async () => {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && supabase) {
        try {
          const url = new URL(window.location.href);
          const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
          const errDesc =
            url.searchParams.get('error_description') ||
            hashParams.get('error_description') ||
            url.searchParams.get('error') ||
            hashParams.get('error');
          if (errDesc) {
            setStatusMsg({ text: decodeURIComponent(errDesc.replace(/\+/g, ' ')), type: 'err' });
            window.history.replaceState({}, document.title, url.pathname);
            return;
          }
          const code = url.searchParams.get('code');
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) setStatusMsg({ text: error.message, type: 'err' });
            window.history.replaceState({}, document.title, url.pathname);
          } else if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) setStatusMsg({ text: error.message, type: 'err' });
            window.history.replaceState({}, document.title, url.pathname);
          }
        } catch {
          // non-fatal
        }
      }
      const u = await getCurrentAuthUser();
      if (u) await hydrateAfterSignIn(u);
    };

    handleWebCallback();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, sess) => {
      if (sess?.user) {
        const u = await getCurrentAuthUser();
        await hydrateAfterSignIn(u);
      } else {
        setAuthUser(null);
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogle = async () => {
    setGoogleLoading(true);
    setStatusMsg(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setStatusMsg({ text: res.error || 'Could not sign in with Google.', type: 'err' });
      } else if (res.user) {
        await hydrateAfterSignIn(res.user);
        setStatusMsg({ text: `Signed in with Google as ${res.user.email}!`, type: 'ok' });
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setStatusMsg({ text: 'Please enter a valid email address.', type: 'err' });
      return;
    }
    if (password.length < 6) {
      setStatusMsg({ text: 'Password must be at least 6 characters.', type: 'err' });
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail(cleanEmail, password, displayName || profile.displayName);
        if (!res.ok) {
          setStatusMsg({ text: res.error || 'Could not create account.', type: 'err' });
        } else if (res.needsConfirmation) {
          setStatusMsg({
            text: 'Account created! Check your email inbox to confirm, then sign in.',
            type: 'info',
          });
        } else {
          await hydrateAfterSignIn(res.user ?? null);
          setStatusMsg({ text: 'Account created and synced to cloud!', type: 'ok' });
        }
      } else {
        const res = await signInWithEmail(cleanEmail, password);
        if (!res.ok) {
          setStatusMsg({ text: res.error || 'Invalid email or password.', type: 'err' });
        } else {
          await hydrateAfterSignIn(res.user ?? null);
          setStatusMsg({ text: 'Signed in! Your LearnyMol progress is synced.', type: 'ok' });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setStatusMsg({ text: 'Enter your email address above first, then tap Forgot Password.', type: 'info' });
      return;
    }
    setLoading(true);
    try {
      const res = await sendPasswordResetEmail(cleanEmail);
      setStatusMsg(
        res.ok
          ? { text: `Password reset link sent to ${cleanEmail}. Check your inbox!`, type: 'ok' }
          : { text: res.error || 'Could not send reset email.', type: 'err' }
      );
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    const ok = await syncProfileToCloud(profile);
    setSyncing(false);
    setStatusMsg(
      ok
        ? { text: 'All subjects, XP, streaks & AI teacher preferences synced to cloud!', type: 'ok' }
        : { text: 'Saved locally! Run the user_profiles SQL migration in Supabase to enable cloud sync.', type: 'info' }
    );
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setAuthUser(null);
    updateProfile({ isSignedOut: true });
    setStatusMsg({ text: 'Signed out. You can continue as a Guest anytime.', type: 'info' });
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <BrandHeader showBack title="Account & Cloud Sync" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Hero */}
          <View style={styles.hero}>
            <CompanionAvatar companionId={profile.companionId} mood={authUser ? 'celebrate' : 'happy'} size={78} />
            <Text style={[styles.title, { color: colors.text }]}>
              {authUser ? 'Cloud Account Connected' : 'Sign In to LearnyMol'}
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              {authUser
                ? 'Your subjects, XP, streaks, and 29 AI Teacher preferences stay backed up across devices.'
                : 'Sign in with Google or Email to back up your progress across phones, or continue as a Guest anytime.'}
            </Text>
          </View>

          {!isSupabaseConfigured && (
            <View style={[styles.noticeBox, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
              <Ionicons name="information-circle" size={18} color="#B45309" />
              <Text style={{ flex: 1, fontSize: 12, color: '#78350F', lineHeight: 17 }}>
                Add <Text style={{ fontWeight: '900' }}>EXPO_PUBLIC_SUPABASE_URL</Text> and{' '}
                <Text style={{ fontWeight: '900' }}>EXPO_PUBLIC_SUPABASE_ANON_KEY</Text> in Vercel &amp; GitHub Secrets to activate live Google/Email cloud login. Guest mode works 100% offline/locally right now!
              </Text>
            </View>
          )}

          {statusMsg && (
            <View
              style={[
                styles.noticeBox,
                {
                  backgroundColor:
                    statusMsg.type === 'ok'
                      ? colors.surfaceMint
                      : statusMsg.type === 'err'
                        ? '#FEF2F2'
                        : colors.surfacePurpleSoft,
                  borderColor:
                    statusMsg.type === 'ok'
                      ? colors.mintDark
                      : statusMsg.type === 'err'
                        ? '#DC2626'
                        : colors.purple,
                },
              ]}
            >
              <Ionicons
                name={
                  statusMsg.type === 'ok'
                    ? 'checkmark-circle'
                    : statusMsg.type === 'err'
                      ? 'alert-circle'
                      : 'information-circle'
                }
                size={18}
                color={
                  statusMsg.type === 'ok'
                    ? colors.mintDark
                    : statusMsg.type === 'err'
                      ? '#DC2626'
                      : colors.purple
                }
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: statusMsg.type === 'err' ? '#991B1B' : colors.text,
                  lineHeight: 18,
                }}
              >
                {statusMsg.text}
              </Text>
            </View>
          )}

          {authUser ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.mintDark }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.providerBadge, { backgroundColor: colors.surfaceMint }]}>
                  <Ionicons
                    name={authUser.provider === 'google' ? 'logo-google' : 'mail'}
                    size={20}
                    color={colors.mintDark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text }}>
                    {authUser.displayName || profile.displayName}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>{authUser.email}</Text>
                </View>
                <View style={{ backgroundColor: colors.surfaceMint, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                  <Text style={{ fontSize: 10.5, fontWeight: '900', color: colors.mintDark }}>SYNCED</Text>
                </View>
              </View>

              <AnimatedPressable
                onPress={handleManualSync}
                disabled={syncing}
                style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
              >
                {syncing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.primaryBtnText}>
                  {syncing ? 'Syncing...' : 'Sync Progress Now'}
                </Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => router.replace('/(tabs)' as never)}
                style={[styles.secondaryBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
              >
                <Ionicons name="home-outline" size={16} color={colors.text} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>Continue to App</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={handleSignOut}
                style={[styles.secondaryBtn, { backgroundColor: 'transparent', borderColor: '#FCA5A5' }]}
              >
                <Ionicons name="log-out-outline" size={16} color="#DC2626" />
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#DC2626' }}>Sign Out</Text>
              </AnimatedPressable>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {/* 1-Tap Google Sign-In Button */}
              <AnimatedPressable
                onPress={handleGoogle}
                disabled={googleLoading}
                style={[
                  styles.googleBtn,
                  {
                    backgroundColor: isDark ? '#252B3B' : '#FFFFFF',
                    borderColor: colors.border,
                  },
                ]}
              >
                {googleLoading ? (
                  <ActivityIndicator size="small" color={colors.coral} />
                ) : (
                  <Ionicons name="logo-google" size={20} color="#EA4335" />
                )}
                <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text }}>
                  {googleLoading ? 'Opening Google...' : 'Continue with Google'}
                </Text>
              </AnimatedPressable>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>
                  or use email &amp; password
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              </View>

              {/* Email / Password Card */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={[styles.modeSwitch, { backgroundColor: colors.surfaceMuted }]}>
                  {(['signin', 'signup'] as const).map((m) => {
                    const active = mode === m;
                    return (
                      <AnimatedPressable
                        key={m}
                        onPress={() => {
                          setMode(m);
                          setStatusMsg(null);
                        }}
                        style={[
                          styles.modeTab,
                          active && { backgroundColor: colors.coral },
                        ]}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '800', color: active ? '#FFFFFF' : colors.textSecondary }}>
                          {m === 'signin' ? 'Sign In' : 'Create Account'}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </View>

                {mode === 'signup' && (
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.text }]}>Full Name</Text>
                    <TextInput
                      value={displayName}
                      onChangeText={setDisplayName}
                      placeholder="e.g. Wisdom T."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, color: colors.text }]}
                    />
                  </View>
                )}

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>Email Address</Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="student@email.com"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, color: colors.text }]}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.text }]}>Password</Text>
                  <View
                    style={[
                      styles.passwordWrap,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                    ]}
                  >
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      placeholder="At least 6 characters"
                      placeholderTextColor={colors.textMuted}
                      style={{ flex: 1, fontSize: 14.5, color: colors.text, paddingVertical: 11 }}
                    />
                    <AnimatedPressable onPress={() => setShowPassword((v) => !v)}>
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color={colors.textMuted}
                      />
                    </AnimatedPressable>
                  </View>
                </View>

                {mode === 'signin' && (
                  <AnimatedPressable onPress={handleForgotPassword} style={{ alignSelf: 'flex-end' }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.coral }}>
                      Forgot Password?
                    </Text>
                  </AnimatedPressable>
                )}

                <AnimatedPressable
                  onPress={handleEmailSubmit}
                  disabled={loading}
                  style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name={mode === 'signin' ? 'log-in-outline' : 'person-add-outline'} size={18} color="#FFFFFF" />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Free Account'}
                  </Text>
                </AnimatedPressable>
              </View>

              {/* Continue as Guest */}
              <AnimatedPressable
                onPress={() => {
                  updateProfile({ isSignedOut: false, onboardingComplete: true });
                  if (Platform.OS === 'android') {
                    try {
                      const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
                      scheduleAndroidWidgetRefresh();
                    } catch {}
                  }
                  router.replace('/(tabs)' as never);
                }}
                style={[styles.guestBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: colors.textSecondary }}>
                  Continue as Guest (No Sign-In Needed)
                </Text>
                <Ionicons name="arrow-forward" size={16} color={colors.textSecondary} />
              </AnimatedPressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 40, gap: 14 },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 4 },
  title: { fontSize: 23, fontWeight: '900', textAlign: 'center' },
  sub: { fontSize: 13, textAlign: 'center', lineHeight: 19, paddingHorizontal: 10 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  dividerLine: { flex: 1, height: 1 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  providerBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitch: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  modeTab: { flex: 1, borderRadius: 9, paddingVertical: 9, alignItems: 'center' },
  field: { gap: 5 },
  label: { fontSize: 12.5, fontWeight: '800' },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 13,
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 2,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
  },
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
  },
});
