import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  AuthUserSummary,
  fetchProfileFromCloud,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '@/services/auth/authService';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';

export function AccountStep({
  displayName,
  onAuthenticated,
  onContinueAsGuest,
}: {
  displayName: string;
  onAuthenticated: (
    method: 'google' | 'email',
    user: AuthUserSummary | null,
    cloudProfile: Awaited<ReturnType<typeof fetchProfileFromCloud>>
  ) => void;
  onContinueAsGuest: () => void;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);

  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailMode, setEmailMode] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'err' | 'info' } | null>(null);

  const handleGooglePress = async () => {
    setGoogleLoading(true);
    setStatusMsg(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setStatusMsg({
          text: res.error || 'Google Sign-In was cancelled. You can try again or continue as Guest.',
          type: 'err',
        });
        return;
      }
      const cloud = await fetchProfileFromCloud();
      onAuthenticated('google', res.user ?? null, cloud);
    } catch {
      setStatusMsg({
        text: 'Network error during Google Sign-In. You can continue as Guest and sync later.',
        type: 'err',
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailPress = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setStatusMsg({ text: 'Please enter a valid email address.', type: 'err' });
      return;
    }
    if (password.length < 6) {
      setStatusMsg({ text: 'Password must be at least 6 characters.', type: 'err' });
      return;
    }
    setEmailLoading(true);
    setStatusMsg(null);
    try {
      if (emailMode === 'signup') {
        const res = await signUpWithEmail(cleanEmail, password, displayName);
        if (!res.ok) {
          setStatusMsg({ text: res.error || 'Could not create account.', type: 'err' });
          return;
        }
        if (res.needsConfirmation) {
          setStatusMsg({
            text: 'Verification email sent! Confirm your inbox or continue as Guest for now.',
            type: 'info',
          });
          return;
        }
        const cloud = await fetchProfileFromCloud();
        onAuthenticated('email', res.user ?? null, cloud);
      } else {
        const res = await signInWithEmail(cleanEmail, password);
        if (!res.ok) {
          setStatusMsg({ text: res.error || 'Invalid email or password.', type: 'err' });
          return;
        }
        const cloud = await fetchProfileFromCloud();
        onAuthenticated('email', res.user ?? null, cloud);
      }
    } catch {
      setStatusMsg({
        text: 'Network unavailable. Continue as Guest to start learning offline right away.',
        type: 'err',
      });
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StaggeredEntrance delay={0}>
          <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.coral, marginBottom: 6 }]}>
            Final Step
          </Text>
          <Text style={[ONBOARDING_FONT.h1, { color: palette.text }]}>
            You&apos;re almost ready!
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 6 }]}>
            Save your learning journey and access it whenever you return.
          </Text>
        </StaggeredEntrance>

        {statusMsg ? (
          <View
            style={[
              styles.alertBox,
              {
                backgroundColor:
                  statusMsg.type === 'err' ? palette.errorSoft : palette.softCoral,
                borderColor: statusMsg.type === 'err' ? palette.error : palette.coral,
              },
            ]}
          >
            <Ionicons
              name={statusMsg.type === 'err' ? 'alert-circle' : 'information-circle'}
              size={18}
              color={statusMsg.type === 'err' ? palette.error : palette.coral}
            />
            <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: palette.text }}>
              {statusMsg.text}
            </Text>
          </View>
        ) : null}

        <StaggeredEntrance delay={80} style={styles.actionsWrap}>
          {/* 1. Google Sign-In (existing Supabase OAuth) */}
          {isSupabaseConfigured ? (
            <AnimatedPressable
              onPress={googleLoading ? undefined : handleGooglePress}
              disabled={googleLoading}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
              style={[
                styles.authBtn,
                { backgroundColor: palette.white, borderColor: palette.border },
              ]}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color={palette.coral} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={19} color="#DB4437" />
                  <Text style={[styles.authBtnText, { color: palette.text }]}>
                    Continue with Google
                  </Text>
                </>
              )}
            </AnimatedPressable>
          ) : null}

          {/* 2. Email Sign Up / Sign In */}
          {isSupabaseConfigured ? (
            <AnimatedPressable
              onPress={() => setShowEmailForm((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Continue with email"
              style={[
                styles.authBtn,
                {
                  backgroundColor: showEmailForm ? palette.softCoral : palette.white,
                  borderColor: showEmailForm ? palette.coral : palette.border,
                },
              ]}
            >
              <Ionicons name="mail-outline" size={19} color={palette.coral} />
              <Text style={[styles.authBtnText, { color: palette.text }]}>
                {showEmailForm ? 'Hide Email Form' : 'Create Account or Sign In with Email'}
              </Text>
            </AnimatedPressable>
          ) : null}

          {showEmailForm && isSupabaseConfigured ? (
            <View
              style={[
                styles.emailCard,
                { backgroundColor: palette.white, borderColor: palette.border },
              ]}
            >
              <View style={[styles.modeSwitch, { backgroundColor: palette.softNeutral }]}>
                {(['signup', 'signin'] as const).map((m) => {
                  const active = emailMode === m;
                  return (
                    <AnimatedPressable
                      key={m}
                      onPress={() => setEmailMode(m)}
                      style={[
                        styles.modeTab,
                        { backgroundColor: active ? palette.white : 'transparent' },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '700',
                          color: active ? palette.text : palette.textSecondary,
                        }}
                      >
                        {m === 'signup' ? 'Create Account' : 'Sign In'}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor={palette.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.textInput,
                  { color: palette.text, borderColor: palette.border, backgroundColor: palette.ivory },
                ]}
              />

              <View
                style={[
                  styles.passwordWrap,
                  { borderColor: palette.border, backgroundColor: palette.ivory },
                ]}
              >
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password (6+ characters)"
                  placeholderTextColor={palette.textMuted}
                  secureTextEntry={!showPassword}
                  style={[styles.passwordInput, { color: palette.text }]}
                />
                <AnimatedPressable onPress={() => setShowPassword((v) => !v)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={palette.textSecondary}
                  />
                </AnimatedPressable>
              </View>

              <OnboardingPrimaryButton
                label={emailMode === 'signup' ? 'Create Account' : 'Sign In'}
                onPress={handleEmailPress}
                loading={emailLoading}
                icon="checkmark-circle-outline"
              />
            </View>
          ) : null}

          {/* 3. Continue as Guest (Always available & clearly explained) */}
          <View
            style={[
              styles.guestCard,
              { backgroundColor: palette.softSage, borderColor: palette.border },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="shield-checkmark-outline" size={18} color={palette.sage} />
              <Text style={[ONBOARDING_FONT.bodyStrong, { color: palette.text }]}>
                Start immediately as Guest
              </Text>
            </View>
            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, marginTop: 4 }]}>
              Your subjects and profile are saved locally on this device. You can create or link an account anytime in Settings to back up across devices.
            </Text>
            <View style={{ marginTop: 12 }}>
              <OnboardingPrimaryButton
                label="Continue as Guest"
                onPress={onContinueAsGuest}
              />
            </View>
          </View>
        </StaggeredEntrance>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    padding: 12,
    marginTop: 16,
  },
  actionsWrap: {
    marginTop: 22,
    gap: 12,
  },
  authBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 52,
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  authBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emailCard: {
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
  },
  modeTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  textInput: {
    height: 46,
    borderRadius: ONBOARDING_RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14.5,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: ONBOARDING_RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    fontSize: 14.5,
  },
  guestCard: {
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    padding: 16,
    marginTop: 4,
  },
});
