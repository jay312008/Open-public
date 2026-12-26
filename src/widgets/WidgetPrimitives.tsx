'use no memo';
/**
 * Reusable Native Android Widget Components & Crisp Vector Primitives
 * ------------------------------------------------------------
 * Shared building blocks across all 6 Learnly widgets:
 *   - WidgetShell (consistent padding, border, radius, Light/Dark background)
 *   - WidgetLinearProgress (SVG progress bar — 0% strictly renders ZERO fill)
 *   - WidgetCircularRing (SVG radial progress ring — 0% strictly renders ZERO arc)
 *   - WidgetFlameSvg (Multi-state vector Study Streak flame)
 *   - WidgetVectorIcon (Clean resolution-independent icons)
 *   - Shared Empty / Unavailable / Error / Offline state components
 */
import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { WidgetPalette, WIDGET_RADII, WIDGET_SPACING, WIDGET_TYPE } from './widgetTheme';

export function WidgetShell({
  palette,
  sizePad = 'medium',
  clickUri,
  clickAction,
  clickActionData,
  accessibilityLabel,
  justify = 'space-between',
  children,
}: {
  palette: WidgetPalette;
  sizePad?: 'small' | 'medium' | 'large';
  clickUri?: string;
  clickAction?: string;
  clickActionData?: Record<string, unknown>;
  accessibilityLabel?: string;
  justify?: 'flex-start' | 'space-between' | 'center';
  children: React.ReactNode;
}) {
  const pad =
    sizePad === 'small'
      ? WIDGET_SPACING.cardPadSmall
      : sizePad === 'large'
        ? WIDGET_SPACING.cardPadLarge
        : WIDGET_SPACING.cardPadMedium;

  return (
    <FlexWidget
      clickAction={clickUri ? 'OPEN_URI' : clickAction}
      clickActionData={clickUri ? { uri: clickUri } : clickActionData}
      accessibilityLabel={accessibilityLabel}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: palette.bg,
        borderRadius: WIDGET_RADII.card,
        borderWidth: 1,
        borderColor: palette.border,
        padding: pad,
        flexDirection: 'column',
        justifyContent: justify,
      }}
    >
      {children}
    </FlexWidget>
  );
}

/**
 * Exact SVG Linear Progress Bar.
 * Guarantees 100% agreement between numerical percent and visual bar:
 *   - 0%  => empty track only (zero fill element rendered)
 *   - >0% => proportional rounded bar clamped cleanly inside the track
 */
export function WidgetLinearProgress({
  percent,
  width,
  height = 8,
  trackColor,
  fillColor,
}: {
  percent: number;
  width: number;
  height?: number;
  trackColor: string;
  fillColor: string;
}) {
  const safeW = Math.max(48, Math.round(width));
  const safeH = Math.max(4, Math.round(height));
  const r = safeH / 2;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const fillW = clamped <= 0 ? 0 : Math.max(safeH, Math.round((clamped / 100) * safeW));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 ${safeW} ${safeH}">
    <rect x="0" y="0" width="${safeW}" height="${safeH}" rx="${r}" ry="${r}" fill="${trackColor}" />
    ${
      fillW > 0
        ? `<rect x="0" y="0" width="${fillW}" height="${safeH}" rx="${r}" ry="${r}" fill="${fillColor}" />`
        : ''
    }
  </svg>`;

  return <SvgWidget svg={svg} style={{ width: safeW, height: safeH }} />;
}

/**
 * Exact SVG Circular Progress / Countdown Ring for Small & Medium layouts.
 * Strictly renders zero progress stroke when percent <= 0.
 */
export function WidgetCircularRing({
  percent,
  size = 44,
  strokeWidth = 5,
  trackColor,
  fillColor,
  centerText,
  textColor,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trackColor: string;
  fillColor: string;
  centerText?: string;
  textColor?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const cx = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cx}" r="${radius.toFixed(1)}" fill="none" stroke="${trackColor}" stroke-width="${strokeWidth}" />
    ${
      clamped > 0
        ? `<circle cx="${cx}" cy="${cx}" r="${radius.toFixed(1)}" fill="none" stroke="${fillColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 ${cx} ${cx})" />`
        : ''
    }
    ${
      centerText
        ? `<text x="${cx}" y="${(cx + size * 0.11).toFixed(1)}" text-anchor="middle" fill="${textColor || fillColor}" font-size="${Math.round(size * 0.27)}" font-weight="700" font-family="sans-serif">${centerText}</text>`
        : ''
    }
  </svg>`;

  return <SvgWidget svg={svg} style={{ width: size, height: size }} />;
}

