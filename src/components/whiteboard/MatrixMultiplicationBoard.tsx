/**
 * MatrixMultiplicationBoard (also handles Vector Addition visuals)
 * ------------------------------------------------------------
 * Interactive whiteboard stage that renders:
 *  - Real 2D bracketed matrices A, B, and C with every row, column,
 *    and individual cell registered in SemanticRegistry.
 *  - Progressive curved arrows connecting A[i][k] -> B[k][j] with
 *    operation badges (e.g. "1×5", "2×7").
 *  - Live step-by-step calculation bar underneath showing
 *    C₁₁ = (1 × 5) + (2 × 7) = 19, with the result flowing into C.
 *  - Component-wise 2D vector addition A + B = (Ax+Bx, Ay+By).
 *  - Wrapped in HorizontalScrollHint so wide matrices are always
 *    discoverable on narrow mobile screens.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { HorizontalScrollHint } from '@/components/HorizontalScrollHint';
import { useTheme } from '@/theme/ThemeContext';
import { AnnotationPlan } from '@/services/teaching/annotation/types';
import { AnnotationLayer } from './AnnotationLayer';
import { SemanticRegistryProvider, SemanticTarget } from './SemanticRegistry';

interface Props {
  plan: AnnotationPlan;
  activeBeat: number;
  onReplayVisual?: () => void;
  onStepBeat?: (nextBeat: number) => void;
  fadeColor?: string;
}

const SUBSCRIPT_DIGITS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
function toSub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBSCRIPT_DIGITS[Number(d)] ?? d)
    .join('');
}

export const MatrixMultiplicationBoard = React.memo(function MatrixMultiplicationBoard({
  plan,
  activeBeat,
  onReplayVisual,
  onStepBeat,
  fadeColor,
}: Props) {
  const { colors, isDark } = useTheme();
  const visual = plan.visual;
  const clampedBeat = Math.max(0, Math.min(plan.totalBeats - 1, activeBeat));
  const caption = plan.beatCaptions[clampedBeat] ?? '';

  const boardBg = fadeColor ?? (isDark ? '#182026' : '#FFFDF9');
  const bracketColor = isDark ? '#E2E8F0' : '#1E293B';

  const activeCellMeta = useMemo(() => {
    if (!plan.matrixMeta) return null;
    return (
      plan.matrixMeta.cellSteps.find(
        (cs) => clampedBeat >= cs.startBeat && clampedBeat < cs.endBeat
      ) ?? plan.matrixMeta.cellSteps[plan.matrixMeta.cellSteps.length - 1]
    );
  }, [plan.matrixMeta, clampedBeat]);

  if (!visual) return null;

  return (
    <View style={[styles.wrapper, { backgroundColor: boardBg, borderColor: colors.border }]}>
      {/* Mini step caption + interactive beat scrubber */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Ionicons name="sparkles" size={14} color={colors.coral} />
          <Text style={[styles.captionText, { color: colors.text }]} numberOfLines={2}>
            {caption || 'Visual breakdown'}
          </Text>
        </View>
        <View style={styles.miniControls}>
          {onStepBeat && (
            <>
              <AnimatedPressable
                onPress={() => onStepBeat(Math.max(0, clampedBeat - 1))}
                style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}
                accessibilityLabel="Previous annotation beat"
              >
                <Ionicons name="chevron-back" size={13} color={colors.text} />
              </AnimatedPressable>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800' }}>
                {clampedBeat + 1}/{plan.totalBeats}
              </Text>
              <AnimatedPressable
                onPress={() => onStepBeat(Math.min(plan.totalBeats - 1, clampedBeat + 1))}
                style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}
                accessibilityLabel="Next annotation beat"
              >
                <Ionicons name="chevron-forward" size={13} color={colors.text} />
              </AnimatedPressable>
            </>
          )}
          {onReplayVisual && (
            <AnimatedPressable
              onPress={onReplayVisual}
              style={[styles.miniBtn, { backgroundColor: colors.surfaceCoralSoft }]}
              accessibilityLabel="Replay visual animation"
            >
              <Ionicons name="refresh" size={13} color={colors.coral} />
            </AnimatedPressable>
          )}
        </View>
      </View>

      <HorizontalScrollHint fadeColor={boardBg} hintColor={colors.coral} contentContainerStyle={{ flexGrow: 1 }}>
        <SemanticRegistryProvider style={styles.stage}>
          {visual.kind === 'matrix_multiplication' && plan.matrixMeta && (
            <View style={{ gap: 22, paddingTop: 26, paddingBottom: 14, paddingHorizontal: 10 }}>
              {/* Top row: [Matrix A] × [Matrix B] = [Matrix C] */}
              <View style={styles.matrixEqRow}>
                {/* Matrix A */}
                <View style={styles.matrixCol}>
                  <Text style={[styles.matLabel, { color: '#EA580C' }]}>{visual.labelA || 'A'}</Text>
                  <View style={[styles.bracketBox, { borderColor: bracketColor }]}>
                    {visual.A.map((row, rIdx) => (
                      <SemanticTarget key={`A-r${rIdx}`} id={`matrix_A.row${rIdx + 1}`} style={styles.matRow}>
                        {row.map((val, cIdx) => (
                          <SemanticTarget
                            key={`A-${rIdx}-${cIdx}`}
                            id={`matrix_A.r${rIdx + 1}.c${cIdx + 1}`}
                            style={styles.matCell}
                          >
                            <Text style={[styles.matNum, { color: colors.text }]}>{val}</Text>
                          </SemanticTarget>
                        ))}
                      </SemanticTarget>
                    ))}
                  </View>
                </View>

                <Text style={[styles.opSymbol, { color: colors.textSecondary }]}>×</Text>

                {/* Matrix B — organized with column wrappers so col highlight works cleanly */}
                <View style={styles.matrixCol}>
                  <Text style={[styles.matLabel, { color: '#0284C7' }]}>{visual.labelB || 'B'}</Text>
                  <View style={[styles.bracketBox, styles.colGrid, { borderColor: bracketColor }]}>
                    {visual.B[0].map((_, cIdx) => (
                      <SemanticTarget key={`B-c${cIdx}`} id={`matrix_B.col${cIdx + 1}`} style={styles.matColWrap}>
                        {visual.B.map((row, rIdx) => (
                          <SemanticTarget
                            key={`B-${rIdx}-${cIdx}`}
                            id={`matrix_B.r${rIdx + 1}.c${cIdx + 1}`}
                            style={styles.matCell}
                          >
                            <Text style={[styles.matNum, { color: colors.text }]}>{row[cIdx]}</Text>
                          </SemanticTarget>
                        ))}
                      </SemanticTarget>
                    ))}
                  </View>
                </View>

                <Text style={[styles.opSymbol, { color: colors.textSecondary }]}>=</Text>

                {/* Matrix C — progressively reveals cells */}
                <View style={styles.matrixCol}>
                  <Text style={[styles.matLabel, { color: '#16A34A' }]}>{visual.labelC || 'C'}</Text>
                  <View style={[styles.bracketBox, { borderColor: bracketColor }]}>
                    {plan.matrixMeta.result.map((row, rIdx) => (
                      <View key={`C-r${rIdx}`} style={styles.matRow}>
                        {row.map((val, cIdx) => {
                          const meta = plan.matrixMeta?.cellSteps.find(
                            (cs) => cs.row === rIdx && cs.col === cIdx
                          );
                          const revealed = meta ? clampedBeat >= meta.revealBeat : true;
                          return (
                            <SemanticTarget
                              key={`C-${rIdx}-${cIdx}`}
                              id={`matrix_C.r${rIdx + 1}.c${cIdx + 1}`}
                              style={styles.matCell}
                            >
                              <Text
                                style={[
                                  styles.matNum,
                                  {
                                    color: revealed ? '#16A34A' : colors.textMuted,
                                    fontWeight: revealed ? '900' : '600',
                                  },
                                ]}
                              >
                                {revealed ? val : '?'}
                              </Text>
                            </SemanticTarget>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              {/* Live Calculation Breakdown Line */}
              {activeCellMeta && (
                <View
                  style={[
                    styles.calcBar,
                    { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC', borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.calcText, { color: colors.textSecondary }]}>
                    {visual.labelC || 'C'}
                    {toSub(activeCellMeta.row + 1)}
                    {toSub(activeCellMeta.col + 1)} =
                  </Text>

                  <SemanticTarget id="calc.sum" style={styles.sumWrap}>
                    {activeCellMeta.products.map((p, k) => {
                      const shown = clampedBeat >= activeCellMeta.startBeat + 2 + k;
                      return (
                        <View key={`p-${k}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          {k > 0 && (
                            <Text style={[styles.calcText, { color: '#7C3AED', fontWeight: '900' }]}>+</Text>
                          )}
                          <SemanticTarget id={`calc.product${k + 1}`} style={styles.prodPill}>
                            <Text
                              style={[
                                styles.calcText,
                                {
                                  color: shown ? colors.text : colors.textMuted,
                                  opacity: shown ? 1 : 0.4,
                                },
                              ]}
                            >
                              ({p.a} × {p.b})
                            </Text>
                          </SemanticTarget>
                        </View>
                      );
                    })}
                  </SemanticTarget>

                  <Text style={[styles.calcText, { color: colors.textSecondary }]}>=</Text>

                  <SemanticTarget id="calc.result" style={styles.resPill}>
                    <Text
                      style={[
                        styles.calcText,
                        {
                          color: clampedBeat >= activeCellMeta.revealBeat ? '#16A34A' : colors.textMuted,
                          fontWeight: '900',
                          fontSize: 16,
                        },
                      ]}
                    >
                      {clampedBeat >= activeCellMeta.revealBeat ? activeCellMeta.sum : '?'}
                    </Text>
                  </SemanticTarget>
                </View>
              )}
            </View>
          )}

          {visual.kind === 'vector_addition' && (
            <View style={styles.vectorStage}>
              <View style={styles.vecRow}>
                <Text style={[styles.vecLabel, { color: colors.text }]}>{visual.labelA || 'A'} = (</Text>
                <SemanticTarget id="vec_A.x" style={[styles.vecChip, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.vecNum, { color: '#B45309' }]}>{visual.vecA[0]}</Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: colors.text }]}>,</Text>
                <SemanticTarget id="vec_A.y" style={[styles.vecChip, { backgroundColor: '#E0F2FE' }]}>
                  <Text style={[styles.vecNum, { color: '#0369A1' }]}>{visual.vecA[1]}</Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: colors.text }]}>)</Text>

                <Text style={[styles.opSymbol, { color: colors.textSecondary, marginHorizontal: 6 }]}>+</Text>

                <Text style={[styles.vecLabel, { color: colors.text }]}>{visual.labelB || 'B'} = (</Text>
                <SemanticTarget id="vec_B.x" style={[styles.vecChip, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.vecNum, { color: '#B45309' }]}>{visual.vecB[0]}</Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: colors.text }]}>,</Text>
                <SemanticTarget id="vec_B.y" style={[styles.vecChip, { backgroundColor: '#E0F2FE' }]}>
                  <Text style={[styles.vecNum, { color: '#0369A1' }]}>{visual.vecB[1]}</Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: colors.text }]}>)</Text>
              </View>

              <SemanticTarget id="vec_R.box" style={styles.vecRow}>
                <Text style={[styles.vecLabel, { color: '#16A34A' }]}>
                  {visual.labelA || 'A'} + {visual.labelB || 'B'} = (
                </Text>
                <SemanticTarget id="vec_R.x" style={[styles.vecChip, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={[styles.vecNum, { color: '#15803D' }]}>
                    {clampedBeat >= 1 ? Math.round((visual.vecA[0] + visual.vecB[0]) * 1000) / 1000 : '?'}
                  </Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: '#16A34A' }]}>,</Text>
                <SemanticTarget id="vec_R.y" style={[styles.vecChip, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={[styles.vecNum, { color: '#15803D' }]}>
                    {clampedBeat >= 2 ? Math.round((visual.vecA[1] + visual.vecB[1]) * 1000) / 1000 : '?'}
                  </Text>
                </SemanticTarget>
                <Text style={[styles.vecLabel, { color: '#16A34A' }]}>)</Text>
              </SemanticTarget>
            </View>
          )}

          {/* Directional Arrows & Highlights Overlay */}
          <AnnotationLayer annotations={plan.annotations} activeBeat={clampedBeat} />
        </SemanticRegistryProvider>
      </HorizontalScrollHint>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    gap: 8,
    marginTop: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  captionText: {
    fontSize: 12.5,
    fontWeight: '800',
    flex: 1,
  },
  miniControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    minWidth: '100%',
  },
  matrixEqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  matrixCol: {
    alignItems: 'center',
    gap: 4,
  },
  matLabel: {
    fontSize: 12,
    fontWeight: '900',
  },
  bracketBox: {
    borderLeftWidth: 2.2,
    borderRightWidth: 2.2,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  colGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  matRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 2,
    paddingVertical: 1,
  },
  matColWrap: {
    flexDirection: 'column',
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 1,
  },
  matCell: {
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  matNum: {
    fontSize: 15,
    fontWeight: '800',
  },
  opSymbol: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 14,
  },
  calcBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  sumWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  prodPill: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  resPill: {
    minWidth: 30,
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  calcText: {
    fontSize: 14,
    fontWeight: '800',
  },
  vectorStage: {
    paddingVertical: 26,
    paddingHorizontal: 12,
    gap: 28,
    alignItems: 'center',
  },
  vecRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vecLabel: {
    fontSize: 15,
    fontWeight: '900',
  },
  vecChip: {
    minWidth: 30,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  vecNum: {
    fontSize: 14.5,
    fontWeight: '900',
  },
});

export default MatrixMultiplicationBoard;
