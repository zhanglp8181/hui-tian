import { describe, it, expect } from 'vitest';
import { calculate } from '../calculate';

describe('local calculation', () => {
  it.each([
    ['140+560+85+300', 2, '1085.00'],
    ['0.1 + 0.2', 2, '0.30'],
    ['1/3*3', 6, '1.000000'],
    ['200*(1-15%)', 2, '170.00'],
    ['13.65*1.06', 2, '14.47'],
    ['-1.005', 2, '-1.01'],
    ['1/-2', 0, '-1'],
    ['(9007199254740993-1)/2', 0, '4503599627370496'],
    ['days(2024-02-28,2024-03-01)', 0, '2'],
    ['days(2025-01-01,2024-12-31)', 0, '-1'],
  ] as const)('computes %s', (input, p, want) => expect(calculate(input, p)).toBe(want));
  it.each([
    '',
    '1/0',
    '1/(-2+2)',
    '2e6',
    '2+',
    'a()',
    '1 2',
    '100元+1美元',
    '0.000000001',
    '1'.repeat(20),
    '10+'.repeat(65) + '1',
    'days(2025-02-29,2025-03-01)',
    '1;alert()',
    '(1',
    '1+2)',
    '5**2',
  ])('rejects %s', expr => expect(() => calculate(expr)).toThrow());
});
