# CincyDC Design System

**CincyDC** is a forming non-profit user group in Cincinnati, Ohio — a local DEF CON Group chapter. It runs monthly meetups (a talk, a hands-on lab, a rolling CTF) and one larger CTF a year. The audience is deliberately mixed: working security professionals, college students, and high schoolers. The design language has to read as *hacker* without becoming a costume — dark, monospaced, phosphor-green, terminal-flavored — while still being legible and welcoming enough that a 16-year-old and a CISO both feel like it's for them.

> Local sync of the Claude Design project "CincyDC Design System" (7cf537b6-3853-4d92-9dfe-cb8bf6d9bf6d).
> Local adaptations: fonts are self-hosted via @fontsource packages (imported in `src/main.tsx`), and
> `components/core/Icon.jsx` resolves glyphs from the pinned `lucide-react` npm package instead of the Lucide CDN global.
> `ui_kits/website/` is kept verbatim as reference (window-global IIFE style, not imported by the app).

## Sources
No codebase, Figma file, screenshots, decks, or existing brand assets were provided. This system was authored from the written brief only:

> "A non-profit user group in Cincinnati called CincyDC that is a local Def Con chapter… needs to feel very hacker themed, but still appeal to both professionals, college students, and high school students. Dark background, monotype hacker style fonts, greens, red, etc."

Everything here — palette, type, components, site content — is an original proposal, not a recreation. **No DEF CON marks, logos, or proprietary visual elements are reproduced**; DEF CON is referenced only as a program affiliation in copy.

### Known gaps / substitutions
- **No logo exists.** The brand mark is typographic (see `Wordmark`). Nothing was drawn or approximated. Supply a real mark and it should replace the wordmark lockup in nav, footer and thumbnail.
- **Fonts** are self-hosted in this repo via @fontsource (upstream used a Google Fonts `@import`).
- **Icons are Lucide** via the pinned `lucide-react` npm package (upstream used the CDN UMD build) — a substitution, since no icon set was provided.
- All names, dates, venues, and member counts in the UI kit are invented placeholders.

---

## Content fundamentals

**Voice: a competent friend, not an institution.** Short declarative sentences. Plain words. Say the thing, stop.

