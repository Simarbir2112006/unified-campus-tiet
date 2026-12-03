# Design reference selection — burgundy redesign

Evaluated all 68 entries in the VoltAgent `awesome-claude-design` collection against our app (dense faculty/society directories, a weekly timetable grid, appointment booking, admin panel, mostly-mobile usage, burgundy `#800020` primary). Full methodology, sources, and raw files in `docs/design-refs/`. **Nothing here has been applied to the actual app** — this is reference research only, per the task scope.

## How to read the scores

8 criteria, 1-5 each, weighted total out of 5 (weights: burgundy fit 20%, light theme 10%, density 15%, mobile 15%, accessibility 10%, components 10%, tone 10%, implementation 10%). Scored from each entry's actual DESIGN.md content (colors, typography, components, responsive/accessibility notes) — not from guessing based on the brand name alone.

**Where this is subjective, by criterion:**
- *Burgundy fit* and *tone* are the most judgment-heavy — "would this still feel right in burgundy" and "is this university-appropriate" are calls I made reading the brand's own stated personality, not something the source states directly.
- *Density*, *mobile*, *accessibility* are partly directly stated (breakpoints, explicit a11y notes) and partly inferred from whether the source is a dashboard/docs product (dense) vs. a photography-led marketing site (sparse).
- *Components* is the most objective — counted from an explicit keyword scan of each DESIGN.md's components section (buttons, cards, inputs, tables, tabs, modals, badges, etc. actually present).
- *Implementation fit* assumes free-font substitution is fine (e.g. "IBM Plex Sans" for IBM, "Inter" for anything using Inter already) — I did not penalize proprietary display fonts if a free substitute is obvious.

## Full ranked table (all 68)

