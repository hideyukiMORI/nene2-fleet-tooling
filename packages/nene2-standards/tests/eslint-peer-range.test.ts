/**
 * ESLint 10 の受け入れ（#548）— 同梱プラグインの peer が ESLint 10 を許しているか。
 *
 * 🔴 例外は `eslint-plugin-jsx-a11y` の1本だけ。6.10.2 の peer は `^9` で止まっているが、
 * ESLint 10 の上で動く（docs/publish.md の 2.5.0 の節に実測）。利用側は `overrides` で
 * その peer だけを読み替える。**期限は 2027-03-31**（#549）。
 *
 * このテストが落ちるのは2通りで、どちらも手を入れる合図:
 * - 例外が増えた ⇒ 別のプラグインが ESLint 10 を拒んでいる。`overrides` の案内が足りなくなる
 * - 例外が消えた ⇒ 上流が対応版を出した。floor を上げ、`overrides` の案内と #549 を畳む
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkgDir = new URL('../', import.meta.url);
const rootDir = new URL('../../../', import.meta.url);

const manifest = JSON.parse(readFileSync(new URL('package.json', pkgDir), 'utf8')) as {
  dependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
};

/** 依存の実体を引く。ワークスペース配下に入れ子で入る版が優先（npm の解決順と同じ）。 */
const installed = (name: string) => {
  for (const base of [pkgDir, rootDir]) {
    const url = new URL(`node_modules/${name}/package.json`, base);
    if (existsSync(url)) {
      return JSON.parse(readFileSync(url, 'utf8')) as {
        version: string;
        peerDependencies?: Record<string, string>;
      };
    }
  }
  return null;
};

/**
 * range が ESLint 10 を許すか。依存を増やさないので手で解く。
 * 読める形は `*`・`^N…`・`>=N…` を `||` でつないだものだけ。読めない形は例外を投げる（緑に数えない）。
 */
const allowsEslint10 = (range: string) =>
  range.split('||').some((part) => {
    const p = part.trim();
    if (p === '*') return true;
    const caret = /^\^(\d+)(\.\d+){0,2}(-\S+)?$/.exec(p);
    if (caret) return Number(caret[1]) === 10;
    const gte = /^>=\s*(\d+)(\.\d+){0,2}$/.exec(p);
    if (gte) return Number(gte[1]) <= 10;
    throw new Error(`読めない peer range: "${range}"`);
  });

describe('同梱プラグインの peer は ESLint 10 を許す（#548）', () => {
  const rows = Object.keys(manifest.dependencies).map((name) => ({ name, pkg: installed(name) }));

  it('依存はすべて入っている（入っていないものを緑に数えない）', () => {
    expect(rows.filter((r) => r.pkg === null).map((r) => r.name)).toEqual([]);
  });

  it('ESLint を peer に持つ依存が、検査の対象に入っている（陽性対照）', () => {
    const withPeer = rows.filter((r) => r.pkg?.peerDependencies?.eslint !== undefined);
    expect(withPeer.map((r) => r.name)).toContain('typescript-eslint');
    expect(withPeer.map((r) => r.name)).toContain('eslint-plugin-jsx-a11y');
  });

  it('🔴 ESLint 10 を拒むのは eslint-plugin-jsx-a11y だけ', () => {
    const refusing = rows
      .filter((r) => {
        const range = r.pkg?.peerDependencies?.eslint;
        return range !== undefined && !allowsEslint10(range);
      })
      .map((r) => r.name);
    expect(refusing).toEqual(['eslint-plugin-jsx-a11y']);
  });

  it('このパッケージ自身の peer は ESLint 9 と 10 の両方を許す', () => {
    // 9 系の艦が残っている（2027-01-01 実測で 9 艦）ので、下限は動かさない。
    expect(manifest.peerDependencies.eslint).toBe('>=9');
    expect(allowsEslint10(manifest.peerDependencies.eslint!)).toBe(true);
  });

  it('range の読み方（陰性対照つき）', () => {
    expect(allowsEslint10('^8.57.0 || ^9.0.0 || ^10.0.0')).toBe(true);
    expect(allowsEslint10('^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9')).toBe(false);
    expect(allowsEslint10('>=7.0.0')).toBe(true);
    expect(allowsEslint10('*')).toBe(true);
    expect(allowsEslint10('^11.0.0')).toBe(false);
    expect(() => allowsEslint10('9.x')).toThrow(/読めない/);
  });
});
