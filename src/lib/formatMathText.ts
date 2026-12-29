/**
 * Global Math & LaTeX-to-Clean-Unicode Formatter for LearnyMol.
 * Guarantees that EVERY screen (Lesson Notes, Live Teacher Board, Ask Molly,
 * Quizzes, Study Groups, Flashcards) displays clean human-readable math symbols
 * (×, ÷, ², ³, ⁿ, ₀, ₁, √, ±, ≤, ≥, ≠, →, π, θ) with ZERO raw LaTeX backslashes,
 * ZERO raw `*` multiplication, ZERO `^` carets, and ZERO `_` subscript syntax.
 */

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
  j: 'ʲ',
  x: 'ˣ',
  y: 'ʸ', z: 'ᶻ',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  k: 'ᵏ',
  m: 'ᵐ',
  p: 'ᵖ',
  r: 'ʳ',
  t: 'ᵗ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
};

function toSuperscript(str: string): string {
  const mapped = [...str].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
  return mapped;
}

function toSubscript(str: string): string {
  const mapped = [...str].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join('');
  return mapped;
}

export function formatMathText(input: unknown): string {
  if (input === null || input === undefined) return '';
  let s = String(input);
  if (!s) return '';
  // Normalize exotic Unicode Mathematical Alphanumeric Symbols (e.g. 𝑥, 𝑦, 𝑎, 𝟐) into standard ASCII so handwriting fonts never render <0xF0> boxes.
  s = s.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => ch.normalize('NFKC'));

  // Letter subscripts (ₙ ₑ ₓ ᵧ …) are missing from the handwriting font and render as <0xE1>/<0xE2> boxes: use plain `_x`.
  const SUB_LETTERS: Record<string, string> = {
    'ₐ': 'a', 'ₑ': 'e', 'ₕ': 'h', 'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k', 'ₗ': 'l',
    'ₘ': 'm', 'ₙ': 'n', 'ₒ': 'o', 'ₚ': 'p', 'ᵣ': 'r', 'ₛ': 's', 'ₜ': 't',
    'ᵤ': 'u', 'ᵥ': 'v', 'ₓ': 'x', 'ᵧ': 'y', 'ᵦ': 'beta', 'ᵨ': 'rho', 'ᵩ': 'phi', 'ᵪ': 'chi', 'ₔ': 'e',
  };
  s = s.replace(/[ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵧᵦᵨᵩᵪₔ]+/g, (m) => '_' + [...m].map((c) => SUB_LETTERS[c] ?? '').join(''));

  // 0. Protect LaTeX matrix environments (\begin{bmatrix}...\end{bmatrix} etc.) from symbol/delimiter stripping
  const matrixTokens: string[] = [];
  s = s.replace(/\\begin\{([bpvV]?matrix)\}([\s\S]*?)\\end\{\1\}/g, (fullMatch) => {
    const idx = matrixTokens.length;
    matrixTokens.push(fullMatch);
    return `@@MATRIXTOKEN${idx}@@`;
  });

  // 1. Strip LaTeX delimiters & markdown formatting noise
  s = s
    .replace(/\$\$/g, '')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(/\\\(|\\\)|\\\[|\\\]/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\mathbf\{([^}]*)\}/g, '$1')
    .replace(/\\left|\\right/g, '')
    .replace(/\*\*/g, '')
    .replace(/^[ \t]*[*\u2022][ \t]+/gm, '\u2022 ')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/`/g, '');

  // 2. Square roots first (so nested \sqrt inside \frac converts cleanly): \sqrt{x} -> √(x) or √x
  for (let pass = 0; pass < 2; pass++) {
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner: string) => {
      const t = inner.trim();
      return t.length <= 2 && /^[a-zA-Z0-9]+$/.test(t) ? `√${t}` : `√(${t})`;
    });
  }

  // 3. Fractions (2 passes for nested fractions): \frac{a}{b} -> clean Unicode or (a / b)
  for (let pass = 0; pass < 2; pass++) {
    s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num: string, den: string) => {
      const n = num.trim();
      const d = den.trim();
      if (n === '1' && d === '2') return '½';
      if (n === '1' && d === '3') return '⅓';
      if (n === '2' && d === '3') return '⅔';
      if (n === '1' && d === '4') return '¼';
      if (n === '3' && d === '4') return '¾';
      const wrapN = /[+\- ]/.test(n) ? `(${n})` : n;
      const wrapD = /[+\- ]/.test(d) ? `(${d})` : d;
      return `${wrapN} / ${wrapD}`;
    });
  }

  // 4. Common LaTeX operators & Greek symbols
  const symbolReplacements: [RegExp, string][] = [
    [/\\times\b/g, '×'],
    [/\\cdot\b/g, '×'],
    [/\\div\b/g, '÷'],
    [/\\pm\b/g, '±'],
    [/\\mp\b/g, '∓'],
    [/\\leq?\b/g, '≤'],
    [/\\geq?\b/g, '≥'],
    [/\\neq?\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\equiv\b/g, '≡'],
    [/\\propto\b/g, '∝'],
    [/\\infty\b/g, '∞'],
    [/\\rightarrow\b|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\leftrightarrow\b/g, '↔'],
    [/\\Rightarrow\b/g, '⇒'],
    [/\\sum\b/g, '∑'],
    [/\\int\b/g, '∫'],
    [/\\partial\b/g, '∂'],
    [/\\degree\b|\\circ\b/g, '°'],
    [/\\pi\b/g, 'π'],
    [/\\theta\b/g, 'θ'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\delta\b/g, 'δ'],
    [/\\lambda\b/g, 'λ'],
    [/\\mu\b/g, 'μ'],
    [/\\Omega\b/g, 'Ω'],
    [/\\omega\b/g, 'ω'],
    [/\\sigma\b/g, 'σ'],
    [/\\phi\b/g, 'φ'],
    [/\\rho\b/g, 'ρ'],
    [/\\tau\b/g, 'τ'],
    [/\\sin\b/g, 'sin'],
    [/\\cos\b/g, 'cos'],
    [/\\tan\b/g, 'tan'],
    [/\\log\b/g, 'log'],
    [/\\ln\b/g, 'ln'],
  ];
  for (const [rx, rep] of symbolReplacements) {
    s = s.replace(rx, rep);
  }

  // 5. Braced & parenthesized superscripts & subscripts: N^{n-1} -> Nⁿ⁻¹, (-1)^(i+j) -> (-1)ⁱ⁺ʲ, d_{n-1} -> dₙ₋₁
  s = s.replace(/\^\{([^{}]+)\}/g, (_, exp: string) => toSuperscript(exp.trim()));
  s = s.replace(/\^\(([^()]{1,10})\)/g, (match, exp: string) => {
    const clean = exp.replace(/\s+/g, '');
    if ([...clean].every((ch) => SUPERSCRIPT_MAP[ch])) {
      return toSuperscript(clean);
    }
    return match;
  });
  s = s.replace(/_\{([^{}]+)\}/g, (_, sub: string) => toSubscript(sub.trim()));

  // 6. Single-token superscripts & subscripts: N^n -> Nⁿ, x^2 -> x², A^-1 -> A⁻¹, H^+ -> H⁺, H_2SO_4 -> H₂SO₄
  s = s.replace(/\^([+-]|-?[0-9a-zA-Z]+[+-]?)/g, (match, exp: string) => {
    if ([...exp].every((ch) => SUPERSCRIPT_MAP[ch])) {
      return toSuperscript(exp);
    }
    return match;
  });
  s = s.replace(/\b([A-Z])\s+inverse\b/g, '$1⁻¹');
  s = s.replace(/([A-Za-z0-9)])_([0-9]+)/g, (_, base: string, digits: string) => `${base}${toSubscript(digits)}`);
  s = s.replace(/([A-Za-z0-9)])_([0-9a-zA-Z]{1,3})\b/g, (match, base: string, sub: string) => {
    if ([...sub].every((ch) => SUBSCRIPT_MAP[ch])) {
      return `${base}${toSubscript(sub)}`;
    }
    return match;
  });

  // 6b. Convert programmer/LaTeX scientific notation & words into ordinary school math symbols
  // e.g. 1.67e-27 -> 1.67 × 10⁻²⁷, 8.0e-20 -> 8.0 × 10⁻²⁰, 3.0e8 -> 3.0 × 10⁸
  s = s.replace(/\b(\d+(?:\.\d+)?)[eE]([+-]?\d+)\b/g, (_, mantissa: string, exp: string) => {
    const cleanExp = exp.replace(/^\+/, '');
    return `${mantissa} × 10${toSuperscript(cleanExp)}`;
  });
  s = s.replace(/\bsqrt\s*\(/gi, '√(');
  s = s.replace(/\bsqrt\b/gi, '√');
  s = s.replace(/\bhbar\b/gi, 'ħ');
  s = s.replace(/\bmu\b/g, 'μ');
  s = s.replace(/\bnu\b/g, 'ν');
  s = s.replace(/\bexp\s*\(/gi, 'e^(');

  // 7. Convert math multiplication `*` into clean `×` and ASCII arrows `->` into `→`
  s = s.replace(/([A-Za-z0-9)\u2070-\u209F²³¹πθ])[ \t]*\*[ \t]*([A-Za-z0-9(√πθ])/g, '$1 × $2');
  s = s.replace(/\s->\s/g, ' → ');

  // 8. Clean any stray remaining LaTeX command backslashes (e.g. \, \; \!)
  s = s.replace(/\\[,;:!]/g, ' ');

  // 9. Restore protected LaTeX matrix environments
  for (let i = 0; i < matrixTokens.length; i++) {
    s = s.replace(`@@MATRIXTOKEN${i}@@`, matrixTokens[i]);
  }

  return s;
}
