import React from 'react';
import { MathExpressionText } from './MathExpressionText';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { HorizontalScrollHint } from './HorizontalScrollHint';

export type MatrixBracketStyle = 'square' | 'round' | 'det';

export interface ParsedMatrix {
  kind: 'matrix';
  bracket: MatrixBracketStyle;
  rows: string[][];
}

export interface ParsedTextChunk {
  kind: 'text';
  value: string;
}

export type MathSegment = ParsedMatrix | ParsedTextChunk;

const MATRIX_REGEX =
  /\\begin\{([bpvV]?matrix)\}([\s\S]*?)\\end\{\1\}|\[\[\s*([^\[\]]+(?:\]\s*,\s*\[\s*[^\[\]]+)*)\s*\]\]/g;

export function hasMatrixSyntax(text: string): boolean {
  if (!text) return false;
  MATRIX_REGEX.lastIndex = 0;
  return MATRIX_REGEX.test(text);
}

/**
 * Parses a math expression containing LaTeX matrices (\begin{bmatrix}...\end{bmatrix},
 * \begin{pmatrix}...\end{pmatrix}, \begin{vmatrix}...\end{vmatrix}) or structured
 * nested-bracket matrices ([[1, 3, 1], [1, 0, 0]]) into an ordered sequence of
 * text segments and 2D matrix grids.
 */
export function parseMathWithMatrices(input: string): MathSegment[] {
  if (!input) return [];
  const segments: MathSegment[] = [];
  MATRIX_REGEX.lastIndex = 0;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = MATRIX_REGEX.exec(input)) !== null) {
    if (match.index > lastIdx) {
      const before = input.slice(lastIdx, match.index);
      if (before.trim()) {
        segments.push({ kind: 'text', value: before.trim() });
      }
    }

    const envName = match[1];
    const latexBody = match[2];
    const bracketBody = match[3];

    if (envName && latexBody !== undefined) {
      const bracket: MatrixBracketStyle =
        envName === 'pmatrix'
          ? 'round'
          : envName === 'vmatrix' || envName === 'Vmatrix'
            ? 'det'
            : 'square';
      const rows = latexBody
        .trim()
        .split(/\\\\|\n/)
        .map((r) =>
          r
            .trim()
            .split('&')
            .map((cell) => cell.trim())
            .filter((cell) => cell.length > 0)
        )
        .filter((r) => r.length > 0);
      if (rows.length > 0) {
        segments.push({ kind: 'matrix', bracket, rows });
      }
    } else if (bracketBody !== undefined) {
      const rawRows = bracketBody.split(/\]\s*,\s*\[/);
      const rows = rawRows
        .map((r) =>
          r
            .split(/,|;/)
            .map((cell) => cell.trim())
            .filter((cell) => cell.length > 0)
        )
        .filter((r) => r.length > 0);
      if (rows.length > 0) {
        segments.push({ kind: 'matrix', bracket: 'square', rows });
      }
    }

    lastIdx = MATRIX_REGEX.lastIndex;
  }

  if (lastIdx < input.length) {
    const tail = input.slice(lastIdx).trim();
    if (tail) {
      segments.push({ kind: 'text', value: tail });
    }
  }

  return segments;
}

function MatrixGrid({
  matrix,
  textColor,
  bracketColor,
  fontSize,
}: {
  matrix: ParsedMatrix;
  textColor: string;
  bracketColor: string;
  fontSize: number;
}) {
  const colCount = Math.max(...matrix.rows.map((r) => r.length), 1);
  const isRound = matrix.bracket === 'round';
  const isDet = matrix.bracket === 'det';

  return (
    <View style={styles.matrixWrap}>
      {/* Left Bracket */}
      <View
        style={[
          styles.leftBracket,
          {
            borderColor: bracketColor,
            borderTopWidth: isDet ? 0 : 2,
            borderBottomWidth: isDet ? 0 : 2,
            borderLeftWidth: 2,
            width: isDet ? 4 : isRound ? 9 : 7,
            borderTopLeftRadius: isRound ? 12 : 0,
            borderBottomLeftRadius: isRound ? 12 : 0,
          },
        ]}
      />

      {/* Aligned Rows & Columns */}
      <View style={styles.grid}>
        {matrix.rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.row}>
            {Array.from({ length: colCount }).map((_, cIdx) => (
              <Text
                key={cIdx}
                style={[
                  styles.cell,
                  {
                    color: textColor,
                    fontSize,
                    minWidth: Math.max(26, fontSize * 1.8),
                  },
                ]}
              >
                {row[cIdx] ?? ''}
              </Text>
            ))}
          </View>
        ))}
      </View>

      {/* Right Bracket */}
      <View
        style={[
          styles.rightBracket,
          {
            borderColor: bracketColor,
            borderTopWidth: isDet ? 0 : 2,
            borderBottomWidth: isDet ? 0 : 2,
            borderRightWidth: 2,
            width: isDet ? 4 : isRound ? 9 : 7,
            borderTopRightRadius: isRound ? 12 : 0,
            borderBottomRightRadius: isRound ? 12 : 0,
          },
        ]}
      />
    </View>
  );
}

/**
 * Renders any text that may contain 2D matrices with true vertical brackets and
 * aligned rows & columns. Falls back to standard <Text> when no matrix is present.
 */
export function MathTextWithMatrices({
  text,
  style,
  bracketColor,
  fadeColor,
}: {
  text: string;
  style?: TextStyle | (TextStyle | undefined | false)[];
  bracketColor?: string;
  fadeColor?: string;
}) {
  if (!hasMatrixSyntax(text)) {
    return <MathExpressionText text={text} style={style} />;
  }

  const flatStyle = StyleSheet.flatten(style) || {};
  const textColor = String(flatStyle.color || '#1E293B');
  const fontSize = Number(flatStyle.fontSize || 15);
  const resolvedBracket = bracketColor || textColor;
  const segments = parseMathWithMatrices(text);

  return (
    <HorizontalScrollHint
      fadeColor={fadeColor}
      hintColor={resolvedBracket}
      contentContainerStyle={styles.equationRow}
    >
      {segments.map((seg, idx) =>
        seg.kind === 'matrix' ? (
          <MatrixGrid
            key={`m-${idx}`}
            matrix={seg}
            textColor={textColor}
            bracketColor={resolvedBracket}
            fontSize={fontSize}
          />
        ) : (
          <Text
            key={`t-${idx}`}
            style={[
              style,
              {
                fontWeight: flatStyle.fontWeight || '700',
                flexShrink: 0,
              },
            ]}
          >
            {seg.value}
          </Text>
        )
      )}
    </HorizontalScrollHint>
  );
}

const styles = StyleSheet.create({
  equationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    paddingRight: 8,
  },
  matrixWrap: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 2,
  },
  leftBracket: {
    alignSelf: 'stretch',
    marginRight: 2,
  },
  rightBracket: {
    alignSelf: 'stretch',
    marginLeft: 2,
  },
  grid: {
    paddingVertical: 4,
    paddingHorizontal: 4,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 10,
  },
  cell: {
    textAlign: 'center',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
