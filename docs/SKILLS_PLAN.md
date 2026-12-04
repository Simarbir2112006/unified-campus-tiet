# Skills inventory & usage plan

Checked: `.claude/skills` in this repo (empty — only `.claude/settings.local.json` exists, no skills committed to the project), `~/.claude/skills`, and the plugin marketplaces added this session (`ponytail`, `mohammadmd-plugins`, `thedotmack`). `thedotmack` (claude-mem) was added as a marketplace but never actually installed (`~/.claude/plugins/installed_plugins.json` only lists `usage-bar` and `ponytail` as installed) — flagging that in case you expected it active.

## A. Skills actually available to me (via the Skill tool)

| Skill | What it does | Where it helps in this project | Will use? |
|---|---|---|---|
| `verify` | Confirms a code change actually works by running the app and observing behavior | Step 2 (closing out Phase 1 verification) | **Yes** — conceptually; in practice I'm driving Playwright directly (see §C) for the precise 7-page × 2-viewport matrix you asked for, since that's more of a scripted test matrix than a single "does this work" check |
| `code-review` | Reviews a diff for correctness bugs + reuse/simplification/efficiency cleanups | Step 3c (auth audit), general review of this session's uncommitted diff | **Yes**, for Step 3c |
| `security-review` | Security review of pending changes on the current branch | Step 3c (auth/JWT/password hashing audit) | **Yes** — primary tool for Step 3c |
| `run` | Launches/drives the app to see a change working, falls back to browser-driven pattern if no project skill covers it | Could overlap with Step 2 | **No** — app is already running via Docker Compose, and I need a precise scripted matrix (login + 7 routes + 2 widths + admin CRUD interactions), not an exploratory "see it working" pass. Using Playwright directly instead. |
| `ponytail` (+ `ponytail-review`, `ponytail-audit`, `ponytail-debt`) | "Smallest full change + plain-English summary" mode; whole-repo quality/security audit; diff review; debt ledger of `shortcut:` comments | General code quality | **No** for now — `ponytail`'s philosophy (smallest change, no bloat) already matches this repo's CLAUDE.local.md rules, so there's no conflict, but running a second full-repo audit alongside `security-review`/`code-review` on the same code would be duplicate effort for Step 3c. Will reach for `ponytail-review` later if you want a second opinion on a specific diff. |
| `ponytail-gain`, `ponytail-help` | Meta/reference (shows ponytail's own savings stats, usage help) | None | No — not applicable to project work |
| `simplify` | Simplifies changed code (quality only, not bug-hunting) | Could tidy this session's diff | Not used this round — nothing currently flagged as over-complex; will reach for it if Step 3c/3d review surfaces bloat |
| `fewer-permission-prompts` | Scans transcript for common read-only calls, adds an allowlist | Reduces friction, not tied to a phase task | Not used — optional QoL, didn't want to touch your permission settings without being asked |
| `init` | Initializes a new `CLAUDE.md` | N/A | No — repo already has `CLAUDE.local.md` with project context |
| `loop`, `schedule` | Recurring/cron-scheduled agent runs | N/A | No — nothing in this task needs recurring execution |
| `claude-api` | Claude API / Anthropic SDK reference | N/A | No — this app doesn't use Claude or any LLM |
| `review` | Reviews a GitHub PR | N/A | No — no open PR for this work yet |
| `update-config`, `keybindings-help` | Harness settings/keybinding config | N/A | No — not project work |

## B. Found on disk, but NOT currently exposed to me via the Skill tool

`~/.claude/skills/synced/<bucket-id>/` contains a set of skills (`xlsx`, `chrome-browser`, `built-in-browser`, `docx`, `pdf`, `pptx`, `google-workspace`, `deep-research`, `morning`, `humanizer`, `llm-council`, `computer-use`, `skill-creator`, `import-memory`, `docs`) that look like they'd be useful here — `xlsx` for the timetable (Step 4) and `chrome-browser`/`built-in-browser` for Step 2's screenshots are exactly the kind of thing you mentioned expecting. However, **none of these appear in my actual available-skills list this session** — only the ones in table A do. This looks like a sync bucket from a different surface (possibly a claude.ai personal skill library) that hasn't been wired into this Claude Code session's Skill tool.

**I have not invoked any of these** — per the rule in this prompt ("only invoke a skill that appears in the available list... never guess or invent a skill name"), calling an unlisted skill isn't something I'll do even though the files exist on disk. Flagging as a real discrepancy, not deciding it myself: if you intended these to be active, something (a reload, a different sync step) may be needed on your end — happy to proceed once you tell me how you'd like to handle it, but it's not blocking any of Steps 2-4 below since I have direct equivalents already.

## C. Host tooling that covers the same ground (not Skills, but already installed)

- **Playwright 1.63.0 + Chromium**, confirmed installed in this host's conda env (`~/.cache/ms-playwright`). This is what I'll use directly for Step 2's screenshots at 1280px/375px — scripted, not through a Skill, but it's the real capability the `chrome-browser`/`built-in-browser` skills in §B would have wrapped anyway.
- **openpyxl 3.1.5 + pandas 2.3.3**, confirmed installed (already used in the Phase 0 audit to inspect `data/profs`, `data/society`, and the timetable sheet names). Will use these directly for Step 4's structure report — same coverage the `xlsx` skill in §B would have offered.

## Conflicts with repo/your instructions

None found. `ponytail`'s "smallest reasonable change" default aligns with CLAUDE.local.md's "Make the smallest reasonable change that solves the task" — no tension there. No skill in table A suggested a stack change (all are process/review tools, not framework choices), so nothing to override.
