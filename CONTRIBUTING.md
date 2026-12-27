# Contributing to BORKK'S BANGER STUDIO

Děkujeme, že chceš přispět k rozvoji **BORKK'S BANGER STUDIO (BBS)**! / Thank you for contributing!

## Quick Start

```bash
git clone https://github.com/petrhroch70/borkks-banger-studio.git
cd borkks-banger-studio
npm ci
npm run dev
```

## Architecture & Quality Rules

Please follow the strict repository rules in [`AGENTS.md`](./AGENTS.md):

1. **Strict layer separation:** `src/core/` must never import `react` or UI components; UI components (`src/components/`, `src/features/`, `src/App.tsx`) must never directly import `tone` or call Web MIDI APIs.
2. **Audio safety:** All audio output must route through `AudioEngine` and end with `Tone.Limiter(-1)`.
3. **100% i18n parity:** Every user-facing string must exist in both `src/locales/cs.json` and `src/locales/en.json` (verified automatically by `localesParity.test.ts`).
4. **Zero-hardware playability:** Every feature must remain fully usable without physical MIDI hardware via Virtual MIDI.

## Required Checks Before Opening a PR

```bash
npx tsc --noEmit
npm test
npm run build
```

All three commands must exit with `0` errors.
