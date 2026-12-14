'use no memo';
/**
 * Widget 4 — Learn with Molly
 * ------------------------------------------------------------
 * Quick contextual entry point into the existing Molly AI assistant.
 * Uses established static Molly artwork sparingly (omitted in Small
 * 2x2 layout so information and touch targets remain crisp).
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { MollyWidgetData } from './widgetDataService';
import {
  getWidgetPalette,
  MOLLY_WIDGET_POSES,
  resolveWidgetDimensions,
  WidgetThemeMode,
  WIDGET_RADII,
  WIDGET_TYPE,
} from './widgetTheme';
import {
  WidgetHeaderRow,
  WidgetOfflineCaption,
  WidgetShell,
  WidgetVectorIcon,
} from './WidgetPrimitives';

export interface MollyReminderWidgetProps {
  data: MollyWidgetData;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

export function MollyReminderWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: MollyReminderWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { sizeClass } = resolveWidgetDimensions(width, height, 320, 165);

  // 1. SMALL LAYOUT (~2x2): Compact Molly identity indicator + Ask Molly action (no squeezed full character)
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={data.deepLinkUri}
        accessibilityLabel="Learn with Molly: Ask Molly"
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget
            style={{
              backgroundColor: palette.surfaceCoral,
              borderRadius: 8,
              paddingHorizontal: 7,
              paddingVertical: 4,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <WidgetVectorIcon name="molly" size={12} color={palette.coral} />
            <TextWidget
              text="Molly"
              style={{ fontSize: 10.5, fontWeight: '700', color: palette.deepCoral, marginLeft: 4 }}
            />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={data.topicTitle || 'AI Study Tutor'}
            maxLines={1}
            style={{ fontSize: 13, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text="Ask Molly →"
            style={{ fontSize: 11.5, fontWeight: '700', color: palette.coral, marginTop: 2 }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 2. MEDIUM LAYOUT (~4x2): Molly's name, contextual message, small static illustration, Ask Molly action
  if (sizeClass === 'medium') {
    return (
      <WidgetShell
        palette={palette}
        clickUri={data.deepLinkUri}
        accessibilityLabel={`Learn with Molly: ${data.headline}`}
      >
        <WidgetHeaderRow
          icon="molly"
          label="Learn with Molly"
          rightText={data.subjectName ?? undefined}
          palette={palette}
        />

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 10 }}>
            <TextWidget
              text={data.headline}
              maxLines={1}
              style={{ fontSize: 14.5, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text={data.supportingText}
              maxLines={1}
              style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 2 }}
            />
          </FlexWidget>
          <ImageWidget image={MOLLY_WIDGET_POSES.happy} imageWidth={40} imageHeight={40} />
        </FlexWidget>

        <FlexWidget
          style={{
            backgroundColor: palette.coral,
            borderRadius: WIDGET_RADII.pill,
            paddingHorizontal: 14,
            paddingVertical: 6,
            width: 'wrap_content',
          }}
        >
          <TextWidget text="Ask Molly →" style={{ fontSize: 11.5, fontWeight: '700', color: palette.onAccent }} />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="space-between"
      clickUri={data.deepLinkUri}
      accessibilityLabel="Learn with Molly AI Assistant"
    >
      <WidgetHeaderRow
        icon="molly"
        label="Learn with Molly"
        rightText={data.continuationLabel ?? undefined}
        palette={palette}
      />

      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: palette.surface,
          borderRadius: WIDGET_RADII.row,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 12,
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 12 }}>
          {data.topicTitle ? (
            <TextWidget
              text={data.subjectName ? `${data.subjectName} · Current focus` : 'Current focus'}
              maxLines={1}
              style={{ fontSize: 10.5, fontWeight: '700', color: palette.sage, marginBottom: 3 }}
            />
          ) : null}
          <TextWidget
            text={data.headline}
            maxLines={2}
            style={{ fontSize: WIDGET_TYPE.title, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={data.supportingText}
            maxLines={2}
            style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 3 }}
          />
        </FlexWidget>

        <ImageWidget image={MOLLY_WIDGET_POSES.happy} imageWidth={48} imageHeight={48} />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: data.deepLinkUri }}
          style={{
            backgroundColor: palette.coral,
            borderRadius: WIDGET_RADII.pill,
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
        >
          <TextWidget text="Ask Molly →" style={{ fontSize: 12, fontWeight: '700', color: palette.onAccent }} />
        </FlexWidget>

        {sizeClass === 'expanded' ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
            style={{
              backgroundColor: palette.surfaceNeutral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <TextWidget text="Live Whiteboard" style={{ fontSize: 11.5, fontWeight: '700', color: palette.text }} />
          </FlexWidget>
        ) : (
          <TextWidget
            text="1-on-1 explanations"
            style={{ fontSize: 11, color: palette.textMuted }}
          />
        )}
      </FlexWidget>

      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
