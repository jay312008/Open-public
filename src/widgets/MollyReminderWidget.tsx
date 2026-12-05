/**
 * Native Android Home Screen Widget — Learn with Molly / Leo / Pip / Zuri
 * ------------------------------------------------------------
 * Dynamically adapts character artwork and name ("Learn with Leo", "Ask Leo")
 * to whichever companion the student selected in the app.
 * Small (2x2): Soft purple card with large companion portrait + 3D chat badge.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import {
  getCompanionWidgetAssets,
  getSizeBucket,
  WIDGET_BACKGROUNDS,
  WIDGET_ICONS,
} from './widgetTheme';

interface Props {
  streakDays: number;
  xp: number;
  unfinishedTopic?: string;
  companionId?: string;
  width?: number;
  height?: number;
}

export function MollyReminderWidget({ unfinishedTopic, companionId, width, height }: Props) {
  const size = getSizeBucket(width, height);
  const companion = getCompanionWidgetAssets(companionId);

  // SMALL (2x2) LAYOUT — matches Molly Chat Small in reference
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24 }}
      >
        <ImageWidget image={WIDGET_BACKGROUNDS.smallMolly} imageWidth={220} imageHeight={220} radius={24} />
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingTop: 8,
          }}
        >
          <ImageWidget image={companion.tutor} imageWidth={112} imageHeight={112} />
        </FlexWidget>
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            padding: 10,
          }}
        >
          <ImageWidget image={WIDGET_ICONS.chat} imageWidth={34} imageHeight={34} />
        </FlexWidget>
      </OverlapWidget>
    );
  }

  const prompt = unfinishedTopic
    ? `Stuck on ${unfinishedTopic}?\nI'm here to help!`
    : "Stuck on a question?\nI'm here to help!";

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24 }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.molly} imageWidth={380} imageHeight={220} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          paddingLeft: 16,
          paddingRight: 8,
          paddingVertical: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'space-between', height: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={`Learn with ${companion.name}`}
              style={{ fontSize: 16.5, fontWeight: 'bold', color: '#1E1B4B' }}
            />
            <TextWidget
              text={prompt}
              maxLines={2}
              style={{ fontSize: 12, color: '#475569', marginTop: 4 }}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
            style={{
              backgroundColor: '#6D28D9',
              borderRadius: 16,
              paddingVertical: 9,
              paddingHorizontal: 18,
              alignItems: 'center',
              width: 132,
            }}
          >
            <TextWidget text={`Ask ${companion.name}`} style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>

        <ImageWidget image={companion.tutor} imageWidth={112} imageHeight={112} />
      </FlexWidget>
    </OverlapWidget>
  );
}