| # | Entry | Category | Burgundy | Light | Density | Mobile | A11y | Components | Tone | Impl | **Total** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | cal | Productivity/SaaS | 5 | 5 | 4 | 4 | 3 | 5 | 5 | 5 | **4.5** |
| 2 | ibm | Media/Consumer | 3 | 5 | 5 | 5 | 5 | 5 | 4 | 4 | **4.4** |
| 3 | posthog | Backend/DevOps | 4 | 5 | 5 | 4 | 3 | 5 | 5 | 4 | **4.35** |
| 4 | claude | AI & LLM | 4 | 5 | 4 | 4 | 4 | 5 | 5 | 4 | **4.3** |
| 5 | expo | Dev Tools | 5 | 5 | 3 | 4 | 3 | 5 | 4 | 5 | **4.25** |
| 6 | notion | Productivity/SaaS | 4 | 5 | 4 | 4 | 3 | 5 | 5 | 4 | **4.2** |
| 7 | airtable | Design Tools | 4 | 5 | 4 | 4 | 3 | 5 | 4 | 4 | **4.1** |
| 8 | airbnb | E-commerce | 3 | 5 | 3 | 5 | 4 | 5 | 5 | 4 | **4.1** |
| 9 | intercom | Productivity/SaaS | 4 | 5 | 3 | 4 | 3 | 5 | 5 | 4 | **4.05** |
| 10 | ollama | AI & LLM | 5 | 5 | 2 | 3 | 3 | 5 | 4 | 5 | **3.95** |
| 11 | miro | Design Tools | 3 | 5 | 4 | 4 | 3 | 5 | 4 | 4 | **3.9** |
| 12 | runwayml | AI & LLM | 5 | 5 | 2 | 3 | 3 | 5 | 4 | 4 | **3.85** |
| 13 | mastercard | Fintech | 4 | 5 | 3 | 4 | 3 | 5 | 4 | 3 | **3.85** |
| 14 | stripe | Fintech | 3 | 4 | 4 | 4 | 4 | 5 | 4 | 3 | **3.8** |
| 15 | cursor | Dev Tools | 3 | 5 | 3 | 4 | 3 | 5 | 4 | 4 | **3.75** |
| 16 | vercel | Dev Tools | 4 | 4 | 3 | 4 | 3 | 5 | 3 | 4 | **3.75** |
| 17 | wired | Media/Consumer | 3 | 5 | 4 | 3 | 3 | 5 | 4 | 4 | **3.75** |
| 18 | mintlify | Productivity/SaaS | 3 | 3 | 4 | 4 | 3 | 5 | 4 | 4 | **3.7** |
| 19 | coinbase | Fintech | 2 | 5 | 4 | 4 | 4 | 5 | 3 | 4 | **3.7** |
| 20 | elevenlabs | AI & LLM | 5 | 4 | 2 | 3 | 3 | 5 | 4 | 3 | **3.65** |
| 21 | lovable | Dev Tools | 4 | 5 | 2 | 3 | 3 | 4 | 5 | 4 | **3.65** |
| 22 | supabase | Backend/DevOps | 3 | 4 | 3 | 4 | 3 | 5 | 4 | 4 | **3.65** |
| 23 | zapier | Productivity/SaaS | 2 | 5 | 3 | 4 | 3 | 5 | 5 | 4 | **3.65** |
| 24 | figma | Design Tools | 3 | 5 | 3 | 4 | 3 | 5 | 4 | 3 | **3.65** |
| 25 | cohere | AI & LLM | 3 | 4 | 4 | 3 | 3 | 5 | 4 | 3 | **3.55** |
| 26 | apple | Media/Consumer | 2 | 5 | 2 | 5 | 4 | 5 | 4 | 3 | **3.55** |
| 27 | minimax | AI & LLM | 3 | 5 | 3 | 3 | 3 | 5 | 3 | 4 | **3.5** |
| 28 | meta | E-commerce | 3 | 5 | 2 | 4 | 3 | 5 | 3 | 4 | **3.5** |
| 29 | webflow | Design Tools | 3 | 3 | 3 | 4 | 3 | 5 | 3 | 4 | **3.45** |
| 30 | mongodb | Backend/DevOps | 2 | 3 | 4 | 4 | 3 | 5 | 4 | 3 | **3.4** |
| 31 | clay | Design Tools | 3 | 5 | 2 | 3 | 3 | 5 | 4 | 3 | **3.35** |
| 32 | uber | Media/Consumer | 2 | 5 | 2 | 5 | 4 | 5 | 2 | 3 | **3.35** |
| 33 | bmw | Automotive | 2 | 5 | 3 | 4 | 3 | 5 | 3 | 3 | **3.35** |
| 34 | linear-app | Productivity/SaaS | 2 | 1 | 4 | 4 | 3 | 5 | 4 | 4 | **3.3** |
| 35 | opencode-ai | AI & LLM | 4 | 5 | 2 | 3 | 2 | 5 | 2 | 3 | **3.25** |
| 36 | pinterest | Media/Consumer | 1 | 5 | 3 | 4 | 3 | 5 | 4 | 3 | **3.25** |
| 37 | wise | Fintech | 1 | 4 | 3 | 4 | 3 | 5 | 4 | 3 | **3.15** |
| 38 | revolut | Fintech | 2 | 2 | 4 | 4 | 3 | 5 | 2 | 3 | **3.1** |
| 39 | nike | E-commerce | 2 | 5 | 2 | 4 | 3 | 5 | 2 | 3 | **3.1** |
| 40 | replicate | AI & LLM | 2 | 4 | 2 | 3 | 3 | 5 | 4 | 3 | **3.05** |
| 41 | sentry | Backend/DevOps | 2 | 2 | 4 | 3 | 3 | 5 | 3 | 3 | **3.05** |
| 42 | tesla | Automotive | 2 | 5 | 1 | 4 | 3 | 4 | 3 | 4 | **3.05** |
| 43 | raycast | Dev Tools | 3 | 1 | 3 | 3 | 3 | 5 | 3 | 3 | **3.0** |
| 44 | framer | Design Tools | 3 | 1 | 2 | 4 | 3 | 5 | 3 | 3 | **3.0** |
| 45 | nvidia | Media/Consumer | 1 | 3 | 4 | 4 | 3 | 5 | 2 | 3 | **3.0** |
| 46 | mistral-ai | AI & LLM | 2 | 4 | 2 | 3 | 3 | 5 | 3 | 3 | **2.95** |
| 47 | superhuman | Dev Tools | 3 | 2 | 2 | 3 | 3 | 5 | 3 | 3 | **2.95** |
| 48 | warp | Dev Tools | 3 | 2 | 2 | 3 | 3 | 5 | 3 | 3 | **2.95** |
| 49 | hashicorp | Backend/DevOps | 2 | 1 | 4 | 3 | 3 | 5 | 3 | 3 | **2.95** |
| 50 | shopify | E-commerce | 2 | 2 | 3 | 4 | 3 | 5 | 2 | 3 | **2.95** |
| 51 | sanity | Backend/DevOps | 2 | 2 | 3 | 3 | 3 | 5 | 3 | 3 | **2.9** |
| 52 | binance | Fintech | 1 | 3 | 4 | 4 | 3 | 5 | 1 | 3 | **2.9** |
| 53 | playstation | Media/Consumer | 2 | 3 | 2 | 4 | 3 | 5 | 2 | 3 | **2.9** |
| 54 | vodafone | Media/Consumer | 1 | 5 | 2 | 4 | 3 | 5 | 2 | 3 | **2.9** |
| 55 | together-ai | AI & LLM | 2 | 3 | 2 | 3 | 3 | 5 | 3 | 3 | **2.85** |
| 56 | clickhouse | Backend/DevOps | 2 | 1 | 4 | 3 | 3 | 5 | 2 | 3 | **2.85** |
| 57 | kraken | Fintech | 2 | 5 | 2 | 5 | 2 | 2 | 2 | 3 | **2.85** |
| 58 | x-ai | AI & LLM | 3 | 1 | 2 | 3 | 3 | 5 | 2 | 3 | **2.75** |
| 59 | spotify | Media/Consumer | 1 | 1 | 3 | 4 | 3 | 5 | 3 | 3 | **2.75** |
| 60 | renault | Automotive | 1 | 3 | 2 | 4 | 3 | 5 | 2 | 3 | **2.7** |
| 61 | resend | Productivity/SaaS | 2 | 1 | 2 | 3 | 3 | 5 | 3 | 3 | **2.65** |
| 62 | ferrari | Automotive | 4 | 2 | 1 | 3 | 2 | 5 | 1 | 2 | **2.6** |
| 63 | voltagent | AI & LLM | 2 | 1 | 2 | 3 | 3 | 5 | 2 | 3 | **2.55** |
| 64 | composio | Backend/DevOps | 2 | 1 | 2 | 3 | 3 | 5 | 2 | 3 | **2.55** |
| 65 | spacex | Media/Consumer | 1 | 3 | 1 | 4 | 3 | 4 | 2 | 3 | **2.45** |
| 66 | theverge | Media/Consumer | 1 | 1 | 3 | 3 | 2 | 5 | 1 | 2 | **2.2** |
| 67 | bugatti | Automotive | 2 | 1 | 1 | 3 | 2 | 5 | 1 | 2 | **2.1** |
| 68 | lamborghini | Automotive | 1 | 1 | 1 | 3 | 2 | 5 | 1 | 2 | **1.9** |

