import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppBackground, DesktopBackgroundContext } from '@/components/AppBackground';
import { DesktopSidebar, DesktopTabName } from './DesktopSidebar';
import { QuickSearchModal } from './QuickSearchModal';

export interface DesktopShellProps {
  activeTab: DesktopTabName;
  onSelectTab: (tab: DesktopTabName) => void;
  children: React.ReactNode;
}

export function DesktopShell({ activeTab, onSelectTab, children }: DesktopShellProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  return (
    <AppBackground>
      <DesktopBackgroundContext.Provider value={true}>
        <View style={styles.shell} testID="desktop-shell">
          <DesktopSidebar
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            onOpenSearch={() => setSearchOpen(true)}
          />
          <View style={styles.mainContent}>{children}</View>
        </View>
        <QuickSearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} />
      </DesktopBackgroundContext.Provider>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
    minHeight: 0,
    overflow: 'hidden',
  },
  mainContent: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
});
