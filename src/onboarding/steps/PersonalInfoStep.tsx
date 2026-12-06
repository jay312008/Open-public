import React, { useEffect, useState } from 'react';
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
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';
import {
  checkUsernameAvailability,
  suggestUsernameFromName,
  validateUsernameFormat,
} from '../onboardingService';

export function PersonalInfoStep({
  displayName,
  username,
  onChangeDisplayName,
  onChangeUsername,
  onContinue,
}: {
  displayName: string;
  username: string;
  onChangeDisplayName: (v: string) => void;
  onChangeUsername: (v: string) => void;
  onContinue: () => void;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);

  const [focusedField, setFocusedField] = useState<'name' | 'username' | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    ok: boolean;
    message?: string;
    checkedRemote?: boolean;
  }>({ ok: true });

  const cleanName = displayName.trim();
  const nameError =
    nameTouched && cleanName.length < 2
      ? 'Please enter at least 2 characters so we know what to call you.'
      : null;

  // Debounced username format + availability check
  useEffect(() => {
    const cleanUser = username.trim().replace(/^@/, '');
    if (!cleanUser) {
      setCheckingUsername(false);
      setUsernameStatus({ ok: true });
      return;
    }

    const fmt = validateUsernameFormat(cleanUser);
    if (!fmt.valid) {
      setCheckingUsername(false);
      setUsernameStatus({ ok: false, message: fmt.error });
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailability(cleanUser);
      if (cancelled) return;
      setCheckingUsername(false);
      setUsernameStatus({
        ok: res.available,
        message: res.message,
        checkedRemote: res.checkedRemote,
      });
    }, 380);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const canContinue = cleanName.length >= 2 && usernameStatus.ok && !checkingUsername;
  const suggestedHandle = cleanName.length >= 2 ? suggestUsernameFromName(cleanName) : 'wisdom_s';

  const handleContinuePress = () => {
    setNameTouched(true);
    if (!canContinue) return;
    if (!username.trim()) {
      onChangeUsername(suggestUsernameFromName(cleanName));
    }
    onContinue();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StaggeredEntrance delay={0}>
          <Text style={[ONBOARDING_FONT.h1, { color: palette.text }]}>
            First, let&apos;s get to know you.
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 6 }]}>
            What should we call you as we build your learning experience?
          </Text>
        </StaggeredEntrance>

        <StaggeredEntrance delay={80} style={styles.form}>
          {/* Display Name */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: palette.text }]}>
              First name or display name <Text style={{ color: palette.coral }}>*</Text>
            </Text>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: palette.white,
                  borderColor: nameError
                    ? palette.error
                    : focusedField === 'name'
                      ? palette.coral
                      : palette.border,
                  borderWidth: focusedField === 'name' || nameError ? 1.8 : 1,
                },
              ]}
            >
              <Ionicons
                name="person-outline"
                size={18}
                color={focusedField === 'name' ? palette.coral : palette.textSecondary}
              />
              <TextInput
                value={displayName}
                onChangeText={(t) => {
                  onChangeDisplayName(t);
                  if (!nameTouched && t.trim().length > 0) setNameTouched(true);
                }}
                onFocus={() => setFocusedField('name')}
                onBlur={() => {
                  setFocusedField(null);
                  setNameTouched(true);
                }}
                placeholder="e.g. Wisdom"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
                maxLength={40}
                style={[styles.input, { color: palette.text }]}
                accessibilityLabel="First name or display name"
              />
              {cleanName.length >= 2 ? (
                <Ionicons name="checkmark-circle" size={18} color={palette.sage} />
              ) : null}
            </View>
            {nameError ? (
              <Text style={[styles.errorText, { color: palette.error }]}>{nameError}</Text>
            ) : null}
          </View>

          {/* Optional Username */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: palette.text }]}>Username</Text>
              <Text style={[ONBOARDING_FONT.caption, { color: palette.textMuted }]}>Optional</Text>
            </View>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: palette.white,
                  borderColor: !usernameStatus.ok
                    ? palette.error
                    : focusedField === 'username'
                      ? palette.coral
                      : palette.border,
                  borderWidth: focusedField === 'username' || !usernameStatus.ok ? 1.8 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: palette.textSecondary }}>@</Text>
              <TextInput
                value={username}
                onChangeText={(t) => onChangeUsername(t.replace(/\s+/g, '').replace(/^@/, '').toLowerCase())}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
                placeholder={suggestedHandle}
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                maxLength={20}
                onSubmitEditing={handleContinuePress}
                style={[styles.input, { color: palette.text }]}
                accessibilityLabel="Username (optional)"
              />
              {checkingUsername ? (
                <ActivityIndicator size="small" color={palette.coral} />
              ) : username.trim().length >= 3 && usernameStatus.ok ? (
                <Ionicons name="checkmark-circle" size={18} color={palette.sage} />
              ) : null}
            </View>
            {!usernameStatus.ok && usernameStatus.message ? (
              <Text style={[styles.errorText, { color: palette.error }]}>
                {usernameStatus.message}
              </Text>
            ) : (
              <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary }]}>
                Leave blank to auto-generate @{suggestedHandle} for your profile.
              </Text>
            )}
          </View>
        </StaggeredEntrance>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingPrimaryButton
          label="Continue"
          onPress={handleContinuePress}
          disabled={!canContinue}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  form: {
    marginTop: 26,
    gap: 20,
  },
  fieldGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: ONBOARDING_RADII.md,
    paddingHorizontal: 14,
    height: 52,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    paddingVertical: 8,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
  },
});