Full per-entry data (colors, component counts) in `docs/design-refs/scorecard.csv`.

## Shortlist (top 6 + one best-in-class pick)

Top 6 by score: **Cal.com, IBM Carbon, PostHog, Claude, Expo, Notion.**

Plus **Airtable** (#7, 4.1 — essentially tied with Airbnb for 7th): added despite not cracking the top 6 purely on weighted score, because Airtable's entire visual identity is a *spreadsheet-database hybrid* — structured grids, colored category tags, dense record cards — which maps unusually directly onto our two actual data-table surfaces (the professor/society directories and the admin panel's CRUD tables) in a way none of the top 6 do as literally.

Burgundy-swapped prototypes for all 7, screenshotted at 375px and 1280px, are in `docs/design-refs/prototypes/screenshots/` (`<slug>-375.png` / `<slug>-1280.png`). Each prototype shows the same three pieces — a faculty directory card with search, a Monday timetable column (lecture card, practical card, elective-choice placeholder), and a booking slot-picker — so the only variable between screenshots is each system's own tokens (colors, type, radius) with burgundy substituted as primary.

## Recommendation

**Primary reference: Cal.com** (`docs/design-refs/cal/DESIGN.md`, prototype: `cal.html`)

Highest weighted score, and not by coincidence — Cal.com's entire product *is* appointment scheduling, so its design language was already solving the exact problem our booking module needs to solve, and its generically-neutral CTA (`#111111`, not a saturated brand hue) means burgundy drops in without fighting anything. Soft 12px-radius cards, clean white canvas, and real component breadth (it's a working SaaS app, not just a marketing page) carry across the directory and timetable surfaces too, as the prototype shows.

