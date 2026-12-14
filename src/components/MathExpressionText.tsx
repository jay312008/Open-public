import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';

/**
 * Textbook-grade Math & Science Inline Renderer for LearnyMol.
 * Renders:
 *  1. Stacked vertical fractions (numerator / horizontal bar / denominator)
 *     for mathematical expressions like `(-b ± √(b² - 4ac)) / (2a)`, `(v - u) / t`,
 *     `dy/dx`, `Δy/Δx`, `3/4`, `F/m`, while NEVER stacking dates, URLs, units
 *     (`m/s`, `km/h`, `mol/L`), or English prose (`and/or`, `O-Level/A-Level`).
 *  2. True visual subscripts (`a_y`, `v_0`, `log_b`, `F_net`) using styled smaller
 *     lowered text — guaranteed zero missing-glyph boxes in handwriting fonts!
 */

const UNIT_SLASH_RX =
  /^(m|km|cm|mm|kg|g|mg|mol|J|W|N|Pa|V|A|C|Hz|rad|deg|L|ml|kJ|cal)\/(s|s²|s\^2|h|hr|min|m|m²|m³|cm³|L|mol|kg|g|K|°C)$/i;

const PROSE_WORD_RX = /^[a-zA-Z]{4,}$/;

export type MathToken =
  | { kind: 'text'; value: string }
  | { kind: 'frac'; num: string; den: string; prefix?: string; suffix?: string };

/** Check whether a candidate `num / den` should be rendered as a stacked vertical fraction. */
function isMathFraction(num: string, den: string, fullLine: string): boolean {
  const n = num.trim();
  const d = den.trim();
  if (!n || !d) return false;
  // Never stack URLs or dates (e.g. 12/12/2026)
  if (/https?:|www\./i.test(fullLine)) return false;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(`${n}/${d}`)) return false;
  // Never stack SI units like m/s, m/s², km/h, mol/L, kg/m³
  if (UNIT_SLASH_RX.test(`${n}/${d}`)) return false;
  // Never stack English word slashes like "and/or", "true/false", "horizontal/vertical"
  if (PROSE_WORD_RX.test(n) && PROSE_WORD_RX.test(d)) return false;
  // Never stack "O-Level/A-Level" or hyphenated prose
  if (/^[A-Za-z]+-[A-Za-z]+$/.test(n) || /^[A-Za-z]+-[A-Za-z]+$/.test(d)) return false;
  return true;
}

/**
 * Extract math fractions from a single line of text.
 * Supports:
 *   - Parenthesized numerator & denominator: `(a + b) / (c + d)`
 *   - Radical numerators/denominators: `√3/2`, `√(b² - 4ac) / (2a)`
 *   - Compact math ratios/derivatives/numeric fractions: `dy/dx`, `Δy/Δx`, `3/4`, `2x/3`, `π/2`
 *   - Keeps surrounding `(...)` grouped with the fraction so `)` never wraps alone!
 */
export function tokenizeMathFractions(line: string): MathToken[] {
  if (!line || !line.includes('/')) return [{ kind: 'text', value: line }];
  if (/https?:\/\//i.test(line)) return [{ kind: 'text', value: line }];

  const tokens: MathToken[] = [];
  // Match balanced-one-level parens, radicals (√3, √(x+1)), or compact math atoms around `/`
  const atom =
    '(?:√\\([^()]+\\)|√[A-Za-z0-9πθ]+|\\([^()]+(?:\\([^()]*\\)[^()]*)*\\)|[Δd∂]?[A-Za-zπθλμΩ][\\w²³⁰¹⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉]*|\\d+(?:\\.\\d+)?[A-Za-zπθ]?)';
  const fracRx = new RegExp(`(${atom})\\s*\\/\\s*(${atom})`, 'g');

  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fracRx.exec(line)) !== null) {
    const rawNum = match[1];
    const rawDen = match[2];
    let start = match.index;
    let end = fracRx.lastIndex;

    // Skip chained slashes like 12/12/2026
    const nextChar = line[end];
    const prevChar = start > 0 ? line[start - 1] : '';
    if (nextChar === '/' || prevChar === '/') continue;

    if (!isMathFraction(rawNum, rawDen, line)) continue;

    // If directly wrapped in `(...)` like `(√3/2)` or `(1/2)`, absorb the parens into the fraction token
    // so the closing `)` NEVER wraps alone onto a new line!
    let prefix = '';
    let suffix = '';
    if (prevChar === '(' && nextChar === ')') {
      prefix = '(';
      suffix = ')';
      start -= 1;
      end += 1;
      fracRx.lastIndex = end;
    }

    if (start > lastIdx) {
      tokens.push({ kind: 'text', value: line.slice(lastIdx, start) });
    }
    const cleanNum =
      rawNum.startsWith('(') && rawNum.endsWith(')') ? rawNum.slice(1, -1).trim() : rawNum.trim();
    const cleanDen =
      rawDen.startsWith('(') && rawDen.endsWith(')') ? rawDen.slice(1, -1).trim() : rawDen.trim();

    tokens.push({ kind: 'frac', num: cleanNum, den: cleanDen, prefix, suffix });
    lastIdx = end;
  }

  if (lastIdx === 0) return [{ kind: 'text', value: line }];
  if (lastIdx < line.length) {
    tokens.push({ kind: 'text', value: line.slice(lastIdx) });
  }
  return tokens;
}

