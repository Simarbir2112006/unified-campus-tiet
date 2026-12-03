# Timetable Excel — structure report

Source: `data/timetable/TIME TABLE JULYTODEC2026.xlsx`, 9 sheets (one per year/section): `FIRST YEAR A/B`, `2ND YEAR A/B`, `3RD YEAR A/B`, `4TH YEAR A/B`, `PG TIME TABLE`. This report decodes `3RD YEAR B` in full (it contains the reference group `3X14`) and spot-checks `3RD YEAR A` to confirm the pattern generalizes. **No parser has been written — this is the inspection pass only, per the checkpoint.**

## 1. Column layout — three nested grouping levels, not a tree

Reading left to right, each sheet repeats this column block once per branch/program offered that year:

- **Row 3**: branch name, merged across every column that branch uses (e.g. `E3:T3` = "COMPUTER ENGG").
- **Row 4**: label `"LECTURE"` (once, far left) + the **lecture group code** (coarsest — the whole combined class for that branch's section), e.g. `3C1`, merged across all of that lecture group's columns.
- **Row 5**: label `"TUTORIAL"` (once, far left) + a **numeric subgroup code** per 2-column pair, e.g. `3C11`, `3C12`, … `3C18`.
- **Row 6**: label `"PRACTICAL"` (once, far left) + an **alphabetic subgroup code** at the *same* 2-column pair, e.g. `3C1A`, `3C1B`, … `3C1H`.

**Key, non-obvious finding**: row 5's numeric code and row 6's alphabetic code at the same column pair are **two names for the identical group of students**, not a parent→child nesting. `3C14` (tutorial numbering) and `3C1D` (practical/lab numbering) are the same ~20-30 students — confirmed by checking the actual course-code suffixes used under each: a group's column holds `L` (lecture) or `P` (practical) coded courses interchangeably depending on the day, not one type per row-label. So `"LECTURE"/"TUTORIAL"/"PRACTICAL"` in rows 4-6 name the **grouping granularity** (whole section vs. numeric-ID subgroup vs. alpha-ID subgroup), not the session type — session type (lecture/practical) comes from the course code's own trailing letter (`L`/`P`), confirmed present in-sheet; no `T`-suffix course codes were found anywhere in `3RD YEAR B` (45 distinct codes, all `L` or `P`).

Each group occupies exactly **2 physical columns** (e.g. `3C11`/`3C1A` = columns E-F) for the whole sheet — this is consistent everywhere checked, including the `3X__` (AI & ML) block which uses the identical pattern at columns DU-EC, just with its own branch header and a 1:1 tutorial:practical column ratio (vs. CSE's 8-tutorial-groups-under-1-lecture-group ratio) — the nesting ratio (how many subgroups per lecture group) **varies per branch/section** and must be read from the header merges, not assumed fixed.

## 2. Row layout — two physical rows per period, day blocks found by period-counter reset

- Each period occupies **2 rows**: the odd row holds the **course code**, the even row directly below holds the **room code**. Example (`3RD YEAR B`, group `3C11`, columns E-F): `E7="UCS503L"` (course), `E8="LT102"` (room).
- **Period number and start time** live in columns B/D (first branch block) — merged vertically across each period's own 2-row pair, e.g. `B7:B8="1"`, `D7:D8=8:00`. Each branch block repeats its own B/D-equivalent columns further right (for `3X__` it's columns EF/EG) — **these are per-block, not shared across the whole sheet width**, so a parser must locate each block's own period/time columns rather than assuming one global pair.
- **Day name is spelled vertically**, one letter per period-row-pair, in the block's leftmost column (e.g. column A: row8=`M`, row10=`O`, row12=`N`, row14=`D`, row16=`A`, row18=`Y` → "MONDAY"). This only covers the day name's own letter count (6 for Monday) — it does **not** repeat for periods beyond that (periods 7-14 have no letter in column A at all).
- **The reliable way to detect a new day boundary is the period-number column resetting to `1`** (confirmed: row35 `B35="1"`, `D35=8:00`, right after Monday's last period), not the day-letter spelling, which is fragile for parsing.
- **Period count is not fixed at 11 across the board.** `3RD YEAR B`'s Monday block runs to **14 periods** (B31=`13`, D31="6:00PM"; B33=`14`, D33="6:50PM") — later slots than the 11-slot grid (ending 5:10) described in the product brief. Some sections/days clearly run evening lab slots beyond the "typical" day; the parser needs to read actual period/time columns per block rather than assuming a fixed 11-row grid.

## 3. Three sample cells, decoded by hand

1. **`3RD YEAR B`, cell `E7` (+ room at `E8`)** → group `3C11`/`3C1A` (Computer Engg, lecture-group `3C1`), Monday (day-letter `M` at `A8`), period 1 (`B7`=1, `D7`=8:00). Value `"UCS503L"` in `E7`, room `"LT102"` in `E8`. Decoded: **Computer Engg, group 3C11, Monday 8:00-8:50, lecture, course UCS503, room LT102.**
2. **`3RD YEAR B`, cell `EA5`/`EA6` (header) → data at the Monday 8:00 row for this block**: `EA5="3X14"` (tutorial-numbering name), `EA6="3X1D"` (practical-numbering name, same group), branch header at `DU3="AI AND MACHINE LEARNING"`. This is the reference group from `docs/reference/timetable-3X14-20261203.png`. Its own period/time columns are `EF`/`EG` (not `B`/`D` — that pair belongs to the Computer Engg block on the far left of the same sheet).
3. **`3RD YEAR B`, cells `E25`/`E26`/`E28`** (group `3C11`, Monday period 10, 15:30): `E25="UCS534P/UCS668P/UCS550P/UCS539L(Upto 04:20 PM)"`, `E26="L408/L004/L102/LT102"` (rooms, slash-aligned positionally with the 4 courses), and the faculty row two below, `E28="MAN/JHB/SAL/ROS"` (slash-aligned initials). Decoded: **an elective slot — 4 different courses (534/668/550/539, note the 4th is a lecture-type course mixed into an otherwise-practical slot) offered simultaneously to group 3C11, one room and one faculty initial per choice, student picks one.** The `"(Upto 04:20 PM)"` suffix is a free-text end-time annotation, not a structural (merged-cell) multi-period span — see ambiguity #3 below.

## 4. Multi-room, electives, and course-name mapping

- **Multiple simultaneous rooms for one single course** (parallel lab batches, not a choice): represented as **separate columns**, one per practical subgroup (`3C1A`, `3C1B`, `3C1C`, …) — each showing the *same* course code in its own column, different room/faculty. This is NOT the same mechanism as electives.
- **Electives** (genuine student choice): represented as **slash-separated lists within a single cell** — course codes, rooms, and faculty initials all slash-joined in parallel, within *one* group's column. The parser can distinguish the two patterns by checking whether the slash-separated course codes are identical (parallel batches of the same course, not really ambiguous — would just look like a single value repeated, which doesn't happen) or different (genuine elective) — in every example found, slash-separated cells always contained genuinely different course codes.
- **No explicit "elective" or "choice" keyword exists anywhere in the workbook** — this pattern must be inferred structurally (slash-count > 1 in the course-code cell), there is nothing to literally search for.
- **No course-code-to-name legend exists anywhere in the workbook** — checked every sheet for a legend table or a "subject"/"course name" label; none found. Confirmed in the original Phase 0 audit and reconfirmed here. The brief's fallback ("missing course names → fall back to the code") will be the only option unless a legend surfaces from elsewhere (e.g. the academic calendar PDF, or a manually-maintained mapping you provide).
- **Faculty is abbreviated to initials only** (e.g. `MAN`, `JHB`, `ROS`) with no mapping table in this workbook either — matching these to actual `Professor` rows (for the "faculty name links to the faculty page" UI feature) will need either a manual initials→professor mapping or a fuzzy match against existing professor data, both of which are real work, not a trivial join.

## 5. How a group like `3X14` maps to sheet + column

1. Search all 9 sheets' cells for an exact match of the group code (case/space-insensitive) in rows 4-6 (the three header rows) — `3X14` is found in `3RD YEAR B`, row 5.
2. The column(s) of that match (after resolving the merge range, e.g. `EA5:EB5`) are that group's 2-column data region for every period/day in that sheet.
3. The branch name (row 3, same columns) and the paired alpha-code (row 6, same columns — `3X1D`) come along for free from the same column position.
4. That block's own period-number/time columns (here `EF`/`EG`) are the nearest label pair to the left of the block's day-letter column, found by locating the nearest `"DAY"`/`"HOURS"` header labels in row 6 to the left of the group's columns — **not** a single shared pair for the whole sheet (see §2).

## 6. Ambiguities to resolve before (or during) parser-writing

1. **Period grids vary in length per block/day** (11 vs. 14+ periods seen) — need to confirm whether this varies by *year* (e.g. only 3rd/4th year run evening labs), by *specific day*, or by *branch block within a sheet*, before deciding whether the parser needs a per-group-per-day period count or can assume a sheet-wide one.
2. **The `"(Upto HH:MM AM/PM)"` free-text annotation's exact meaning** — in the one example found, the stated end time matched the *current* slot's natural end time exactly (not a multi-slot span), so it may just be a clarifying annotation rather than signaling an actual 2-hour block. Haven't found a clear case of a real multi-period lab to confirm either way — needs a wider scan across more sheets/rows before the parser decides whether to treat this as "just text" or "evidence of a multi-slot block to merge."
3. **No course-name legend and no faculty-initials legend exist anywhere** — both are hard blockers for two specific UI features from the brief (showing a real course name instead of just the code, and linking faculty initials to a professor page) unless you can supply a mapping from elsewhere.
4. **The elective vs. parallel-batch heuristic (slash-count, §4) is inferred, not stated anywhere in the data** — worth your sign-off before the parser treats every slash-separated cell as "let the student choose," since a wrong call here surfaces wrong UI (elective picker shown for what might actually be a fixed, non-optional multi-section lab, or vice versa).
5. **Only `3RD YEAR B` has been decoded in this depth.** `3RD YEAR A` and `FIRST YEAR A` were both spot-checked and match the same grammar (`LECTURE`/`TUTORIAL`/`PRACTICAL` rows, same group-code convention e.g. `1A1`/`1A11`/`1A1A` for first year) — but **the header rows aren't at the same fixed row number in every sheet** (first year's header starts one row earlier than third year's), so the parser must locate header rows by label text (`"DAY"`, `"LECTURE"`, etc.), never by a hardcoded row index. The remaining 6 sheets (`FIRST YEAR B`, `2ND YEAR A/B`, `4TH YEAR A/B`, `PG TIME TABLE`) haven't been individually verified yet — worth a quick pass before the parser assumes one schema fits all 9, especially `PG TIME TABLE` which may not follow the undergrad branch/section convention at all.

---

**Stopping here per the checkpoint — waiting for your go-ahead before writing the parser.**