/**
 * Multi-State Study Streak Flame Vector Component.
 * Supports subtle update-driven flicker (`active_a` / `active_b`),
 * dormant ember (`dormant`), maintained warm glow (`maintained`),
 * and milestone celebration aura (`milestone`) without battery drain.
 */
export function WidgetFlameSvg({
  variant,
  size = 28,
}: {
  variant: 'dormant' | 'active_a' | 'active_b' | 'maintained' | 'milestone';
  size?: number;
}) {
  const outer =
    variant === 'dormant'
      ? '#C5BDBA'
      : variant === 'milestone'
        ? '#E96355'
        : '#F07867';
  const inner =
    variant === 'dormant'
      ? '#DFD9D6'
      : variant === 'maintained' || variant === 'milestone'
        ? '#F8C15C'
        : variant === 'active_b'
          ? '#F5AE52'
          : '#FAD089';

  const tipShift = variant === 'active_b' ? '16.8' : '15.2';
  const halo =
    variant === 'milestone'
      ? `<circle cx="16" cy="17" r="14.5" fill="#FFF0EC" opacity="0.85" /><circle cx="25.5" cy="7.5" r="1.6" fill="#F07867" /><circle cx="6.5" cy="9.5" r="1.3" fill="#F8C15C" />`
      : variant === 'maintained'
        ? `<circle cx="16" cy="17.5" r="13.5" fill="#FFF0EC" opacity="0.55" />`
        : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
    ${halo}
    <path d="M${tipShift} 3.2C16.2 7.8 11.4 10.4 9.5 14.8C7.7 18.9 9.2 24.4 13.8 26.8C15.2 27.5 16.9 27.6 18.4 27.1C22.9 25.7 25.1 20.5 23.2 15.8C22.1 13.1 19.9 11.5 19.4 8.9C18.9 10.6 17.8 11.8 16.7 12.4C17.8 9.4 17.6 6.1 ${tipShift} 3.2Z" fill="${outer}" />
    <path d="M16.1 13.6C14.7 15.8 13.0 17.2 12.8 19.9C12.6 22.6 14.4 24.8 16.6 25.1C18.9 25.3 20.5 23.1 20.1 20.4C19.8 18.4 18.1 17.3 17.7 15.4C17.3 16.3 16.7 16.8 16.1 17.1C16.5 15.9 16.5 14.7 16.1 13.6Z" fill="${inner}" />
  </svg>`;

  return <SvgWidget svg={svg} style={{ width: size, height: size }} />;
}

export type WidgetIconName =
  | 'calendar'
  | 'exam'
  | 'challenge'
  | 'molly'
  | 'progress'
  | 'checkDone'
  | 'checkOpen'
  | 'clock'
  | 'arrowRight'
  | 'refresh'
  | 'lock'
  | 'offline';

export function WidgetVectorIcon({
  name,
  size = 22,
  color = '#F07867',
  bgColor,
}: {
  name: WidgetIconName;
  size?: number;
  color?: string;
  bgColor?: string;
}) {
  let inner = '';
  switch (name) {
    case 'calendar':
      inner = `<rect x="3.5" y="5" width="17" height="15.5" rx="3.5" fill="none" stroke="${color}" stroke-width="2.2"/>
        <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" stroke="${color}" stroke-width="2"/>
        <line x1="8" y1="3" x2="8" y2="6.5" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="16" y1="3" x2="16" y2="6.5" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    case 'exam':
      inner = `<path d="M12 4L3 8.5L12 13L21 8.5L12 4Z" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M6.5 10.5V15.8C6.5 17.6 9 19.2 12 19.2C15 19.2 17.5 17.6 17.5 15.8V10.5" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    case 'challenge':
      inner = `<circle cx="12" cy="12" r="8.5" fill="none" stroke="${color}" stroke-width="2.2"/>
        <circle cx="12" cy="12" r="4.5" fill="none" stroke="${color}" stroke-width="2"/>
        <circle cx="12" cy="12" r="2" fill="${color}"/>`;
      break;
    case 'molly':
      inner = `<path d="M12 3.5L14.1 9.4L20 11.5L14.1 13.6L12 19.5L9.9 13.6L4 11.5L9.9 9.4L12 3.5Z" fill="${color}"/>`;
      break;
    case 'progress':
      inner = `<rect x="4" y="13" width="4" height="7" rx="1.5" fill="${color}" opacity="0.6"/>
        <rect x="10" y="9" width="4" height="11" rx="1.5" fill="${color}" opacity="0.82"/>
        <rect x="16" y="4.5" width="4" height="15.5" rx="1.5" fill="${color}"/>`;
      break;
    case 'checkDone':
      inner = `<circle cx="12" cy="12" r="9.5" fill="${color}"/>
        <path d="M8 12.3L10.7 15L16.2 9.3" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'checkOpen':
      inner = `<circle cx="12" cy="12" r="8.8" fill="${bgColor || 'none'}" stroke="${color}" stroke-width="2"/>`;
      break;
    case 'clock':
      inner = `<circle cx="12" cy="12" r="8.5" fill="none" stroke="${color}" stroke-width="2.1"/>
        <path d="M12 7.5V12.2L15.2 14" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>`;
      break;
    case 'arrowRight':
      inner = `<path d="M5 12H18.5M13 6.5L18.8 12L13 17.5" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'refresh':
      inner = `<path d="M19 8A8 8 0 1 0 20 13.5" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M19.5 4V8.5H15" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'lock':
      inner = `<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="${color}" stroke-width="2.2"/>
        <path d="M8.5 10.5V7.8C8.5 5.8 10 4.3 12 4.3C14 4.3 15.5 5.8 15.5 7.8V10.5" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    case 'offline':
      inner = `<path d="M4.5 9.5C9.2 5.8 14.8 5.8 19.5 9.5M7.8 13C10.5 11 13.5 11 16.2 13" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round"/>
        <circle cx="12" cy="16.8" r="1.7" fill="${color}"/>`;
      break;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">${inner}</svg>`;
  return <SvgWidget svg={svg} style={{ width: size, height: size }} />;
}

