import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_DIR = resolve(import.meta.dirname, '..');

/**
 * Explicit allowlist for non-money uses of `Number(...)` or `parseFloat(...)`
 * (e.g. pagination counts, ledger sequences, or UI layout numbers).
 */
const NON_MONEY_ALLOWLIST = new Set<string>([
  'src/lib/moneyGuard.test.ts',
]);

const UNSAFE_MONEY_PARSE_RE = /\b(?:Number|parseFloat)\s*\(/;

export function findUnsafeMoneyParses(source: string): number[] {
  const lines = source.split(/\r?\n/);
  const hits: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (line.includes('money-guard-allow')) continue;
    if (UNSAFE_MONEY_PARSE_RE.test(line)) {
      hits.push(i + 1);
    }
  }
  return hits;
}

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('money-handling guard', () => {
  it('flags sample Number() and parseFloat() violations', () => {
    expect(findUnsafeMoneyParses('const x = Number(amount);')).toEqual([1]);
    expect(findUnsafeMoneyParses('const y = parseFloat(fee);')).toEqual([1]);
    expect(findUnsafeMoneyParses('const ok = new Decimal(amount);')).toEqual([]);
    expect(findUnsafeMoneyParses('const page = Number(rawPage); // money-guard-allow')).toEqual([]);
  });

  it('forbids Number() and parseFloat() in non-allowlisted src/ files', () => {
    const root = resolve(SRC_DIR, '..');
    const violations: string[] = [];
    for (const file of collectTsFiles(SRC_DIR)) {
      const rel = relative(root, file).replace(/\\/g, '/');
      if (NON_MONEY_ALLOWLIST.has(rel)) continue;
      const lines = findUnsafeMoneyParses(readFileSync(file, 'utf8'));
      if (lines.length > 0) {
        violations.push(`${rel}:${lines.join(',')}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
