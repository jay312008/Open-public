/**
 * Native Android Home Screen Widget — Learn with Molly (AI Tutor)
 * ------------------------------------------------------------
 * Dreamy lavender-purple wavy ribbon background, official Molly mascot,
 * contextual prompt, and 2 vibrant action pills: Ask Molly & Live Teaching.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { MOLLY_WIDGET_POSES, WIDGET_BACKGROUNDS, WIDGET_COLORS } from './widgetTheme';

interface Props {
  streakDays: number;
  xp: number;
  unfinishedTopic?: string;
}

export function MollyReminderWidget({ streakDays, xp, unfinishedTopic }: Props) {
  const prompt = unfinishedTopic
    ? `Continue "${unfinishedTopic}" or ask me anything!`
    : "Stuck on something? Let's work through it together.";

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
      }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.molly} imageWidth={360} imageHeight={200} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 14,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 8 }}>
            <TextWidget text="LEARN WITH MOLLY" style={{ fontSize: 10.5, fontWeight: 'bold', color: '#6D28D9' }} />
            <TextWidget text={prompt} maxLines={2} style={{ fontSize: 13, fontWeight: 'bold', color: '#1E1B4B', marginTop: 2 }} />
            <TextWidget text={`${streakDays}d streak · ${xp} XP`} style={{ fontSize: 10.5, fontWeight: 'bold', color: '#5B21B6', marginTop: 3 }} />
          </FlexWidget>
          <ImageWidget image={MOLLY_WIDGET_POSES.happy} imageWidth={54} imageHeight={54} />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 6 }}>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
            style={{
              flex: 1,
              backgroundColor: '#6D28D9',
              borderRadius: 14,
              paddingVertical: 8,
              alignItems: 'center',
              marginRight: 6,
            }}
          >
            <TextWidget text="Ask Molly" style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
            style={{
              flex: 1,
              backgroundColor: WIDGET_COLORS.coral,
              borderRadius: 14,
              paddingVertical: 8,
              alignItems: 'center',
            }}
          >
            <TextWidget text="Live Teaching" style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