- **Person:** "we" for the chapter, "you" for the reader. Never third-person ("CincyDC believes…").
- **Casing:** Sentence case for headlines and body. UPPERCASE + `0.14em` tracking for labels, buttons, badges, nav, and card headers — that contrast *is* the typographic system. Never title case.
- **Lowercase mono** for anything that imitates a machine: placeholders (`search talks, ctfs, writeups`), file-name card headers (`meetup_042.md`), terminal output, tags (`#hardware`).
- **Length:** headlines ≤ 6 words. Body paragraphs ≤ 3 sentences, ≤ 68ch measure.
- **Numbers:** 24-hour time (`19:00`), abbreviated dates (`Thu, Aug 20`), zero-padded event IDs (`#042`).
- **No emoji. Ever.** Not in UI, not in copy. Unicode punctuation (`·`, `—`, `//`, `$`, `#`) carries the flavor instead.
- **Anti-gatekeeping is a content rule, not a nicety.** Every recruitment surface says the price (free), the skill floor (none), and the social contract (don't be a jerk).

Examples:
- ✅ "Show up. Bring a laptop or don't."
- ✅ "New to this? Good. Half the room was too."
- ✅ "Watching quietly for six months is a totally normal way to participate."
- ❌ "Leverage our synergistic community of cyber professionals."
- ❌ "Elite hackers only 😎"
- ❌ "Register now to unlock exclusive access!"

Section labels are prefixed with `//` (`// next up`, `// archive`) — the one decorative typographic tic in the system. Use it for section eyebrows only.

---

## Visual foundations

**Color.** Near-black with a green cast, not neutral gray. The ink ramp (`--ink-1000` `#040705` → `--ink-400` `#32423A`) carries every surface and border; foreground text is `#DCE8E0` (never pure white), muted `#93A79A`, faint `#5F7369`. One accent does almost all the work: **phosphor green `--accent` `#00E87A`**, with `#4BFFA5` for hover and `#04180E` as a wash. **Red `#FF2E4C` is rationed** — live/tonight states, destructive actions, and "don't" examples only; when everything is red, nothing is. Amber and cyan are tertiary (waitlist, informational). Roughly 90% of any screen is ink; green is a highlighter, not a paint.

**Type.** Two families plus one accent voice. Headlines: **Chakra Petch** 700, `-0.02em` tracking — squared-off and technical but not a novelty face. Everything else: **JetBrains Mono** 400/500/700 — body copy in a monospace is the strongest brand signal here, and it stays readable because the measure is capped at 68ch and body size is a generous 15px. **Share Tech Mono** appears *only* inside the `Terminal` component. Scale runs 11 → 88px; anything under 20px is mono.

**Spacing & layout.** 4-based scale (2/4/8/12/16/24/32/48/64/96/128). 24px gutter, 1160px max content width, 96px between page sections, 16px card padding, 8px inside stacks. Layouts are left-aligned and grid-locked; centered text is reserved for nothing. The nav is the only fixed element — sticky, 64px tall, `rgba(4,7,5,.86)` + `blur(10px)`.

**Backgrounds.** Two textures, both procedural, no photography: a 32px **grid plate** (`--texture-grid`, 7%-opacity green lines) behind heroes and section breaks, and 1px **CRT scanlines** (`--texture-scanlines`) inside terminal surfaces. No gradients — no ambient glows, no purple meshes, no hero blur blobs. If a surface needs separation, it changes ink level, not hue.

**Borders, radii, cards.** Sharp: `0 / 2 / 4 / 8px`, and 8px is rare. Controls are 2px, cards 4px. Everything is delineated by 1px hairlines (`--border-subtle` `#1A241E`), not shadow. **A card at rest has no drop shadow** — flat `--surface-card` with a hairline. Shadows only appear on things that float (dialogs, toasts, terminals). Circles exist in exactly two places: radio dots and status dots.

**Contrast is a hard constraint: this system targets WCAG 2.2 AAA (7:1) for all text**, at every size, on every surface it is used against — not just AA. UI boundaries hold the 3:1 non-text minimum (there is no AAA level for those). See the *Contrast* specimen card for measured ratios. Consequences worth knowing before you improvise:
- The foreground ramp is `--fg-1` `#DCE8E0` (17.4:1) → `--fg-2` `#B3C4B8` (9.6:1) → `--fg-3` `#9AAEA1` (7.5:1 on the *lightest* surface it appears on, `--surface-raised`). The steps are deliberately gentle — AAA leaves little room for a dim gray. **Do not dim text further to de-emphasize it**; drop size, weight, or position instead.
- Green **text** uses `--accent-text` `#00C769` (8.1:1), never `--accent-dim` `#04773F` (3.6:1). `--accent-dim` is a **border/decoration color only**.
- Red text uses `--red-400` `#FF8A99` (8.5:1 on `--danger-wash`, 9.0:1 on page). `--red-500` `#FF2E4C` is for fills, dots, and borders — not for type.
- Control boundaries (inputs, checkboxes, radios, switches, outline icon buttons) use `--border-control` `#52635A` (3.2:1). `--border-subtle` / `--border-default` are decorative hairlines on cards and dividers, intentionally below 3:1 — never use them to define an interactive control's edge.
- Button fills carry black text: `--accent` (12.3:1), `--accent-hover` (15.5:1), and the danger hover fill `--red-400` (9.0:1). White-on-red was dropped at 4.3:1.
- Never rely on green vs. red alone to convey state — badges pair color with a word ("tonight", "waitlist") and errors pair red with a `!` prefix, which keeps deuteranopic users covered.
- Body copy is 15px mono at 1.55 line-height with a 68ch measure, and focus rings are never removed — AAA is a floor here, not the whole accessibility story.

**Glow instead of elevation.** The system's "raise" gesture is a green glow, not a shadow: `--glow-accent-soft` on hover for interactive cards and filled buttons, `--glow-accent` (ring + glow) for emphasis, `--ring-focus` (2px offset ring in `--green-400`) for keyboard focus. Focus rings are never removed.

**States.** Hover *brightens* — never darkens: fills go `green-500 → green-400` and pick up a soft glow; outlines fill with `--accent-wash` and their border goes solid green; ghosts gain `--surface-raised`. Press is a 1px downward translate plus a darker fill (`green-600`) — no scale, no bounce. Disabled is `opacity: .4` with the original color, never a gray swap.

**Motion.** Fast and mechanical. 90ms (micro), 150ms (controls — the default), 240ms (panels), 420ms (page-level, rare). `cubic-bezier(.2,.8,.3,1)` for entrances; `steps()` for anything that should read as *typed* or *glitched*. **No bounce, no spring, no elastic.** The only ambient animation in the system is the 1.1s block-caret blink; a slow flicker keyframe exists for hero accents but should appear at most once per page. Everything else animates only in response to input.

**Transparency & blur.** Two sanctioned uses: the sticky nav veil and the dialog backdrop (`rgba(4,7,5,.78)` + `blur(10px)`). Never on cards, never on text backgrounds.

**Imagery.** Cool, high-contrast, near-monochrome with a green cast if photography is used at all (venue and event photos). Prefer none: type, terminal blocks, and the grid plate are the imagery. Never AI-generated hacker clip art, never hoodie stock photos, never Matrix rain.

---

## Iconography

- **Set:** [Lucide](https://lucide.dev) via the pinned `lucide-react` package, stroke width **1.75** (lighter than Lucide's stock 2 — it sits better against mono type). Sizes: 14 (sm), 16 (default), 20 (lg), 22 (feature). No filled icons, no duotone, no second set.
- **Access:** always via the `Icon` component (`<Icon name="shield-alert" />`).
- **Common glyphs:** `terminal`, `shield`, `shield-alert`, `flag` (CTF), `wrench` (lab), `presentation` (talk), `calendar`, `map-pin`, `users`, `github`, `message-square`, `lock`, `search`, `chevron-down`, `x`, `check`.
- **Icons are never decorative.** One per label, aligned to the text baseline, colored `--accent` when meaningful and `--text-faint` when incidental. No icon-only navigation without a tooltip.
- **Emoji: never.** Unicode as icon: only `·`, `//`, `$`, `#`, `*` (required-field), `!` (error prefix), `[n]` (counts) — all typographic, all in mono.
- **No bespoke SVGs were drawn** for this system, and none should be added without a real designer.

---

## Index

| Path | What it is |
| --- | --- |
| `styles.css` | Global entry — `@import` list only. Consumers link this. |
| `tokens/` | `fonts.css`, `colors.css`, `typography.css`, `spacing.css`, `effects.css`, `motion.css`, `base.css` |
| `components/` | React primitives + `.d.ts` contracts + `.prompt.md` usage notes |
| `ui_kits/website/` | cincydc.org recreation — home, events, join (reference only, not imported) |

### Components

**components/core/** — `Button`, `IconButton`, `Icon`, `Wordmark`, `Badge`, `Tag`, `Card`, `Terminal`
**components/forms/** — `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `Switch`
**components/navigation/** — `Tabs`
**components/feedback/** — `Dialog`, `Toast`, `Tooltip`

### Intentional additions
No source defined a component inventory, so the standard set above was authored from scratch, plus three brand-specific pieces:
- **`Wordmark`** — the brand has no drawn logo; the type lockup is the mark, so it needs to be a component rather than ad-hoc markup.
- **`Terminal`** — the signature hero/quote device. Without it, every consumer would hand-roll a different fake shell.
- **`Icon`** — a thin Lucide wrapper so stroke weight and sizing stay consistent across consumers.
