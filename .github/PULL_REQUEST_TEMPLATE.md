## Summary
-

## Verification Checklist
- [ ] `npx tsc --noEmit` passes with 0 errors
- [ ] `npm test` passes (including `localesParity.test.ts`)
- [ ] `npm run build` succeeds cleanly
- [ ] No React imports inside `src/core/`, no direct `tone` / Web MIDI imports in UI
