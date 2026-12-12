import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

export const DESKTOP_BREAKPOINT = 1024;
export const WIDE_DESKTOP_BREAKPOINT = 1280;

export interface ResponsiveLayout {
  width: number;
  height: number;
  isDesktop: boolean; // width >= 1024
  isWideDesktop: boolean; // width >= 1280
  isWeb: boolean; // Platform.OS === 'web'
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';

  return useMemo<ResponsiveLayout>(
    () => ({
      width,
      height,
      isDesktop: width >= DESKTOP_BREAKPOINT,
      isWideDesktop: width >= WIDE_DESKTOP_BREAKPOINT,
      isWeb,
    }),
    [width, height, isWeb]
  );
}
