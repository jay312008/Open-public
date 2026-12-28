import React, { useMemo } from 'react';
import { Platform, StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { formatMathText } from '@/lib/formatMathText';
import { MathExpressionText, SubscriptSafeText, tokenizeMathFractions } from '@/components/MathExpressionText';

/**
 * Lightweight, dependency-free renderer for AI chat/lesson text.
 * Understands the small markdown subset models actually emit:
 *   # headings, **bold**, `inline code`, "* " / "- " / "• " bullets,
 *   "1. " numbered lists, "Step N:" lines, and column vectors written as
 *   consecutive "[a]" / "[b]" lines. Math symbols go through formatMathText.
 */

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'li'; marker: string; text: string }
  | { kind: 'space' };

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace, Menlo, Consolas, monospace' });

/** Collapse "[12]\n[-8]" column vectors into "(12, -8)". */
function collapseColumnVectors(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  const rowRx = /^\s*[`]*\[\s*([^\[\]\n]{1,24}?)\s*\][`]*\s*$/;
  while (i < lines.length) {
    const first = rowRx.exec(lines[i]);
    if (first) {
      const cells = [first[1]];
      let j = i + 1;
      while (j < lines.length) {
        const m = rowRx.exec(lines[j]);
        if (!m) break;
        cells.push(m[1]);
        j++;
      }
      if (cells.length >= 2) {
        out.push(`(${cells.join(', ')})`);
        i = j;
        continue;
      }
    }
    // Inline form: "`[12]`\n`[-8]`" handled above; also "= [12]` ` [-8]" fallback not needed
    out.push(lines[i]);
    i++;
  }
  return out.join('\n');
}

function parseBlocks(raw: string): Block[] {
  const lines = collapseColumnVectors(raw).split('\n');
  const blocks: Block[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (blocks.length && blocks[blocks.length - 1].kind !== 'space') blocks.push({ kind: 'space' });
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(trimmed);
    if (heading) {
      blocks.push({ kind: 'h', text: heading[1] });
      continue;
    }
    const bullet = /^[*\-•]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      blocks.push({ kind: 'li', marker: '•', text: bullet[1] });
      continue;
    }
    const numbered = /^(\d{1,2})[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      blocks.push({ kind: 'li', marker: `${numbered[1]}.`, text: numbered[2] });
      continue;
    }
    if (/^(step\s+\d+|part\s+\d+)\s*[:.\-–]/i.test(trimmed) && trimmed.length < 90) {
      blocks.push({ kind: 'h', text: trimmed.replace(/\*\*/g, '') });
      continue;
    }
    blocks.push({ kind: 'p', text: trimmed });
  }
  while (blocks.length && blocks[blocks.length - 1].kind === 'space') blocks.pop();
  return blocks;
}

interface InlineProps {
  text: string;
  baseStyle: StyleProp<TextStyle>;
  codeBg: string;
  codeColor: string;
  boldColor?: string;
}

/** Splits on **bold** and `code`, rendering stacked vertical fractions & clean subscripts. */
function Inline({ text, baseStyle, codeBg, codeColor }: InlineProps) {
  const formattedFull = formatMathText(text);
  // If this line has no bold/code markdown and contains a real math fraction, render stacked vertical fraction!
  if (!text.includes('**') && !text.includes('`') && tokenizeMathFractions(formattedFull).some((t) => t.kind === 'frac')) {
    return <MathExpressionText text={formattedFull} style={baseStyle} />;
  }

  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter((p) => p !== '');
  return (
    <Text style={baseStyle}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <SubscriptSafeText
              key={idx}
              text={formatMathText(part.slice(2, -2))}
              style={[baseStyle, styles.bold]}
            />
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <Text key={idx} style={[styles.code, { backgroundColor: codeBg, color: codeColor }]}>
              {' '}
              {formatMathText(part.slice(1, -1))}{' '}
            </Text>
          );
        }
        return <SubscriptSafeText key={idx} text={formatMathText(part)} style={baseStyle} />;
      })}
    </Text>
  );
}

interface RichTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  color?: string;
}

export function RichText({ text, style, color }: RichTextProps) {
  const { colors, isDark } = useTheme();
  const blocks = useMemo(() => parseBlocks(String(text ?? '')), [text]);
  const textColor = color ?? colors.text;
  const flat = StyleSheet.flatten(style) ?? {};
  const fontSize = (flat.fontSize as number) ?? 16;
  const lineHeight = (flat.lineHeight as number) ?? Math.round(fontSize * 1.55);
  const base: TextStyle = { ...flat, color: textColor, fontSize, lineHeight };
  const codeBg = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.07)';
  const codeColor = textColor;

  return (
    <View>
      {blocks.map((b, i) => {
        if (b.kind === 'space') return <View key={i} style={{ height: Math.round(fontSize * 0.45) }} />;
        if (b.kind === 'h') {
          return (
            <View
              key={i}
              style={{
                marginTop: i === 0 ? 0 : 10,
                marginBottom: 6,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
                borderLeftWidth: 3.5,
                borderLeftColor: colors.coral,
                backgroundColor: colors.surfaceCoralSoft,
              }}
            >
              <Inline
                text={b.text}
                baseStyle={[base, styles.heading, { color: colors.coral }]}
                codeBg={codeBg}
                codeColor={codeColor}
              />
            </View>
          );
        }
        if (b.kind === 'li') {
          return (
            <View key={i} style={styles.liRow}>
              <Text style={[base, styles.marker, { color: colors.brandGreen }]}>{b.marker}</Text>
              <View style={styles.liBody}>
                <Inline text={b.text} baseStyle={base} codeBg={codeBg} codeColor={codeColor} />
              </View>
            </View>
          );
        }
        return <Inline key={i} text={b.text} baseStyle={base} codeBg={codeBg} codeColor={codeColor} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '800' },
  heading: { fontWeight: '800' },
  code: { fontFamily: MONO, fontWeight: '600' },
  liRow: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 4, marginVertical: 1 },
  marker: { width: 22, fontWeight: '800' },
  liBody: { flex: 1 },
});
