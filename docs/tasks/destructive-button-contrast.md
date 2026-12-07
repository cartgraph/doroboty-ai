# Destructive button contrast

## Intent

The shared `destructive` Button variant used ink text (#181818) on the vivid error red (#fc032d): 4.39:1 at rest, below the WCAG AA 4.5:1 minimum for 14–15px text. Hover mixed the red with ink and kept ink text, which made it worse (3.42:1). Axe reported a serious `color-contrast` violation. Consumers: „Resetuj scenariusz” in settings, the confirm action in every `ConfirmDialog` (settings reset/import, evidence-study moderator dialogs) and „Potwierdź wycofanie” in the candidate withdrawal step.

Neither ink nor white text reaches 4.5:1 on #fc032d (white is 4.05:1), so the fill has to change. The reference kit has no destructive control (`agent-kit/reference/components.md` lists destructive as a gap), so this is a host decision in the token layer; the kit stays unchanged.

## Decision

- New host token `--gui-danger-action: #cc0029` (same hue as the error red, darker) in `tokens.css`. `--gui-error` and `--gui-error-transparent` stay as they are for outlines, borders and error message backgrounds.
- Variant: `--gui-danger-action` fill, white text, the shared one-pixel ink contour (`--gui-edge-shadow`) like the primary and outline variants. Hover mixes 85% fill with ink and keeps white text through `--control-hover-text`.
- Computed contrast: white on #cc0029 5.83:1 at rest; white on #b10426 7.2:1 on hover; fill against the #f4f4f0 canvas 5.29:1.
- The evidence-study „Usuń wszystkie dane badania” goes back to the destructive variant, matching „Resetuj scenariusz”.

## Acceptance criteria

1. Every destructive button has at least 4.5:1 text contrast at rest and on hover, and the hover background visibly differs from the resting one.
2. Axe (wcag2a/wcag2aa) reports no `color-contrast` violation on the settings page, with the reset dialog open and on the moderator page.
3. Disabled, focus outline and geometry of the variant are unchanged; other variants are untouched.
4. Host guidance names the destructive treatment; `FEATURES.md` reviewed (no behaviour change).
5. `./scripts/verify` passes.

## Validation

- New Chromium journey `destructive actions keep AA text contrast at rest and on hover` (`tests/e2e/prototype.spec.ts`) reads computed text/fill colors with transitions disabled for „Resetuj scenariusz”, the „Resetuj” confirm action in the open dialog and „Potwierdź wycofanie”, requires at least 4.5:1 at rest and on hover and a changed hover fill, and runs Axe (wcag2a/wcag2aa) with the dialog open.
- Mutation check: with the previous variant restored temporarily, the journey failed at 4.39:1; with the fix it passes.
- Manual Playwright against `npm run dev`: Axe wcag2a/wcag2aa on `/#/app/settings` and `/#/app/badanie` at 1280 and 390px reported no violations. Screenshots of rest, hover and the confirm dialog checked visually.
- `./scripts/verify` passed: formatting, design-system check (67 kit files, 6 kit tests), ESLint, types, 59 unit tests, baseline packet, build and 35 Chromium journeys.
- `FEATURES.md` reviewed: SYS-01 does not describe destructive colors and the actions behave as before, so the register needed no update.
