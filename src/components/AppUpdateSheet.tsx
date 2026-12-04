/**
 * AppUpdateSheet
 * ------------------------------------------------------------
 * Smooth slide-up bottom sheet ("slides from under, goes up") that
 * notifies users when either:
 *   - An instant Over-the-Air (OTA) patch is ready (applies in-app)
 *   - A newer Play Store / App Store version is available (opens Store)
 * Includes an "Update Now" button and a "Skip" button (when not forced).
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import {
  applyOtaUpdate,
  checkForAppUpdates,
  markVersionSkipped,
  openStoreForUpdate,
  UpdateCheckResult,
} from '@/services/updates/UpdateManager';

interface AppUpdateSheetProps {
  /** Optional externally triggered update result (e.g. from Settings -> Check for Updates). */
  manualResult?: UpdateCheckResult | null;
  onDismissManual?: () => void;
}

export function AppUpdateSheet({ manualResult, onDismissManual }: AppUpdateSheetProps) {
  const { colors } = useTheme();
  const [autoResult, setAutoResult] = useState<UpdateCheckResult | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web' || manualResult !== undefined) return;
    const t = setTimeout(() => {
      void checkForAppUpdates().then((res) => {
        if (res.kind !== 'none') setAutoResult(res);
      });
    }, 3500);
    return () => clearTimeout(t);
  }, [manualResult]);

  const active = manualResult !== undefined ? manualResult : autoResult;
  const visible = Boolean(active && active.kind !== 'none');

  if (!visible || !active) return null;

  const handleClose = () => {
    if (active.forceUpdate) return;
    void markVersionSkipped(active.latestVersion);
    if (onDismissManual) onDismissManual();
    else setAutoResult(null);
  };

  const handleUpdate = async () => {
    if (active.kind === 'ota') {
      setApplying(true);
      const ok = await applyOtaUpdate();
      setApplying(false);
      if (!ok) handleClose();
      return;
    }
    await openStoreForUpdate(active.storeUrl);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <View style={styles.headerRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.surfaceMint }]}>
              <Ionicons
                name={active.kind === 'ota' ? 'flash' : 'cloud-download-outline'}
                size={24}
                color={colors.mintDark}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>{active.title}</Text>
              <Text style={[styles.versionMeta, { color: colors.textSecondary }]}>
                v{active.currentVersion} → v{active.latestVersion}
              </Text>
            </View>
          </View>

          {active.whatsNew.length > 0 && (
            <View style={[styles.notesBox, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.notesTitle, { color: colors.text }]}>What&apos;s New</Text>
              {active.whatsNew.map((line, i) => (
                <View key={i} style={styles.noteRow}>
                  <Ionicons name="checkmark-circle" size={15} color={colors.mintDark} style={{ marginTop: 2 }} />
                  <Text style={[styles.noteText, { color: colors.textSecondary }]}>{line}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            <AnimatedPressable
              onPress={handleUpdate}
              disabled={applying}
              style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
            >
              {applying ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name={active.kind === 'ota' ? 'refresh' : 'logo-google-playstore'}
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.primaryText}>
                    {active.kind === 'ota'
                      ? 'Apply Instant Update'
                      : Platform.OS === 'ios'
                        ? 'Update on App Store'
                        : 'Update on Play Store'}
                  </Text>
                </>
              )}
            </AnimatedPressable>

            {!active.forceUpdate && (
              <AnimatedPressable
                onPress={handleClose}
                style={[styles.skipBtn, { backgroundColor: colors.surfaceMuted }]}
              >
                <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip for now</Text>
              </AnimatedPressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  handle: {
    width: 42,
    height: 4.5,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
  },
  versionMeta: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 2,
  },
  notesBox: {
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  notesTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  skipBtn: {
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '800',
  },
});

export default AppUpdateSheet;
