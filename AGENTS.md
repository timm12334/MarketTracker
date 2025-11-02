# Repository Guidelines

## Project Structure & Module Organization
- Current layout is minimal: `package.json` and an expected entry `index.ts` at the repository root.
- Preferred structure as the project grows:
  - `src/` for application code (e.g., `src/markets/quotes.ts`).
  - `tests/` for test files (e.g., `tests/quotes.spec.ts`).
  - `scripts/` for local tooling and maintenance tasks.

## Build, Test, and Development Commands
- Install dependencies: `npm install`
- Run TypeScript directly during development (choose one):
  - `npx tsx index.ts` (recommended), or
  - `npx ts-node index.ts`
- Compile TypeScript (once `tsconfig.json` exists): `npx tsc -p .`
- Test (once configured):
  - Vitest: `npx vitest` or `npx vitest run --coverage`
  - Jest: `npx jest`
 - Sync data:
   - Binance daily BTC/ETH: `npm run sync:binance`
   - Kraken daily XBT/ETH (pre-2017 history): `npm run sync:kraken`

## Coding Style & Naming Conventions
- Language: TypeScript, CommonJS modules for now (`type: commonjs`).
- Indentation: 2 spaces; max line length ~100 chars.
- Filenames: kebab-case for files (`market-service.ts`).
- Identifiers: `camelCase` for variables/functions, `PascalCase` for classes/types, `UPPER_SNAKE_CASE` for constants.
- Formatting/Linting (recommended): Prettier + ESLint with `@typescript-eslint`. Add `npm run lint` and `npm run format` scripts.

## Testing Guidelines
- Framework: prefer Vitest for TypeScript speed; Jest is acceptable if already familiar.
- Test locations: `tests/` with `*.spec.ts` naming.
- Coverage: target ≥80% lines/branches for core modules.
- Example: `tests/quotes.spec.ts` should exercise public APIs and edge cases.

## Commit & Pull Request Guidelines
- Commits: follow Conventional Commits, e.g., `feat: add quote fetcher`, `fix: handle empty ticker`.
- PRs: include a concise description, linked issue(s), reproduction steps, and screenshots/logs when UI/CLI behavior changes.
- Keep changes focused; update docs/tests with code changes.

## Security & Configuration Tips
- Do not commit secrets. Use `.env` (ignored) and load via `dotenv` if needed.
- Validate external inputs (symbols, ranges) and handle network/API errors defensively.

## Agent-Specific Instructions
- Treat this file as repo-wide guidance. Prefer minimal, surgical changes; follow existing patterns. When adding files, place code in `src/`, tests in `tests/`, and update scripts accordingly.
