/**
 * Math & Science Spoken Pronunciation Filter for Molly.
 * Transforms algebraic formulas, symbols and notations into natural spoken English
 * so Molly sounds like an actual human teacher instead of reading raw glyphs.
 */
export function formatSpeechForMath(raw: string): string {
  if (!raw) return '';

  let s = raw;

  // 1. Specific multi-part scientific units (must run before generic powers)
  s = s.replace(/\bm\/s²\b|\bm\/s\^2\b|m\/s²|m\/s\^2/g, 'meters per second squared');
  s = s.replace(/\bm\/s\b|m\/s/g, 'meters per second');
  s = s.replace(/\b(\d+)\s*Ω\b/g, '$1 ohms');
  s = s.replace(/Ω/g, ' ohms');

  // 2. Fractions: a/b (e.g. 1/2 -> 1 over 2)
  s = s.replace(/\b(\d+)\/(\d+)\b/g, '$1 over $2');

  // 3. Parentheses product: (x + 2)(x + 3) -> "the quantity x plus 2, times the quantity x plus 3"
  s = s.replace(/\(([^)]+)\)\(([^)]+)\)/g, 'the quantity $1, times the quantity $2');

  // 4. Powers and superscripts
  s = s.replace(/x\^2|x²/g, 'x squared');
  s = s.replace(/x\^3|x³/g, 'x cubed');
  s = s.replace(/y\^2|y²/g, 'y squared');
  s = s.replace(/y\^3|y³/g, 'y cubed');
  s = s.replace(/([a-zA-Z0-9])\^2/g, '$1 squared');
  s = s.replace(/([a-zA-Z0-9])²/g, '$1 squared');
  s = s.replace(/([a-zA-Z0-9])\^3/g, '$1 cubed');
  s = s.replace(/([a-zA-Z0-9])³/g, '$1 cubed');
  s = s.replace(/([a-zA-Z0-9])\^([0-9]+)/g, '$1 to the power of $2');

  // 5. Common math symbols
  s = s.replace(/√\s*([a-zA-Z0-9]+)/g, 'the square root of $1');
  s = s.replace(/√/g, 'square root of ');
  s = s.replace(/±/g, 'plus or minus ');
  s = s.replace(/≠/g, ' is not equal to ');
  s = s.replace(/≤/g, ' is less than or equal to ');
  s = s.replace(/≥/g, ' is greater than or equal to ');
  s = s.replace(/×/g, ' times ');
  s = s.replace(/÷/g, ' divided by ');
  s = s.replace(/→/g, ' leads to ');
  s = s.replace(/Δ([a-zA-Z])/g, 'change in $1');

  // 6. Greek letters
  s = s.replace(/π/g, ' pi ');
  s = s.replace(/θ/g, ' theta ');
  s = s.replace(/λ/g, ' lambda ');

  // Clean double spaces
  return s.replace(/\s+/g, ' ').trim();
}
