# Professor data quality report

Run against the live `professor` table (413 rows) after the Phase 1 bulk import from `data/profs/`. See `docs/PROFESSOR_DATA_MAPPING.md` for the import mapping/decisions this data went through.

## Coverage (missing-field counts, out of 413)

| Field | Missing | % |
|---|---|---|
| `official_email` | 35 | 8.5% |
| `cabin` | 48 | 11.6% |
| `department` | 0 | 0% |
| `designation` | 0 | 0% |
| `subjects` | 37 | 9.0% |
| `phone` | 412 | 99.8% (dataset has no phone field at all — only the 1 hand-curated phone number, if any, would show) |

**`phone` is effectively unpopulated for the whole directory** — not a data-quality defect, just a reminder that `data/profs/` never had this field (noted already in `docs/PROFESSOR_DATA_MAPPING.md`); phone numbers would need a separate source to ever appear.

## Cabin coverage by department (matters for booking + campus map)

| Department | Total | Has cabin | Coverage |
|---|---|---|---|
| Chemistry & Biochemistry | 17 | 17 | 100% |
| Mathematics | 41 | 40 | 97.6% |
| Physics & Material Science | 35 | 34 | 97.1% |
| Computer Science and Engineering | 156 | 145 | 92.9% |
| Electrical and Instrumentation Engineering | 71 | 65 | 91.5% |
| Electronics and Communication Engineering | 75 | 64 | 85.3% |
| **Humanities & Social Sciences** | **18** | **0** | **0%** |

**Humanities & Social Sciences has zero cabin coverage** — every one of its 18 professors has `cabin: null`. This isn't scattered missing data, the whole department is dark. Worth a closer look at the source rows for that department specifically before Phase 3 (booking) or the campus map treats this as representative of real coverage gaps vs. something that went wrong for that one department during the original scrape.

## Suspected duplicates by name

Checked both exact name matches and a normalized match (strip `Dr./Prof./Mr./Mrs./Ms.` titles, punctuation, case, whitespace).

- **Exact duplicates: 0.**
- **Normalized-name collisions: 4 groups, all confirmed to be different real people** (cross-checked email + cabin + department, all distinct per pair):
  - `Amanpreet Kaur-1` / `Amanpreet Kaur-2` (both ECE) — the source dataset's own dedup already disambiguated these with a `-1`/`-2` suffix, so this is two actual people sharing a name, not a leftover duplicate.
  - `Amit Kumar` (EIE) vs `Dr. Amit Kumar` (Mathematics) — different departments, different emails/cabins.
  - `Dr. Anil Singh` (CSE) vs `Anil Singh` (ECE) — different departments, different emails/cabins.
  - `Ms. Ravneet Kaur` vs `Dr. Ravneet Kaur` (**both CSE**) — same department, so this pair looked the most suspicious, but has distinct emails (`rkaur1_phd19@...` vs `ravneet.kaur1@...`) and distinct cabins (711 vs 524) — two different people.

**No action needed on duplicates** — zero true duplicates found.

## Two real defects found, need your call (not auto-fixed)

1. **Malformed emails (3 rows)**: `vikram.chopra@thapar,edu` (comma instead of period — id 215), `amit.kumar2@ thapar.edu` (literal space before the domain — id 316). Both typos exist in the source CSV itself (verified against `data/profs/snaplocate_faculty_directory.csv`), not introduced by the import script. These would bounce if anyone emailed them or used them for Phase 3's invite-by-email flow.
2. **A planted test record: id 413, "Test Faculty"**. Department "Computer Science and Engineering", bio "Expert AI Professor dedicated to teaching.", a Gmail address, `teacher_code: TF-101`. This looks like a test fixture from the data provider's own pipeline that leaked into the "real" export — it's currently live in the actual Professor Directory, shown to real users as if it's a real CSE professor. **I did not delete it** — since re-running `import_profs` would just recreate it from the CSV (the fix needs to happen at the import-filter level or the source file, not a one-off DB delete), and "never invent data / don't silently pick a winner" cuts both ways — excluding a row is also a decision, not just adding one. Flagging for your call: delete it via the admin panel for now, and/or should the import script start rejecting obviously-fake rows (e.g., non-`@thapar.edu`/`.ac.in`/known-institutional emails)?

## Lower-severity observation

**16 professors have non-`@thapar.edu` emails** (personal Gmail, IEEE, other institutions' `.ac.in`/`.edu` domains) — e.g. `arzoomiglani4@gmail.com`, `vaishali_k@cs.iitr.ac.in`. These are plausibly real people who simply listed a personal/professional email instead of their Thapar one in the source directory, not data defects — but worth knowing before Phase 3, since the brief's email-invite/claim flow may implicitly assume `@thapar.edu`.
