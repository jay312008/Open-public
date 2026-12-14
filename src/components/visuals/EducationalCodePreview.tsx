import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

export interface CodePreviewSpec {
  language: 'html' | 'python';
  title?: string;
  code: string;
  expectedOutput?: string;
  explanation?: string;
}

/**
 * Safe, deterministic Python micro-sandbox (zero arbitrary JS eval!).
 * Supports basic student Python: variable assignment, arithmetic, strings, f-strings,
 * print(...), simple for-range loops, and len()/sum()/max()/min() — ideal for O/A-Level CS.
 */
export function runSafePythonPreview(source: string): {
  output: string[];
  trace: string[];
  supported: boolean;
} {
  const vars: Record<string, string | number | (string | number)[]> = {};
  const output: string[] = [];
  const trace: string[] = [];

  const evalAtom = (exprRaw: string): string | number => {
    const e = exprRaw.trim();
    if ((e.startsWith('"') && e.endsWith('"')) || (e.startsWith("'") && e.endsWith("'"))) {
      return e.slice(1, -1);
    }
    if ((e.startsWith('f"') && e.endsWith('"')) || (e.startsWith("f'") && e.endsWith("'"))) {
      return e.slice(2, -1).replace(/\{([^}]+)\}/g, (_, inner) => String(evalExpr(inner)));
    }
    if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e);
    if (e in vars && !Array.isArray(vars[e])) return vars[e] as string | number;
    return e;
  };

  const evalExpr = (exprRaw: string): string | number => {
    const e = exprRaw.trim();
    // Handle len(x), sum(x), max(x), min(x)
    const fnMatch = e.match(/^(len|sum|max|min)\((.+)\)$/);
    if (fnMatch) {
      const fn = fnMatch[1];
      const arg = fnMatch[2].trim();
      const val = vars[arg];
      if (Array.isArray(val)) {
        const nums = val.map(Number).filter((n) => !Number.isNaN(n));
        if (fn === 'len') return val.length;
        if (fn === 'sum') return nums.reduce((a, b) => a + b, 0);
        if (fn === 'max') return Math.max(...nums);
        if (fn === 'min') return Math.min(...nums);
      } else if (typeof val === 'string' && fn === 'len') {
        return val.length;
      }
    }

    // Simple binary arithmetic: a op b
    const binMatch = e.match(/^([A-Za-z0-9_."' ]+?)\s*(\*\*|\/\/|[+\-*/%])\s*([A-Za-z0-9_."' ]+)$/);
    if (binMatch) {
      const left = evalAtom(binMatch[1]);
      const op = binMatch[2];
      const right = evalAtom(binMatch[3]);
      if (op === '+' && (typeof left === 'string' || typeof right === 'string')) {
        return `${left}${right}`;
      }
      const a = Number(left);
      const b = Number(right);
      if (!Number.isNaN(a) && !Number.isNaN(b)) {
        if (op === '+') return a + b;
        if (op === '-') return a - b;
        if (op === '*') return a * b;
        if (op === '/') return b !== 0 ? Number((a / b).toFixed(4)) : 0;
        if (op === '//') return b !== 0 ? Math.floor(a / b) : 0;
        if (op === '%') return b !== 0 ? a % b : 0;
        if (op === '**') return Math.pow(a, b);
      }
    }
    return evalAtom(e);
  };

  const splitArgs = (argStr: string): string[] => {
    const args: string[] = [];
    let cur = '';
    let inQuote: string | null = null;
    for (let i = 0; i < argStr.length; i++) {
      const ch = argStr[i];
      if ((ch === '"' || ch === "'") && argStr[i - 1] !== '\\') {
        inQuote = inQuote === ch ? null : inQuote ? inQuote : ch;
        cur += ch;
      } else if (ch === ',' && !inQuote) {
        args.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) args.push(cur.trim());
    return args;
  };

  const lines = source.split('\n');
  for (let i = 0; i < lines.length && output.length < 40; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;

    // Simple for loop: for x in range(n):
    const forMatch = line.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\(([^)]+)\)\s*:$/);
    if (forMatch) {
      const varName = forMatch[1];
      const rangeArgs = splitArgs(forMatch[2]).map((a) => Number(evalExpr(a)));
      const start = rangeArgs.length >= 2 ? rangeArgs[0] : 0;
      const stop = rangeArgs.length >= 2 ? rangeArgs[1] : rangeArgs[0] || 0;
      const step = rangeArgs.length >= 3 ? rangeArgs[2] : 1;
      const bodyLines: string[] = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || !lines[i + 1].trim())) {
        i++;
        if (lines[i].trim()) bodyLines.push(lines[i].trim());
      }
      const safeCap = Math.min(stop, start + 25);
      for (let v = start; step > 0 ? v < safeCap : v > safeCap; v += step || 1) {
        vars[varName] = v;
        for (const bl of bodyLines) {
          const pm = bl.match(/^print\((.*)\)$/);
          if (pm) {
            const printed = splitArgs(pm[1]).map((a) => String(evalExpr(a))).join(' ');
            output.push(printed);
          }
        }
      }
      trace.push(`Loop ran ${varName} from ${start} to ${safeCap - 1}`);
      continue;
    }

    // print(...)
    const printMatch = line.match(/^print\((.*)\)$/);
    if (printMatch) {
      const rendered = splitArgs(printMatch[1]).map((a) => String(evalExpr(a))).join(' ');
      output.push(rendered);
      trace.push(`print() displayed: ${rendered}`);
      continue;
    }

    // List assignment: nums = [1, 2, 3]
    const listMatch = line.match(/^([A-Za-z_]\w*)\s*=\s*\[(.*)\]$/);
    if (listMatch) {
      const items = splitArgs(listMatch[2]).map((a) => evalAtom(a));
      vars[listMatch[1]] = items;
      trace.push(`Stored list ${listMatch[1]} = [${items.join(', ')}]`);
      continue;
    }

    // Variable assignment: name = "Wisdom"
    const assignMatch = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (assignMatch) {
      const val = evalExpr(assignMatch[2]);
      vars[assignMatch[1]] = val;
      trace.push(`Set ${assignMatch[1]} = ${JSON.stringify(val)}`);
    }
  }

  return { output, trace, supported: output.length > 0 || trace.length > 0 };
}

