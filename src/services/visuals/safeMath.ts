/** Safe expression evaluator: no eval, no Function. Supports + - * / ^ , parentheses, variables, and a whitelist of functions. */
const FUNCS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil,
  min: Math.min, max: Math.max, pow: Math.pow,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };
type Tok = { t: 'n' | 'id' | 'op' | '(' | ')' | ','; v: string };

function tokenize(src: string): Tok[] {
  if (src.length > 200) throw new Error('Expression too long');
  const s = src.replace(/\s+/g, '').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/−/g, '-').replace(/×/g, '*');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; out.push({ t: 'n', v: s.slice(i, j) }); i = j; }
    else if (/[a-zA-Z_]/.test(c)) { let j = i; while (j < s.length && /[a-zA-Z_0-9]/.test(s[j])) j++; out.push({ t: 'id', v: s.slice(i, j) }); i = j; }
    else if ('+-*/^'.includes(c)) { out.push({ t: 'op', v: c }); i++; }
    else if (c === '(' || c === ')' || c === ',') { out.push({ t: c as any, v: c }); i++; }
    else throw new Error(`Illegal character "${c}"`);
  }
  // implicit multiplication: 2x, 2(x), )(, x(  (not function calls)
  const res: Tok[] = [];
  for (let k = 0; k < out.length; k++) {
    const a = out[k - 1], b = out[k];
    if (a && ((a.t === 'n' || a.t === ')' || (a.t === 'id' && !(b.t === '(' && FUNCS[a.v]))) ) && (b.t === 'id' || b.t === '(' || b.t === 'n') && !(a.t === 'id' && FUNCS[a.v] && b.t === '(')) {
      if (!(a.t === 'n' && b.t === 'n')) res.push({ t: 'op', v: '*' });
    }
    res.push(b);
  }
  return res;
}

export function evaluate(expr: string, vars: Record<string, number> = {}): number {
  const toks = tokenize(expr);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  function parseExpr(): number {
    let v = parseTerm();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) { const o = next().v; const r = parseTerm(); v = o === '+' ? v + r : v - r; }
    return v;
  }
  function parseTerm(): number {
    let v = parseUnary();
    while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) { const o = next().v; const r = parseUnary(); v = o === '*' ? v * r : v / r; }
    return v;
  }
  function parseUnary(): number {
    if (peek() && peek().t === 'op' && (peek().v === '-' || peek().v === '+')) { const o = next().v; const v = parseUnary(); return o === '-' ? -v : v; }
    return parsePow();
  }
  function parsePow(): number {
    const b = parseAtom();
    if (peek() && peek().t === 'op' && peek().v === '^') { next(); return Math.pow(b, parseUnary()); }
    return b;
  }
  function parseAtom(): number {
    const t = next();
    if (!t) throw new Error('Unexpected end');
    if (t.t === 'n') { const n = Number(t.v); if (!isFinite(n)) throw new Error('Bad number'); return n; }
    if (t.t === '(') { const v = parseExpr(); if (next()?.t !== ')') throw new Error('Missing )'); return v; }
    if (t.t === 'id') {
      const name = t.v.toLowerCase();
      if (peek()?.t === "(" && Object.prototype.hasOwnProperty.call(FUNCS, name)) {
        next(); const args: number[] = [];
        if (peek()?.t !== ')') { do { args.push(parseExpr()); } while (peek()?.t === ',' && next()); }
        if (next()?.t !== ')') throw new Error('Missing )');
        return FUNCS[name](...args);
      }
      if (Object.prototype.hasOwnProperty.call(vars, t.v)) return vars[t.v];
      if (Object.prototype.hasOwnProperty.call(CONSTS, name)) return CONSTS[name];
      throw new Error(`Unknown symbol "${t.v}"`);
    }
    throw new Error(`Unexpected "${t.v}"`);
  }
  const v = parseExpr();
  if (p < toks.length) throw new Error(`Unexpected "${toks[p].v}"`);
  return v;
}

export function isValidExpression(expr: string, vars: string[] = ['x']): boolean {
  try { const o: Record<string, number> = {}; vars.forEach((k) => (o[k] = 1)); evaluate(expr, o); return true; } catch { return false; }
}
