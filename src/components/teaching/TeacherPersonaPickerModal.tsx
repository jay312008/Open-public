import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import {
  getPersonalityById,
  TEACHER_PERSONALITIES,
  TeacherPersonalityId,
  TeacherPersonalitySpec,
} from '@/services/teaching/TeacherPersonalityConfig';

interface PersonaListProps {
  selectedId: TeacherPersonalityId;
  acknowledgedWarnings: string[];
  onSelect: (id: TeacherPersonalityId, newAcknowledgedWarnings: string[]) => void;
  onPreview?: (spec: TeacherPersonalitySpec) => void;
  compact?: boolean;
}

export function TeacherPersonaSelectorList({
  selectedId,
  acknowledgedWarnings,
  onSelect,
  onPreview,
  compact = false,
}: PersonaListProps) {
  const { colors, isDark } = useTheme();
  const [filter, setFilter] = useState<'all' | 'standard' | 'harsh'>('all');
  const [search, setSearch] = useState('');
  const [pendingWarningPersona, setPendingWarningPersona] = useState<TeacherPersonalitySpec | null>(null);

  const standardCount = useMemo(
    () => TEACHER_PERSONALITIES.filter((p) => p.category === 'standard').length,
    []
  );
  const harshCount = useMemo(
    () => TEACHER_PERSONALITIES.filter((p) => p.category === 'harsh').length,
    []
  );

  const visiblePersonas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TEACHER_PERSONALITIES.filter((p) => {
      if (filter !== 'all' && p.category !== filter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    });
  }, [filter, search]);

  const handleTapPersona = (spec: TeacherPersonalitySpec) => {
    if (spec.hasWarning && !acknowledgedWarnings.includes(spec.id)) {
      setPendingWarningPersona(spec);
      return;
    }
    onSelect(spec.id, acknowledgedWarnings);
    onPreview?.(spec);
  };

  const confirmWarningPersona = () => {
    if (!pendingWarningPersona) return;
    const nextAck = acknowledgedWarnings.includes(pendingWarningPersona.id)
      ? acknowledgedWarnings
      : [...acknowledgedWarnings, pendingWarningPersona.id];
    const picked = pendingWarningPersona;
    setPendingWarningPersona(null);
    onSelect(picked.id, nextAck);
    onPreview?.(picked);
  };

  return (
    <View style={{ gap: 10 }}>
      {/* Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {(
          [
            { id: 'all', label: `All (${TEACHER_PERSONALITIES.length})` },
            { id: 'standard', label: `Standard & Vibe (${standardCount})` },
            { id: 'harsh', label: `Harsh / Tough (${harshCount})`, warn: true },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <AnimatedPressable
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? ('warn' in tab ? '#DC2626' : colors.coral) : colors.border,
                backgroundColor: active
                  ? 'warn' in tab
                    ? '#DC2626'
                    : colors.coral
                  : colors.surfaceMuted,
              }}
            >
              {'warn' in tab && (
                <Ionicons name="warning" size={12} color={active ? '#FFFFFF' : '#DC2626'} />
              )}
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                {tab.label}
              </Text>
            </AnimatedPressable>
          );
        })}
      </ScrollView>

      {/* Search Bar */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search-outline" size={15} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search 29 teachers (e.g. Gossip, Sports, Anime, Angry)..."
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, fontSize: 13, color: colors.text, paddingVertical: 6 }}
        />
        {search.length > 0 && (
          <AnimatedPressable onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={colors.textMuted} />
          </AnimatedPressable>
        )}
      </View>

      {/* First-Time Harsh Persona Centered Pop-Up Confirmation Modal */}
      <Modal
        visible={Boolean(pendingWarningPersona)}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingWarningPersona(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          {pendingWarningPersona && (
            <View
              style={[
                styles.confirmCard,
                {
                  width: '100%',
                  maxWidth: 360,
                  backgroundColor: isDark ? '#1E2430' : '#FFFFFF',
                  borderColor: '#DC2626',
                  borderWidth: 2,
                  padding: 18,
                  borderRadius: 20,
                  gap: 12,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    backgroundColor: '#FEE2E2',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="warning" size={22} color="#DC2626" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '900', color: colors.text }}>
                    Enable {pendingWarningPersona.name}?
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#DC2626' }}>
                    HARSH PERSONA WARNING
                  </Text>
                </View>
              </View>
              <Text style={{ fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 }}>
                {pendingWarningPersona.warningMessage}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <AnimatedPressable
                  onPress={() => setPendingWarningPersona(null)}
                  style={[
                    styles.confirmBtn,
                    { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, flex: 1 },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>Cancel</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={confirmWarningPersona}
                  style={[styles.confirmBtn, { backgroundColor: '#DC2626', flex: 1.4 }]}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                  <Text style={{ fontSize: 13, fontWeight: '900', color: '#FFFFFF' }}>
                    Yes, Enable
                  </Text>
                </AnimatedPressable>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Two Clearly Separated Sections: Top 'Popular & Fun Teachers' & Bottom 'Harsh & Tough-Love Teachers' */}
      <View style={{ gap: 14 }}>
        {(['standard', 'harsh'] as const).map((groupKey) => {
          const groupItems = visiblePersonas.filter((p) => p.category === groupKey);
          if (groupItems.length === 0) return null;
          const isHarshGroup = groupKey === 'harsh';
          return (
            <View key={groupKey} style={{ gap: compact ? 7 : 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 4,
                  paddingTop: isHarshGroup ? 4 : 0,
                }}
              >
                <Ionicons
                  name={isHarshGroup ? 'warning' : 'sparkles'}
                  size={14}
                  color={isHarshGroup ? '#DC2626' : colors.coral}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '900',
                    letterSpacing: 0.4,
                    color: isHarshGroup ? '#DC2626' : colors.text,
                  }}
                >
                  {isHarshGroup
                    ? `HARSH & TOUGH-LOVE TEACHERS (${groupItems.length})`
                    : `POPULAR & FUN TEACHERS (${groupItems.length})`}
                </Text>
              </View>

              {groupItems.map((p) => {
                const active = getPersonalityById(selectedId).id === p.id;
                const isAcked = acknowledgedWarnings.includes(p.id);
                return (
                  <AnimatedPressable
                    key={p.id}
                    onPress={() => handleTapPersona(p)}
                    style={[
                      styles.personaRow,
                      {
                        padding: compact ? 10 : 12,
                        backgroundColor: active ? `${p.accent}18` : colors.surface,
                        borderColor: active ? p.accent : p.hasWarning ? 'rgba(220,38,38,0.28)' : colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.dot, { backgroundColor: p.accent }]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>{p.name}</Text>
                        {p.hasWarning && (
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 3,
                              backgroundColor: '#FEE2E2',
                              paddingHorizontal: 6,
                              paddingVertical: 1.5,
                              borderRadius: 6,
                            }}
                          >
                            <Ionicons name="warning" size={11} color="#B91C1C" />
                            <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#B91C1C' }}>
                              {isAcked ? 'HARSH' : 'WARNING'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }} numberOfLines={2}>
                        {p.tagline}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {onPreview && (
                        <Ionicons
                          name="volume-high-outline"
                          size={16}
                          color={active ? p.accent : colors.textMuted}
                        />
                      )}
                      {active && <Ionicons name="checkmark-circle" size={19} color={p.accent} />}
                    </View>
                  </AnimatedPressable>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  selectedId: TeacherPersonalityId;
  acknowledgedWarnings: string[];
  onSelect: (id: TeacherPersonalityId, newAcknowledgedWarnings: string[]) => void;
  onPreview?: (spec: TeacherPersonalitySpec) => void;
  onOpenFullSettings?: () => void;
  onOpenHistory?: () => void;
}

export function TeacherPersonaPickerModal({
  visible,
  onClose,
  selectedId,
  acknowledgedWarnings,
  onSelect,
  onPreview,
  onOpenFullSettings,
  onOpenHistory,
}: ModalProps) {
  const { colors } = useTheme();
  const activePersona = getPersonalityById(selectedId);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '900', color: colors.text }}>
                Switch AI Teacher Persona
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                Active: {activePersona.name} · Swaps mid-session without losing your board
              </Text>
            </View>
            <AnimatedPressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </AnimatedPressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
          >
            <TeacherPersonaSelectorList
              selectedId={selectedId}
              acknowledgedWarnings={acknowledgedWarnings}
              onSelect={(id, nextAck) => {
                onSelect(id, nextAck);
              }}
              onPreview={onPreview}
              compact
            />
          </ScrollView>

          <View style={[styles.sheetFooter, { borderTopColor: colors.border }]}>
            {onOpenHistory && (
              <AnimatedPressable
                onPress={() => {
                  onClose();
                  onOpenHistory();
                }}
                style={[styles.footerBtn, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple, borderWidth: 1 }]}
              >
                <Ionicons name="time-outline" size={15} color={colors.purple} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.purple }}>History</Text>
              </AnimatedPressable>
            )}
            {onOpenFullSettings && (
              <AnimatedPressable
                onPress={() => {
                  onClose();
                  onOpenFullSettings();
                }}
                style={[styles.footerBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderWidth: 1 }]}
              >
                <Ionicons name="options-outline" size={15} color={colors.text} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Voice</Text>
              </AnimatedPressable>
            )}
            <AnimatedPressable
              onPress={onClose}
              style={[styles.footerBtn, { backgroundColor: colors.coral, flex: 1 }]}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#FFFFFF' }}>Done</Text>
            </AnimatedPressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  confirmCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 7,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  personaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 18, 28, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '82%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
});
