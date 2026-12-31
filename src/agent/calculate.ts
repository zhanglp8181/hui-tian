import type { AgentTool } from './tools';

// Keep fractions exact until the requested final rounding. No executable input or locale-dependent parsing.
type Fraction = { n: bigint; d: bigint };
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid or out-of-range calculation');
}

function day(value: string): number {
  check(/^\d{4}-\d\d-\d\d$/.test(value));
  const ms = Date.parse(value + 'T00:00:00Z');
  check(Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value);
  return ms / 86400000;
}

export function calculate(expression: string, places = 2): string {
  check(
    typeof expression === 'string' &&
      expression.length <= 512 &&
      Number.isInteger(places) &&
      places >= 0 &&
      places <= 8,
  );
  const dates = /^days\((\d{4}-\d\d-\d\d),\s*(\d{4}-\d\d-\d\d)\)$/.exec(expression.trim());
  if (dates) return String(day(dates[2]) - day(dates[1]));
  const tokens = expression.match(/\d+(?:\.\d+)?|[^\s]/gu) ?? [];
  check(tokens.length <= 128);
  let i = 0;
  function atom(depth: number): Fraction {
    check(depth < 12);
    const neg = tokens[i] === '-';
    if (neg) i++;
    let value: Fraction;
    if (tokens[i] === '(') {
      i++;
      value = sum(depth + 1);
      check(tokens[i++] === ')');
    } else {
      const token = tokens[i++];
      check(/^\d{1,18}(?:\.\d{1,8})?$/.test(token));
      value = { n: BigInt(token.replace('.', '')), d: 10n ** BigInt(token.split('.')[1]?.length ?? 0) };
    }
    if (tokens[i] === '%') {
      value.d *= 100n;
      i++;
    }
    if (neg) value.n = -value.n;
    return value;
  }
  function product(depth: number) {
    const a = atom(depth);
    while (tokens[i] === '*' || tokens[i] === '/') {
      const divide = tokens[i++] === '/';
      const b = atom(depth);
      a.n *= divide ? b.d : b.n;
      a.d *= divide ? b.n : b.d;
      check(a.d !== 0n);
    }
    return a;
  }
  function sum(depth: number): Fraction {
    const a = product(depth);
    while (tokens[i] === '+' || tokens[i] === '-') {
      const sign = tokens[i++] === '+' ? 1n : -1n;
      const b = product(depth);
      a.n = a.n * b.d + sign * b.n * a.d;
      a.d *= b.d;
    }
    return a;
  }
  const { n, d } = sum(0);
  check(i === tokens.length);
  const abs = (x: bigint) => (x < 0n ? -x : x);
  const rounded = (abs(n) * 10n ** BigInt(places) * 2n + abs(d)) / (2n * abs(d));
  const digits = rounded.toString().padStart(places + 1, '0');
  check(digits.length <= 18 + places);
  return (
    (n < 0n !== d < 0n && rounded !== 0n ? '-' : '') +
    (places ? digits.slice(0, -places) + '.' + digits.slice(-places) : digits)
  );
}

export const CALCULATE: AgentTool = {
  name: 'calculate',
  source: 'agent',
  group: 'reading',
  description:
    'Exact + - * / ( ) and postfix % or days(YYYY-MM-DD,YYYY-MM-DD). One unit. Round once, half away from zero.',
  parameters: {
    type: 'object',
    properties: { expression: { type: 'string' }, places: { type: 'integer', minimum: 0, maximum: 8 } },
    required: ['expression'],
    additionalProperties: false,
  },
};