**Borrow:** the soft-rounded card language for directory entries and timetable slot cards; the clean black/neutral-first button hierarchy (so burgundy stays reserved for genuinely primary actions, not every button); the generous whitespace rhythm that keeps a dense page from feeling cramped.
**Avoid:** Cal.com's marketing pages lean on large illustrated hero sections we don't need — skip importing that, we're building a utility app, not a product landing page.

**Supporting reference #1 — IBM Carbon** (`docs/design-refs/ibm/DESIGN.md`), for the **admin panel and data tables specifically**. Highest score of all 68 on both density and accessibility — it's a system literally built for enterprise data screens, with real rules about contrast and focus states, not just vibes.
**Borrow:** table/form field conventions, the flat near-0px-radius treatment specifically for the admin panel (to visually distinguish "this is a tool" from "this is student-facing"), systematic type-size discipline for dense screens.
**Avoid:** don't carry Carbon's cold, sharp-cornered aesthetic into the student-facing pages (directory, societies, timetable) — it would clash with Cal's warmer rounded language there; scope it to `/admin` only.

**Supporting reference #2 — Claude** (`docs/design-refs/claude/DESIGN.md`), for **top-level/marketing-feeling pages** (home, campus info, empty states). Tied for the highest tone score — warm, editorial, humanist, which reads as "this is a university" rather than "this is a SaaS dashboard."
**Borrow:** the cream-tinted canvas and serif-display-for-headlines pairing for page heroes and empty states, where a little warmth helps.
**Avoid:** the serif display doesn't belong on dense screens (directory lists, timetable grid, admin tables) — using it there would hurt readability and contradicts the density our actual data needs; keep it to hero/empty-state headlines only.

## Runner-up

**PostHog** (#3, 4.35 — only 0.15 behind Cal.com) is a close second and arguably the most *subjective* call in this whole exercise. It ties Cal.com on tone (the hedgehog-mascot illustration style is genuinely more expressively "friendly and human" than Cal's fairly generic SaaS cleanliness) and actually ties IBM for the single highest density score. It lost to Cal.com because Cal's core identity — scheduling — transfers directly onto our booking module in a way PostHog's identity (product analytics dashboards) doesn't, and PostHog's page rhythm leans more heavily on decorative mascot illustration than our utility-first app calls for. If you disagree with weighting "direct relevance to our booking module" this heavily, PostHog is a completely defensible #1 pick instead — it's genuinely that close.

## What I did NOT do

No application code touched. No `docs/DESIGN.md` written (that's the next artifact, after you choose). No Phase 5 work started.
