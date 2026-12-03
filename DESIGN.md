# DESIGN.md: Thapar University (student campus app)

Status: v1. Look chosen by the team (2026-12-04): grainy gradient (B) is the default for the whole site; fluted glass (A) is used for the login and register pages only. Stipple (C) is optional, for empty states and the footer.
Place this file at the repository root as `DESIGN.md`. Reference material from other brands lives in `docs/design-refs/` and is for inspiration only. Do not copy any other brand's look.

## 1. Visual Theme and Atmosphere
- Name in the product: "Thapar University". The Thapar logo is supplied by the team in `docs/brand/` (never redraw it). Footer and login show: "Student project. Not officially affiliated with Thapar Institute of Engineering & Technology."
- Mood: warm, premium, academic. Deep burgundy glass and fine grain over warm cream. Calm, confident, never loud.
- It must not look like a generic SaaS template. Distinctiveness comes from three signature surfaces (grainy gradients, fluted glass, stipple) used with restraint.
- Density: relaxed on marketing-style pages (Home, login, Campus Info); compact and scannable on working pages (timetable, directory, admin).
- Structure and interaction patterns (scheduling lists, slot pickers, spacing rhythm) may borrow from Cal.com; colors, texture and typography do NOT. Admin tables may borrow density and accessibility rules from IBM Carbon, expressed in our tokens.

## 2. Color Palette and Roles
| Token | Hex | Role |
|---|---|---|
| wine-950 | #2B0812 | Deepest background (dark hero), text on light glass |
| wine-900 | #4A0E1C | Dark surfaces, headings on cream |
| burgundy-700 | #800020 | PRIMARY: buttons, links, active states, focus ring |
| burgundy-800 | #5E0017 | Primary hover and pressed |
| garnet-500 | #C2415C | Glow and accent in gradients, stipple dots |
| rose-300 | #F6C9D1 | Italic emphasis on dark, soft highlights |
| blush-100 | #F3D9DC | Tinted fills (lecture cards, chips) |
| blush-200 | #E8C9D0 | Tint borders, dividers on light |
| cream-50 | #FAF6F1 | Main page surface |
| ink-900 | #1E1417 | Body text |
| ink-600 | #5E4A50 | Muted text (4.5:1 or better on cream) |
| champagne-400 | #C8A46A | Premium accent: rules, secondary CTA on dark. Large text or accents only |
| champagne-200 | #EAC9A0 | Eyebrows and numerals on dark |
| success | #1F7A4D | Confirmed |
| warning | #B7791F | Pending |
| info | #1F5FA8 | Reschedule proposed |
| danger | #B42318 | Errors. Always paired with an icon and a text label, never color alone |
Rules: burgundy is never used for error states (it would read as danger). White text on burgundy-700 passes contrast comfortably. Champagne on burgundy-700 is about 4.6:1: accents and large text only.

## 3. Typography Rules
- Display and headings: Fraunces (soft serif; weights 400 and 600; italic for emphasis words). Self-host the font files (free, SIL OFL).
- UI and body: DM Sans (400, 500, 600). Self-host.
- Scale (px / line-height): display 68/1.03 (tracking -0.02em), h1 48/1.1, h2 32/1.2, h3 24/1.25, lead 18/1.55, body 16/1.55, small 14/1.45, caption 12/1.4 (uppercase captions use +0.14em tracking).
- Eyebrows: 12px uppercase, +0.18em tracking, champagne-200 on dark or burgundy-700 on light.
- Headlines may italicise one phrase in rose-300 (dark) or burgundy-700 (light). Do not italicise body text.
- Fallbacks: Georgia for Fraunces, system-ui for DM Sans.

## 4. Component Stylings
- Buttons: pill (999px). Primary = burgundy-700 fill, cream text, hover burgundy-800. Secondary = 1px burgundy border, transparent. On dark: cream fill with burgundy text, or champagne fill with wine-950 text. Height at least 44px. Visible focus ring (2px cream inner + 2px burgundy outer, or champagne on dark).
- Inputs: white or frosted fill, 1px blush-200 border, 12px radius (search is a pill), label always present (visually hidden is acceptable), error text with icon.
- Cards (content): cream or white, 1px blush-200 border, 16px radius, soft burgundy-tinted shadow. Cards on signature surfaces: frosted glass (see section 6).
- Navigation: logo placeholder or logo + "Thapar University" in Fraunces, links in DM Sans 15px, Sign in as pill. Mobile: collapses to a menu sheet.
- Timetable: Mon to Fri columns, 50-minute rows (8:00 to 5:10). Lecture = blush-100 fill with LECTURE badge. Practical = neutral #E6E1DE fill with PRACTICAL badge, spans two slots (100 min) as one joined block. Elective placeholder = dashed burgundy outline, "Choose elective, N choices". Today column = burgundy at 6% tint. Room in a small dark pill.
- Appointment status badges: Pending (warning), Reschedule proposed (info), Confirmed (success), Declined and Cancelled (neutral grey with icon), Expired (muted). Slot chips: pill buttons, selected = burgundy fill.
- Admin tables (Carbon-inspired): compact rows (40px), sticky header, zebra off, row hover blush-100, clear sort and filter controls, keyboard navigable.
- Modals: centered, 24px radius, scrim wine-950 at 55%, focus trapped, Escape closes.
- Group search combobox: scrollable listbox (max height about 280px), grouped by year and section, highlighted matches, keyboard navigation, ARIA combobox roles.