/**
 * Lightweight safe HTML element extractor for native mobile rendering (no unsafe scripts).
 */
function parseSimpleHtmlBlocks(html: string): { tag: string; text: string }[] {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  const blocks: { tag: string; text: string }[] = [];
  const re = /<(h1|h2|h3|p|button|li|a|title)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    const tag = m[1].toLowerCase();
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (text) blocks.push({ tag, text });
  }
  return blocks;
}

export function EducationalCodePreview({ spec }: { spec: CodePreviewSpec }) {
  const { colors, isDark } = useTheme();
  const [tab, setTab] = useState<'code' | 'preview'>('code');
  const [editableCode, setEditableCode] = useState(spec.code);

  const pythonResult = useMemo(
    () => (spec.language === 'python' ? runSafePythonPreview(editableCode) : null),
    [spec.language, editableCode]
  );

  const nativeHtmlBlocks = useMemo(
    () => (spec.language === 'html' ? parseSimpleHtmlBlocks(editableCode) : []),
    [spec.language, editableCode]
  );

  const safeIframeHtml = useMemo(() => {
    if (spec.language !== 'html') return '';
    // Strip any <script> tags so preview is strictly sandboxed
    const noScripts = editableCode.replace(/<script[\s\S]*?<\/script>/gi, '');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:12px;margin:0;color:#1e293b;background:#ffffff;line-height:1.5;}h1{font-size:20px;margin:0 0 8px;}h2{font-size:17px;margin:0 0 6px;}p{margin:0 0 8px;font-size:14px;}button{background:#F07867;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer;}</style></head><body>${noScripts}</body></html>`;
  }, [spec.language, editableCode]);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Top Bar: Title + [Code] [Preview] Switcher */}
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <View style={styles.titleWrap}>
          <Ionicons
            name={spec.language === 'html' ? 'globe-outline' : 'terminal-outline'}
            size={15}
            color={spec.language === 'html' ? '#2563EB' : '#16A34A'}
          />
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {spec.title || (spec.language === 'html' ? 'HTML Live Preview' : 'Python Output Sandbox')}
          </Text>
        </View>

        <View style={[styles.segWrap, { backgroundColor: colors.surfaceMuted }]}>
          <AnimatedPressable
            onPress={() => setTab('code')}
            style={[styles.segBtn, tab === 'code' && { backgroundColor: colors.coral }]}
          >
            <Text style={[styles.segText, { color: tab === 'code' ? '#FFFFFF' : colors.textSecondary }]}>
              Code
            </Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setTab('preview')}
            style={[styles.segBtn, tab === 'preview' && { backgroundColor: colors.brandGreen }]}
          >
            <Text style={[styles.segText, { color: tab === 'preview' ? '#FFFFFF' : colors.textSecondary }]}>
              Preview
            </Text>
          </AnimatedPressable>
        </View>
      </View>

      {/* CODE TAB (Editable!) */}
      {tab === 'code' && (
        <View style={[styles.codePane, { backgroundColor: isDark ? '#0F172A' : '#1E293B' }]}>
          <TextInput
            value={editableCode}
            onChangeText={setEditableCode}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.codeInput}
          />
          <Text style={styles.codeHint}>
            Editable · Tap Preview to see live {spec.language === 'html' ? 'webpage' : 'output'}
          </Text>
        </View>
      )}

      {/* PREVIEW TAB */}
      {tab === 'preview' && spec.language === 'html' && (
        <View style={styles.previewPane}>
          {Platform.OS === 'web' ? (
            // Sandboxed iframe with empty sandbox attribute (blocks scripts & parent access)
            React.createElement('iframe', {
              title: spec.title || 'HTML Preview',
              srcDoc: safeIframeHtml,
              sandbox: '',
              style: {
                width: '100%',
                height: 190,
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                backgroundColor: '#FFFFFF',
              },
            })
          ) : (
            <View style={styles.nativeHtmlCard}>
              {nativeHtmlBlocks.length === 0 ? (
                <Text style={{ color: '#64748B', fontSize: 13 }}>
                  Rendered HTML preview ready.
                </Text>
              ) : (
                nativeHtmlBlocks.map((b, i) => {
                  if (b.tag === 'title') {
                    return (
                      <View key={i} style={styles.browserBar}>
                        <Ionicons name="lock-closed" size={11} color="#64748B" />
                        <Text style={styles.browserTitle}>{b.text}</Text>
                      </View>
                    );
                  }
                  if (b.tag === 'h1') return <Text key={i} style={styles.h1}>{b.text}</Text>;
                  if (b.tag === 'h2' || b.tag === 'h3') return <Text key={i} style={styles.h2}>{b.text}</Text>;
                  if (b.tag === 'button') {
                    return (
                      <View key={i} style={styles.htmlBtn}>
                        <Text style={styles.htmlBtnText}>{b.text}</Text>
                      </View>
                    );
                  }
                  if (b.tag === 'li') return <Text key={i} style={styles.p}>• {b.text}</Text>;
                  return <Text key={i} style={styles.p}>{b.text}</Text>;
                })
              )}
            </View>
          )}
        </View>
      )}

      {tab === 'preview' && spec.language === 'python' && (
        <View style={styles.previewPane}>
          <View style={styles.terminalBox}>
            <Text style={styles.terminalTag}>PYTHON OUTPUT</Text>
            {(pythonResult?.output.length
              ? pythonResult.output
              : spec.expectedOutput
                ? [spec.expectedOutput]
                : ['(No print output produced)']
            ).map((line, i) => (
              <Text key={i} style={styles.terminalLine}>
                &gt; {line}
              </Text>
            ))}
          </View>
          {pythonResult && pythonResult.trace.length > 0 && (
            <View style={[styles.traceBox, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.traceTag, { color: colors.textSecondary }]}>HOW IT RAN</Text>
              {pythonResult.trace.slice(0, 5).map((t, i) => (
                <Text key={i} style={[styles.traceLine, { color: colors.text }]}>
                  {i + 1}. {t}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      {spec.explanation && (
        <Text style={[styles.explain, { color: colors.textSecondary }]}>{spec.explanation}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  title: { fontSize: 13, fontWeight: '800', flex: 1 },
  segWrap: { flexDirection: 'row', borderRadius: 99, padding: 2, gap: 2 },
  segBtn: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 99 },
  segText: { fontSize: 11.5, fontWeight: '800' },
  codePane: { padding: 12, gap: 6 },
  codeInput: {
    color: '#E2E8F0',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12.5,
    lineHeight: 19,
    minHeight: 72,
  },
  codeHint: { color: '#94A3B8', fontSize: 10.5, fontWeight: '600' },
  previewPane: { padding: 12, gap: 8 },
  nativeHtmlCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 6,
  },
  browserBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 2,
  },
  browserTitle: { fontSize: 11.5, color: '#475569', fontWeight: '700' },
  h1: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  h2: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  p: { fontSize: 14, color: '#334155', lineHeight: 20 },
  htmlBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#F07867',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  htmlBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  terminalBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 11,
    gap: 4,
  },
  terminalTag: { color: '#4ADE80', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  terminalLine: {
    color: '#F8FAFC',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
  traceBox: { borderRadius: 10, padding: 10, gap: 3 },
  traceTag: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  traceLine: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
  explain: { fontSize: 12, lineHeight: 17, paddingHorizontal: 12, paddingBottom: 10 },
});
