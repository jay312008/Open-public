/**
 * Native Android Home Screen Widget — Molly Live Teacher & AI Chat Reminder
 * ------------------------------------------------------------
 * Selectable second widget in Android's Widget Picker that reminds the
 * student to learn with Molly Live Teacher or chat with Molly AI,
 * with direct 1-tap deep-link buttons.
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

interface Props {
  streakDays: number;
  xp: number;
}

export function MollyReminderWidget({ streakDays, xp }: Props) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#F5F3FF',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#DDD6FE',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text="LearnyMol · Molly AI"
          style={{ fontSize: 14, fontWeight: 'bold', color: '#4C1D95' }}
        />
        <TextWidget
          text={`${streakDays}d streak · ${xp} XP`}
          style={{ fontSize: 11, fontWeight: 'bold', color: '#7C3AED' }}
        />
      </FlexWidget>

      <TextWidget
        text="Ready to master a topic? Jump into Molly Live Board or chat for 10 min to earn +60 XP!"
        style={{ fontSize: 12, color: '#334155', marginVertical: 6 }}
      />

      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent' }}>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'learnymol://tools/live-teacher' }}
          style={{
            flex: 1,
            backgroundColor: '#F16B51',
            borderRadius: 14,
            paddingVertical: 8,
            alignItems: 'center',
            marginRight: 6,
          }}
        >
          <TextWidget text="Live Teacher" style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'learnymol://tools/ask-molly' }}
          style={{
            flex: 1,
            backgroundColor: '#7C3AED',
            borderRadius: 14,
            paddingVertical: 8,
            alignItems: 'center',
          }}
        >
          <TextWidget text="Ask Molly" style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
