// Repo-local lint for the tooling monorepo itself.
// NOTE: this is NOT the fleet-distributed config (that is packages/nene2-standards,
// unimplemented as of W0a stage1). Keep this minimal and unopinionated.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // .claude/worktrees は agent の作業ツリー（このリポの checkout が丸ごと入る）。
  // flat config は dot ディレクトリを既定で除外しないため、明示しないと自分自身を
  // 二重に lint し、しかも files: ['scripts/**'] 等の相対パターンが当たらず誤検知する。
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/*.d.ts',
      '.claude/worktrees/**',
      // ESLint 10 は設定ファイルを「lint するファイルの場所」から探す（9 までは cwd から）。
      // この2つは nene2-check の陽性対照で、**わざと読み込めない eslint.config.js** を持つ。
      // 除外しないと、配下のファイルを lint する時点でその config を読んで `eslint .` ごと落ちる（#548）。
      'packages/nene2-standards/tests/fixtures/gate-crash-app/**',
      'packages/nene2-standards/tests/fixtures/gate-uninstalled-app/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // scripts/*.mjs は Node 実行前提（最小定義 — globals パッケージ依存を増やさない）
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  {
    rules: {
      // CLI prints via console by design.
      'no-console': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
