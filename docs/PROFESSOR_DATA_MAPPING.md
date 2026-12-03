# Professor data: field mapping & conflict report

Comparing `data/profs/snaplocate_faculty_directory.csv` (413 raw rows, the richer real dataset) against the currently-seeded `backend/seed/professors.json` (20 hand-curated rows), matched by email.

## Headline numbers

- All 20 curated emails exist in the 413-row dataset — **full overlap, no curated-only records would be lost** by switching to the dataset as primary source.
- 378 of 413 dataset rows have a real, unique email. **35 rows (8.5%) have `email == "NA"`** — no duplicate *real* emails otherwise.
- `is_verified` is `True` for only **1 of 413** rows — this dataset is almost entirely unverified/scraped data, not confirmed by anyone.
- `is_legacy` is `True` for 378/413 rows (the field's meaning isn't documented anywhere in the data itself).
- `teacher_code` is blank on 99.7% of rows — essentially no data.
- 7 distinct `dept` values, all abbreviations: `CSED` (156), `ECED` (75), `DEIE` (71), `Mathematics` (41), `Physics & Material Science` (35), `Humanities & Social Sciences` (18), `Chemistry & Biochemistry` (17).

## Field mapping: dataset → model

| Dataset field | Model field (`Professor`) | Notes |
|---|---|---|
| `full_name` | `name` | Minor punctuation drift vs. curated data (e.g. `"Dr. V. P. Singh"` vs `"Dr.V.P. Singh"`) — needs whitespace/`Dr.`/`Prof.` normalization for dedupe matching, not necessarily rewriting the stored value. |
| `dept` | `department` | **Conflict**: dataset uses abbreviations (`CSED`), curated data uses full names (`Computer Science and Engineering`) for the exact same 20 people. Importing dataset `dept` as-is would fragment the department filter into two spellings for the same department. Needs an abbreviation→full-name lookup table — see §Decisions below. |
| `designation` | `designation` | Differs in wording for ~half the 20 overlapping rows (dataset is terser, e.g. `"Professor"` vs curated's `"Professor & Head, Dean DCT"`). Curated data appears to carry more current/specific titles. |
| `email` | `official_email` | Natural key, matches existing seed script design. **35 rows have no usable email** (`"NA"`) — these can't be imported under the current schema (`official_email` is unique + non-null). They become rejected rows (see decisions). |
| `cabin_room` + `cabin_building` | `cabin` | Model has one field, dataset splits it in two. **Dataset is actually more complete here**: all 20 curated-overlap rows have `cabin: null` today, while the dataset has real room/building values for most of them. |
| `research_interests` | `subjects` (closest match, not equivalent) | **Conflict, not a duplicate**: wording differs substantively on most of the 20 overlaps (e.g. curated `"Networks and Cryptography"` vs dataset `"Computer Networks and Cryptograph"` — similar; but curated `"Computer Engineering"` vs dataset `"Machine Learning and Big Data Analytics"` — genuinely different). `subjects` reads like "what they teach," `research_interests` is literally research interests. Treating them as interchangeable would silently lose/corrupt the curated field for 20 people. |
| `teacher_code` | *(none)* | 99.7% blank — low value, proposing to drop rather than add a column for it. |
| `bio` | *(none)* | No model equivalent. Short one-line description, present for ~98% of rows. |
| `accepting_students` | *(none)* | Boolean, present for all rows. Could be genuinely useful later (e.g. for a "currently accepting students" badge, or gating the Phase 3 booking feature), but is new scope — not auto-adding without confirmation. |
| `citations` | *(none)* | All-zero in this dump (`Counter` showed every value `"0"`) — no actual signal, proposing to drop. |
| `is_verified` | *(none)* | Only 1/413 `True`. Worth surfacing in the UI/admin ("unverified data" badge) given how unverified this dataset is, but that's a product decision. |
| `is_legacy` | *(none)* | Undocumented meaning in the source data — proposing to drop unless you know what it's for. |
| `id` (SnapLocate's own ID) | *(none)* | Internal to the scrape, not our PK. Drop. |
| — | `phone` | Dataset has **no phone field at all**. Stays null for all 378 imported rows unless already set by curated data. |
| — | `google_scholar_url` / `personal_website_url` / `linkedin_url` / `other_links` | Dataset has **no equivalent for any of these**. Stays null/unset for all new rows; preserved as-is for the 20 curated rows if merged rather than replaced. |

## Decisions needed before writing the import script

These are the "conflicts" the brief asks to surface rather than silently resolve:

1. **Department abbreviation mapping.** I'd propose: `CSED → Computer Science and Engineering`, `ECED → Electronics and Communication Engineering`, `DEIE → Electrical and Instrumentation Engineering`, and the other 4 depts used as-is (`Mathematics`, `Physics & Material Science`, `Humanities & Social Sciences`, `Chemistry & Biochemistry`). Confirm these are the right expansions before I bake them into the importer — getting this wrong silently creates a second, wrong department bucket.
2. **35 no-email rows.** Proposing to reject them (listed in the import script's rejected-rows CSV, never inserted) since `official_email` is unique + non-null today. Alternative: make `official_email` nullable in a migration and import them with `null` email. Which do you want?
3. **`subjects` vs `research_interests` on the 20 overlapping rows.** Proposing: for the 20 already-curated rows, **keep the existing curated `subjects` value** (don't overwrite with `research_interests`); for the other 358 new rows, populate `subjects` from `research_interests` since it's the only subject-like text available. Flagging that this mixes two slightly different concepts under one field name.
4. **New columns worth adding** (`bio`, `accepting_students`) — useful, but new scope beyond today's model. Want these added now via migration, or deferred?
5. **Overall primary source.** Given full overlap and no data loss, proposing: `data/profs/` becomes the primary source (upsert by `official_email`, never delete), with the 20 curated rows' `subjects`/`designation`/`department` values preserved per decisions #1 and #3 above rather than overwritten outright.

Once these are confirmed, the import script itself (idempotent upsert, `--dry-run`, title/whitespace normalization, dedupe, rejected-rows CSV) is straightforward to write per the brief.