## 5. Layout Principles
- 4px spacing base; steps 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Container max width 1200px, side padding 56px desktop, 20px mobile.
- 12-column grid on desktop; single column with generous vertical rhythm on mobile.
- Hero pattern: text column (about 640px) plus a frosted "Today" card (about 420px).
- Whitespace is part of the premium feel. Do not fill every gap.

## 6. Depth, Elevation and Signature Surfaces
Elevation: level 0 flat; level 1 `0 1px 2px rgba(74,14,28,.08)`; level 2 `0 10px 30px rgba(128,0,32,.10)`; level 3 (floating glass) `0 30px 60px rgba(74,14,28,.28)` plus `inset 0 1px 0 rgba(255,255,255,.9)`.

Signature surfaces (decorative only; never behind dense data):
1. Grainy gradient (default for light pages). A large radial-gradient orb (blush #F3C3B8, garnet #C2415C, wine #800020 to #4A0E1C) on cream, with an inline SVG noise overlay: `feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3"` plus `feColorMatrix type="saturate" values="0"`, `mix-blend-mode: overlay`, opacity .3 to .55.
2. Fluted glass (hero, login, key panels). Dark burgundy gradient background, then a ribbed layer: `repeating-linear-gradient(90deg, rgba(255,255,255,.17) 0, rgba(255,255,255,.04) 8px, rgba(0,0,0,.16) 17px, rgba(255,255,255,0) 20px)` with `backdrop-filter: blur(12px) saturate(135%)`, masked to fade from clear to full across the width. Cards on top: `background: rgba(43,8,18,.48)` (dark) or `rgba(255,255,255,.66)` (light), 1px translucent border, `backdrop-filter: blur(18px)`.
3. Stipple (empty states, footer, dividers). Layered `radial-gradient(circle, color 0 1px, transparent 1.6px)` dot patterns at 8px, 13px and 18px spacing in champagne, rose and garnet, masked by a radial gradient so density fades out.
Rules: keep text on glass at 4.5:1 or better by using a darker scrim; grain overlay is pointer-events none; do not animate blur; provide a solid-color fallback when `prefers-reduced-transparency` or on low-power devices; limit backdrop-filter to a few large elements per screen; keep noise and dot layers lightweight.

## 7. Do's and Don'ts
Do: use tokens only (no hex values in components); keep content surfaces calm and legible; use Fraunces for headings and DM Sans for UI; pair every status color with an icon and a label; use the champagne accent sparingly; show real data and real states (loading, empty, error).
Don't: put texture behind tables, forms, the timetable grid or booking pickers; use burgundy for errors; use pure black or pure white backgrounds on large areas; use emoji as icons; copy another brand's logo, fonts or assets; use more than one signature surface in the same viewport region.

## 8. Responsive Behavior
Breakpoints: 375 (mobile base), 640, 768, 1024, 1280. Touch targets at least 44px. Timetable on mobile: day tabs and a single-day list, defaulting to today; desktop shows the five-column grid. Navigation collapses to a sheet below 768. Reduce or remove blur and heavy noise on small screens. Test at 375px and 1280px.

## 9. Agent Prompt Guide
Quick reference: primary #800020, hover #5E0017, surface #FAF6F1, ink #1E1417, tint #F3D9DC, accent #C8A46A; Fraunces for headings, DM Sans for UI.
Prompts:
- "Build the login page using DESIGN.md: fluted-glass dark hero, frosted card, Thapar logo from docs/brand, footer disclaimer."
- "Restyle the faculty directory with tokens only: cream surface, blush-tint cards, Carbon-style dense admin table variant."
- "Build the appointment thread view with status badges from section 4 and no texture behind content."
