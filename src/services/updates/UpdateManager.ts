/**
 * UpdateManager — Over-the-Air (OTA) + Play Store / App Store Update Checker
 * ------------------------------------------------------------
 * 1. Checks `expo-updates` for instant JS/UI/asset OTA updates (no new APK needed).
 * 2. Checks `/api/app-version` for newer Play Store / App Store / APK builds.
 * 3. Tracks skipped versions in AsyncStorage so "Skip" is respected.
 */
import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

const SKIPPED_VERSION_KEY = '@learnymol_skipped_update_version_v1';
const VERSION_ENDPOINT = 'https://learny-nu.vercel.app/api/app-version';

export interface RemoteVersionInfo {
  latestVersion: string;
  minSupportedVersion: string;
  forceUpdate: boolean;
  title: string;
  whatsNew: string[];
  androidStoreUrl: string;
  iosStoreUrl: string;
  apkFallbackUrl: string;
}

export interface UpdateCheckResult {
  kind: 'none' | 'ota' | 'store';
  currentVersion: string;
  latestVersion: string;
  forceUpdate: boolean;
  title: string;
  whatsNew: string[];
  storeUrl?: string;
}

export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version ?? '1.0.5';
}

/** Compares two semver strings: returns 1 if a > b, -1 if a < b, 0 if equal. */
export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkForAppUpdates(opts?: { ignoreSkipped?: boolean }): Promise<UpdateCheckResult> {
  const currentVersion = getCurrentAppVersion();
  const none: UpdateCheckResult = {
    kind: 'none',
    currentVersion,
    latestVersion: currentVersion,
    forceUpdate: false,
    title: 'You are up to date',
    whatsNew: [],
  };

  if (Platform.OS === 'web') return none;

  // 1. Check Expo Over-the-Air (OTA) update first (instant JS/UI update without new APK)
  try {
    if (!__DEV__ && Updates.isEnabled) {
      const ota = await Updates.checkForUpdateAsync();
      if (ota.isAvailable) {
        return {
          kind: 'ota',
          currentVersion,
          latestVersion: `${currentVersion} (Live Patch)`,
          forceUpdate: false,
          title: 'Quick Update Ready',
          whatsNew: [
            'A new LearnyMol improvement is ready to apply right inside the app.',
            'No Play Store download or new APK needed — takes just a few seconds.',
          ],
        };
      }
    }
  } catch {
    // Non-fatal: continue to store version check
  }

  // 2. Check remote store / APK version manifest
  try {
    const res = await fetch(VERSION_ENDPOINT, { headers: { Accept: 'application/json' } });
    if (!res.ok) return none;
    const info = (await res.json()) as RemoteVersionInfo;
    if (!info?.latestVersion) return none;

    const isOutdated = compareSemver(info.latestVersion, currentVersion) > 0;
    const belowMin = info.minSupportedVersion
      ? compareSemver(info.minSupportedVersion, currentVersion) > 0
      : false;
    const force = Boolean(info.forceUpdate || belowMin);

    if (!isOutdated && !belowMin) return none;

    if (!opts?.ignoreSkipped && !force) {
      const skipped = await AsyncStorage.getItem(SKIPPED_VERSION_KEY);
      if (skipped === info.latestVersion) return none;
    }

    const storeUrl =
      Platform.OS === 'ios'
        ? info.iosStoreUrl
        : info.androidStoreUrl || info.apkFallbackUrl;

    return {
      kind: 'store',
      currentVersion,
      latestVersion: info.latestVersion,
      forceUpdate: force,
      title: info.title || 'Update Available',
      whatsNew: Array.isArray(info.whatsNew) ? info.whatsNew : [],
      storeUrl,
    };
  } catch {
    return none;
  }
}

export async function applyOtaUpdate(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}

export async function openStoreForUpdate(storeUrl?: string): Promise<void> {
  const target =
    storeUrl ||
    (Platform.OS === 'ios'
      ? 'https://apps.apple.com/app/learnymol/id0000000000'
      : 'https://play.google.com/store/apps/details?id=com.learnymol.app');
  try {
    await Linking.openURL(target);
  } catch {
    // fallback silently
  }
}

export async function markVersionSkipped(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SKIPPED_VERSION_KEY, version);
  } catch {}
}