/** Eyebrow header row used across Medium/Large/Expanded widgets for visual unity. */
export function WidgetHeaderRow({
  icon,
  label,
  rightText,
  palette,
  accentColor,
}: {
  icon: WidgetIconName;
  label: string;
  rightText?: string;
  palette: WidgetPalette;
  accentColor?: `#${string}`;
}) {
  const tint = accentColor || palette.coral;
  return (
    <FlexWidget
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: 'match_parent',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            backgroundColor: palette.surfaceCoral,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <WidgetVectorIcon name={icon} size={18} color={tint} />
        </FlexWidget>
        <TextWidget
          text={label.toUpperCase()}
          maxLines={1}
          style={{
            fontSize: WIDGET_TYPE.eyebrow,
            fontWeight: '700',
            letterSpacing: 0.6,
            color: palette.text,
            marginLeft: 7,
          }}
        />
      </FlexWidget>
      {rightText ? (
        <TextWidget
          text={rightText}
          maxLines={1}
          style={{
            fontSize: WIDGET_TYPE.caption,
            fontWeight: '600',
            color: palette.textMuted,
          }}
        />
      ) : null}
    </FlexWidget>
  );
}

/** Privacy-safe Unavailable state when user is signed out or has not completed initial setup. */
export function WidgetUnavailableCard({
  palette,
  sizeClass,
  reason,
  widgetLabel,
}: {
  palette: WidgetPalette;
  sizeClass: 'small' | 'medium' | 'large' | 'expanded';
  reason?: 'signed_out' | 'setup_incomplete';
  widgetLabel: string;
}) {
  const isSignedOut = reason === 'signed_out';
  const uri = isSignedOut ? 'learnymol://auth' : 'learnymol://onboarding';

  if (sizeClass === 'small') {
    return (
      <WidgetShell palette={palette} sizePad="small" clickUri={uri} accessibilityLabel={widgetLabel}>
        <WidgetVectorIcon name="lock" size={20} color={palette.coral} />
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={isSignedOut ? 'Sign in' : 'Set up'}
            style={{ fontSize: 15, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text="Open Learnly"
            style={{ fontSize: 11, color: palette.coral, fontWeight: '600', marginTop: 2 }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  return (
    <WidgetShell palette={palette} clickUri={uri} accessibilityLabel={widgetLabel}>
      <WidgetHeaderRow icon="lock" label={widgetLabel} palette={palette} />
      <FlexWidget style={{ flexDirection: 'column', marginVertical: 4 }}>
        <TextWidget
          text={isSignedOut ? 'Sign in to view your widgets' : 'Welcome to Learnly'}
          style={{ fontSize: WIDGET_TYPE.subhead, fontWeight: '700', color: palette.text }}
        />
        <TextWidget
          text={
            isSignedOut
              ? 'Your personal study schedule and progress are hidden while signed out.'
              : 'Complete your quick profile setup to activate live study widgets.'
          }
          maxLines={2}
          style={{ fontSize: WIDGET_TYPE.body, color: palette.textSecondary, marginTop: 3 }}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          backgroundColor: palette.coral,
          borderRadius: WIDGET_RADII.pill,
          paddingHorizontal: 14,
          paddingVertical: 6,
          alignItems: 'center',
          width: 'wrap_content',
        }}
      >
        <TextWidget
          text={isSignedOut ? 'Sign in →' : 'Finish setup →'}
          style={{ fontSize: 11.5, fontWeight: '700', color: palette.onAccent }}
        />
      </FlexWidget>
    </WidgetShell>
  );
}

/** Graceful Error / Recovery state — never shows raw stack traces or blank rectangles. */
export function WidgetErrorCard({
  palette,
  sizeClass,
  widgetLabel,
}: {
  palette: WidgetPalette;
  sizeClass: 'small' | 'medium' | 'large' | 'expanded';
  widgetLabel: string;
}) {
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickAction="REFRESH_WIDGET"
        accessibilityLabel={`Reload ${widgetLabel}`}
      >
        <WidgetVectorIcon name="refresh" size={20} color={palette.coral} />
        <TextWidget
          text="Tap to reload"
          style={{ fontSize: 12, fontWeight: '700', color: palette.text }}
        />
      </WidgetShell>
    );
  }

  return (
    <WidgetShell
      palette={palette}
      clickAction="REFRESH_WIDGET"
      accessibilityLabel={`Reload ${widgetLabel}`}
    >
      <WidgetHeaderRow icon="refresh" label={widgetLabel} palette={palette} />
      <FlexWidget style={{ flexDirection: 'column' }}>
        <TextWidget
          text="Unable to load widget data"
          style={{ fontSize: WIDGET_TYPE.subhead, fontWeight: '700', color: palette.text }}
        />
        <TextWidget
          text="Tap to refresh from your saved Learnly study data."
          style={{ fontSize: WIDGET_TYPE.body, color: palette.textSecondary, marginTop: 2 }}
        />
      </FlexWidget>
      <TextWidget
        text="Reload widget →"
        style={{ fontSize: 11.5, fontWeight: '700', color: palette.coral }}
      />
    </WidgetShell>
  );
}

/** Subtle offline / cached footer indicator when offline. */
export function WidgetOfflineCaption({
  isOffline,
  lastUpdatedLabel,
  palette,
}: {
  isOffline: boolean;
  lastUpdatedLabel: string;
  palette: WidgetPalette;
}) {
  if (!isOffline) return <FlexWidget style={{ width: 0, height: 0 }} />;
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
      <WidgetVectorIcon name="offline" size={11} color={palette.textMuted} />
      <TextWidget
        text={`Showing last updated info (${lastUpdatedLabel})`}
        maxLines={1}
        style={{ fontSize: 9.5, color: palette.textMuted, marginLeft: 4 }}
      />
    </FlexWidget>
  );
}
