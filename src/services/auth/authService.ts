import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { StudentProfile } from '@/types/models';

WebBrowser.maybeCompleteAuthSession();

export interface AuthUserSummary {
  id: string;
  email: string;
  displayName?: string;
  provider: 'google' | 'email';
}

export async function getCurrentAuthUser(): Promise<AuthUserSummary | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const provider =
      user.app_metadata?.provider === 'google' ? 'google' : 'email';
    return {
      id: user.id,
      email: user.email ?? '',
      displayName:
        (user.user_metadata?.full_name as string) ||
        (user.user_metadata?.display_name as string) ||
        (user.user_metadata?.name as string) ||
        undefined,
      provider,
    };
  } catch {
    return null;
  }
}

/**
 * Universal 1-Tap Google Sign-In via Supabase OAuth (100% Free).
 * - On Web: redirects cleanly to Google OAuth and returns to /auth.
 * - On Android/iOS Native: opens in-app AuthSession browser with learnymol://auth callback.
 */
export async function signInWithGoogle(): Promise<{
  ok: boolean;
  user?: AuthUserSummary | null;
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      error: 'Connect your Supabase URL & Anon Key in Vercel/app env to activate Google Sign-In.',
    };
  }

  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const redirectTo = `${window.location.origin}/auth`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    // Native Android / iOS OAuth flow
    const redirectTo = Linking.createURL('auth');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      return { ok: false, error: error?.message ?? 'Could not start Google Sign-In.' };
    }

    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success' || !res.url) {
      return { ok: false, error: 'Google Sign-In was cancelled.' };
    }

    // Extract tokens or PKCE code from callback URL
    const parsedUrl = new URL(res.url);
    const hashParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token') || parsedUrl.searchParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token') || parsedUrl.searchParams.get('refresh_token');
    const code = parsedUrl.searchParams.get('code');

    if (accessToken && refreshToken) {
      const { error: sessErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessErr) return { ok: false, error: sessErr.message };
    } else if (code) {
      const { error: codeErr } = await supabase.auth.exchangeCodeForSession(code);
      if (codeErr) return { ok: false, error: codeErr.message };
    }

    const user = await getCurrentAuthUser();
    return { ok: true, user };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.',
    };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<{ ok: boolean; needsConfirmation?: boolean; user?: AuthUserSummary | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase is not connected yet.' };
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: displayName?.trim() || 'Student' },
    },
  });
  if (error) return { ok: false, error: error.message };
  const user = await getCurrentAuthUser();
  return { ok: true, needsConfirmation: !data.session, user };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ ok: boolean; user?: AuthUserSummary | null; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase is not connected yet.' };
  }
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { ok: false, error: error.message };
  const user = await getCurrentAuthUser();
  return { ok: true, user };
}

export async function sendPasswordResetEmail(email: string): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase is not connected yet.' };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // non-fatal
  }
}

/**
 * Push local LearnyMol student profile (level, stream, My Subjects, XP, teacher preferences)
 * to Supabase `user_profiles` table so progress syncs across devices.
 */
export async function syncProfileToCloud(profile: StudentProfile): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return false;
    const { error } = await supabase.from('user_profiles').upsert(
      {
        id: uid,
        email: data.session?.user?.email ?? profile.email,
        display_name: profile.displayName,
        education_level: profile.educationLevel,
        academic_stream: profile.academicStream ?? 'General',
        selected_subject_ids: profile.selectedSubjectIds ?? [],
        selected_subjects: profile.selectedSubjects ?? [],
        teacher_preferences: profile.teacherPreferences ?? null,
        xp: profile.xp,
        streak_days: profile.streakDays,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Pull saved cloud profile from Supabase `user_profiles` after sign-in.
 */
export async function fetchProfileFromCloud(): Promise<Partial<StudentProfile> | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return null;
    const { data: row, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (error || !row) return null;
    return {
      displayName: row.display_name || undefined,
      email: row.email || undefined,
      educationLevel: row.education_level || undefined,
      academicStream: row.academic_stream || undefined,
      selectedSubjectIds: Array.isArray(row.selected_subject_ids) ? row.selected_subject_ids : undefined,
      selectedSubjects: Array.isArray(row.selected_subjects) ? row.selected_subjects : undefined,
      teacherPreferences: row.teacher_preferences || undefined,
      xp: typeof row.xp === 'number' ? row.xp : undefined,
      streakDays: typeof row.streak_days === 'number' ? row.streak_days : undefined,
    };
  } catch {
    return null;
  }
}
