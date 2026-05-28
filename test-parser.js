// Test parser
function parseExpression(s) {
  s = s.trim(); let pos = 0; const len = s.length;
  function peek() { return s[pos]; }
  function consume() { return s[pos++]; }
  function skipWs() { while (pos < len && /\s/.test(s[pos])) pos++; }
  function parseAddSub() {
    let left = parseMulDiv(); skipWs();
    while (pos < len) {
      const op = peek();
      if (op !== '+' && op !== '-') break;
      consume(); skipWs();
      const right = parseMulDiv(); left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  function parseMulDiv() {
    let left = parsePrimary(); skipWs();
    while (pos < len) {
      const op = peek();
      if (op !== '*' && op !== '/') break;
      consume(); skipWs();
      const right = parsePrimary(); if (right === 0) return 0; left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  function parsePrimary() {
    skipWs(); if (pos >= len) return 0;
    if (peek() === '(') { consume(); const val = parseAddSub(); skipWs(); if (peek() === ')') consume(); return val; }
    const start = pos;
    while (pos < len && /[0-9.]/.test(s[pos])) pos++;
    const num = parseFloat(s.substring(start, pos)); return isNaN(num) ? 0 : num;
  }
  return parseAddSub();
}

function safeEvaluateExpression(exprText, vars = {}) {
  const text = String(exprText || '').trim(); if (!text || text === '0') return 0;
  let resolved = text;
  const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
  sortedKeys.forEach(key => {
    const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const val = vars[key];
    const replacement = typeof val === 'number' ? val : (typeof val === 'string' ? '"' + val + '"' : '0');
    resolved = resolved.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), replacement);
  });
  console.log('resolved:', resolved);
  try { return parseExpression(resolved.trim()); } catch { return 0; }
}

const tests = [
  ['CTC*0.4', {CTC: 200000}],
  ['BASIC+HRA', {BASIC: 10000, HRA: 4000}],
  ['(CTC*0.4)-BASIC', {CTC: 200000, BASIC: 50000}],
  ['1000+2000*2', {}],
  ['(1000+2000)*2', {}],
  ['CTC*0.1', {CTC: 15000}],
  ['BASIC*0.5', {BASIC: 8000}],
  ['(CTC*0.4)', {CTC: 200000}],
  ['CTC*0.4+1000', {CTC: 200000}],
  ['(BASIC*0.4)', {BASIC: 50000}],
];
tests.forEach(([expr, vars]) => {
  console.log(expr, '=>', safeEvaluateExpression(expr, vars));
});