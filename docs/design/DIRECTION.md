# Medigify — design direction (next UI round)

Given by the owner on 2026-11-27. **Not implemented yet** — do this in the next UI pass.
Goal: stop looking like a generic "AI-made" site. Professional, editorial, confident.

## Colours

| Mode  | Background / ink        | Surface / text          |
|-------|-------------------------|-------------------------|
| Dark  | graphite `#172226`      | ice grey `#DCE8E6`      |
| Light | oat ivory `#E9E5D8`     | ink blue `#152638`      |

Two-tone per mode. Accent/status colours (correct / wrong / warning) to be derived
to sit quietly inside these palettes — no neon, no gradients.

## Reference boards

- `refs/ref-kyron.png` — dark, sporty editorial
- `refs/ref-parca.png` — light, ivory + ink blue editorial

What they share (the feel to copy, not the content):
- Bold, condensed, all-caps sans headlines; very large numerals ("32") as graphic elements
- Strict grid, generous margins, thin hairline rules between sections
- Tiny monospace / small-caps meta labels in corners (e.g. "SUBJECT · 12/40")
- Flat colour blocks, two tones per screen, lots of negative space
- Logo/wordmark used as a confident graphic, not decoration
- No glow, no gradient text, no emoji, no soft "SaaS" shadows

## Apply to

- Tokens in `frontend/app/globals.css` (`:root` dark, `.light`) + `theme-color` in
  `app/layout.tsx`, `hooks/useTheme.tsx`, `public/manifest.json`
- Remove `gradient-text`, `gradient-accent`, glow/float/shimmer animations, emoji (👋)
- Headline font: a condensed grotesk; meta labels: a mono
- Practice / Test / Cards screens use shared parts in `components/quiz/` — restyle there once
- Test score screen: big numeral score in the reference style