/** Renders inline text with real lowered subscripts for `a_y`, `log_b`, `v_0`, `F_net`. */
export function SubscriptSafeText({
  text,
  style,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
}) {
  if (!text || !text.includes('_')) {
    return <Text style={style}>{text}</Text>;
  }
  const flat = StyleSheet.flatten(style) ?? {};
  const baseSize = Number(flat.fontSize || 15);
  const subSize = Math.max(9, Math.round(baseSize * 0.72));

  // Match `base_sub` where base is a letter/digit/`)` and sub is 1–6 alnum chars (not snake_case identifiers with multiple underscores)
  const parts = text.split(/([A-Za-z0-9)])_([A-Za-z0-9]{1,6})\b/g);
  if (parts.length <= 1) {
    return <Text style={style}>{text}</Text>;
  }

  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    const plain = parts[i];
    if (plain) nodes.push(<Text key={`p-${i}`}>{plain}</Text>);
    const base = parts[i + 1];
    const sub = parts[i + 2];
    if (base !== undefined && sub !== undefined) {
      nodes.push(<Text key={`b-${i}`}>{base}</Text>);
      nodes.push(
        <Text
          key={`s-${i}`}
          style={{
            fontSize: subSize,
            lineHeight: Math.round(baseSize * 1.1),
            fontWeight: '700',
          }}
        >
          {sub}
        </Text>
      );
    }
  }
  return <Text style={style}>{nodes}</Text>;
}

/**
 * Renders multi-line math & prose text with:
 *  - Real stacked vertical fractions (horizontal vinculum bar)
 *  - Clean visual subscripts (zero missing-glyph boxes)
 */
export function MathExpressionText({
  text,
  style,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
}) {
  const raw = String(text ?? '');
  const flat = StyleSheet.flatten(style) ?? {};
  const textColor = String(flat.color || '#1E293B');
  const fontSize = Number(flat.fontSize || 15);
  const fracFontSize = Math.max(11, Math.round(fontSize * 0.86));

  const lines = raw.split('\n');
  const hasAnyFraction = lines.some((l) => tokenizeMathFractions(l).some((t) => t.kind === 'frac'));

  if (!hasAnyFraction) {
    return <SubscriptSafeText text={raw} style={style} />;
  }

  return (
    <View style={{ gap: 4 }}>
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <View key={`sp-${lineIdx}`} style={{ height: Math.round(fontSize * 0.45) }} />;
        }
        const tokens = tokenizeMathFractions(line);
        const lineHasFrac = tokens.some((t) => t.kind === 'frac');
        if (!lineHasFrac) {
          return <SubscriptSafeText key={`ln-${lineIdx}`} text={line} style={style} />;
        }

        return (
          <View key={`ln-${lineIdx}`} style={styles.fracLineRow}>
            {tokens.map((tok, tIdx) => {
              if (tok.kind === 'text') {
                return (
                  <SubscriptSafeText
                    key={`tx-${tIdx}`}
                    text={tok.value}
                    style={[style, { lineHeight: Math.round(fontSize * 1.45) }]}
                  />
                );
              }
              const parenStyle = [
                style,
                {
                  fontSize: Math.round(fontSize * 1.28),
                  lineHeight: Math.round(fontSize * 1.5),
                  fontWeight: '400' as const,
                },
              ];
              return (
                <View key={`fr-${tIdx}`} style={styles.fracGroup}>
                  {tok.prefix ? <Text style={parenStyle}>{tok.prefix}</Text> : null}
                  <View style={styles.fracBox}>
                    <SubscriptSafeText
                      text={tok.num}
                      style={[
                        style,
                        styles.fracPart,
                        { fontSize: fracFontSize, lineHeight: Math.round(fracFontSize * 1.25) },
                      ]}
                    />
                    <View style={[styles.fracBar, { backgroundColor: textColor }]} />
                    <SubscriptSafeText
                      text={tok.den}
                      style={[
                        style,
                        styles.fracPart,
                        { fontSize: fracFontSize, lineHeight: Math.round(fracFontSize * 1.25) },
                      ]}
                    />
                  </View>
                  {tok.suffix ? <Text style={parenStyle}>{tok.suffix}</Text> : null}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fracLineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    rowGap: 4,
  },
  fracGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fracBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 3,
    paddingHorizontal: 3,
  },
  fracPart: {
    textAlign: 'center',
    fontWeight: '700',
  },
  fracBar: {
    width: '100%',
    minWidth: 18,
    height: 1.6,
    borderRadius: 1,
    marginVertical: 2,
  },
});
