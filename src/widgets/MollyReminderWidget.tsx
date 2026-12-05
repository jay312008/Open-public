/**
 * Native Android Home Screen Widget — Learn with Molly (AI Tutor)
 * ------------------------------------------------------------
 * Friendly companion widget with Molly's official illustration,
 * contextual message, and 2 clear actions: Ask Molly & Live Teaching.
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { MOLLY_WIDGET_POSES, WIDGET_COLORS } from './widgetTheme';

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
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.bgPurple,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#DDD6FE',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 8 }}>
          <TextWidget text="LEARN WITH MOLLY" style={{ fontSize: 10, fontWeight: 'bold', color: WIDGET_COLORS.purple }} />
          <TextWidget text={prompt} maxLines={2} style={{ fontSize: 12, fontWeight: 'bold', color: WIDGET_COLORS.text, marginTop: 2 }} />
          <TextWidget text={`${streakDays}d streak · ${xp} XP`} style={{ fontSize: 10, color: WIDGET_COLORS.textMuted, marginTop: 2 }} />
        </FlexWidget>
        <ImageWidget image={MOLLY_WIDGET_POSES.happy} imageWidth={46} imageHeight={46} />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 6 }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
          style={{
            flex: 1,
            backgroundColor: WIDGET_COLORS.purple,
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
  );
}
