# UI page patterns (style contract)

Every page in the new system follows these rules, so pages built in parallel look like one product. Read them together with `DESIGN.md` (tokens and surfaces) and `docs/UI_FOUNDATION.md` (components).

The shared pieces live in `frontend/src/components/patterns/` (import from `@/components/patterns`), `components/ui/` and `components/booking/`. **They are frozen during the blitz.** If one doesn't fit, wrap it in your own file and report what's missing.

## Page skeleton

```jsx
import { PageShell, PageHeader, PageBody } from "@/components/patterns";

<PageShell>                                   {/* <main class="ui">, cream, grain only behind the header band */}
  <PageHeader
    breadcrumb={[{ label: "Faculty", to: "/faculty" }, { label: name }]}   // detail pages only
    title="Faculty directory"
    description="Find a professor, see their cabin and book a meeting."
    actions={<Button>…</Button>}
  />
  <PageBody>…sections…</PageBody>             {/* page-container + 32px between sections */}
</PageShell>
```

- **One `h1` per page,** from `PageHeader`. Section headings are `h2` (`font-display text-h3 font-semibold text-wine-900`); card titles are `h3` (the `CardTitle` default).
- **Detail pages** use `<DetailLayout main={…} side={…} />`: a main column plus a 400px side card that sticks under the navbar from 1024px up and stacks below 1024.
- **Texture:** the grain sits behind the header band only. Never put texture behind lists, tables, forms, the timetable grid or the slot picker (DESIGN.md section 7).

## Spacing

The base unit is 4px. Use these steps:
- 8px between a label and its control;
- 12px between chips and buttons in a row;
- 16px gaps in card grids;
- 24px card padding (`CardHeader` and `CardContent` already provide it);
- 32px between page sections;
- 48 to 64px before the footer.

Width always comes from `page-container`, which is 1200px of content with 20px side padding on mobile and 56px on desktop. Never hard-code a width.

## Cards

- Use `Card` (white, blush border, 16px radius, `shadow-1`).
- **A card that links somewhere is one focusable link:** the title is the link, stretched over the card with `after:absolute after:inset-0`, and the card is `relative`. Inner buttons sit above it with `relative z-10`.
- **Card content order:** title (`font-display`), one meta line in `text-small text-ink-600` (icon + text), then badges, then actions.
- **Grids:** `ResultsGrid` (a `ul`, 1/2/3 columns) whose children are `li`. Use `ResultsGridSkeleton` while loading.
- **Hover** raises the card to `shadow-2` and gives it a `border-primary/40` border. Never move the layout on hover.

## Filters

```jsx
<FilterBar search={{ value: q, onChange: setQ, placeholder: "Search by name or subject", label: "Search faculty" }} count={total} countLabel="professors">
  <Select …/>   {/* or <FilterChips label="Category" options={[{value:"",label:"All"},…]} value onChange /> */}
</FilterBar>
```

- The search is a pill with a visible or sr-only label, and the count is a live region.
- Filters use `Select` when there are more than 5 options and `FilterChips` when there are 5 or fewer.
- Filter state that used to live in the URL stays in the URL; behaviour is unchanged.

## Tables (admin)

- Use `DataTable`: compact 40px rows, a sticky header, sortable columns, client pagination via `pageSize`, and a row actions menu named "Actions for {row}".
- For server-side pagination, use `Pager`.
- Destructive row actions use `destructive: true` and confirm in a `FormDialog` with `destructive`. Never use `window.confirm`.
- On small screens the table scrolls horizontally inside its card. Keep the first column the row's name.

## Forms and dialogs

- **Every input sits in `Field`** (label always present; `labelHidden` only when the context names it). Hints go under the field. An error is shown on the field (icon + text), plus an `InlineAlert` for server errors.
- **Creating and editing** happen in a `FormDialog` (title, description, fields, Cancel and the submit button), or inline on admin pages when the old page did it inline.
- **Submit buttons** say what they do ("Create account", "Save changes", "Send report"), never "Submit" or "OK". Use the `loading` prop while the request runs.
- **Feedback:** success is `toast.success("…")` (from `sonner`), and errors that need attention are shown inline.

## States (every data view has all four)

| State | Pattern |
|---|---|
| Loading | `Skeleton` shaped like the content (`ResultsGridSkeleton`, rows, the header), on a region with `aria-busy="true"` |
| Empty | `EmptyState` with an icon, a title, one helpful sentence and the next action |
| Error | `ErrorState` (whole section, with `onRetry`) or `InlineAlert tone="error"` (one action) |
| Done | The content |

Status is always shown as an icon plus a word: `StatusBadge status={…}` (appointments; `lost`, `found`, `open`, `claimed`, `resolved`; `active` and `inactive`) or `Badge variant=…` (class types).

## Copy tone

- Plain, warm and brief. Talk to the reader ("Your appointments") and lead with the verb ("Book a meeting", "Report an item").
- Sentence case everywhere. No exclamation marks, no emoji, no "Oops".
- Errors say what happened and what to do next: "Couldn't load societies. Check your connection and try again."
- Empty states say why the list is empty and what to do: "No lost items match these filters. Clear the filters or report an item."
- Use real times in IST with tabular numerals, e.g. "Mon 7 Dec, 2:15 PM".

## Accessibility minimums (WCAG 2.2 AA)

- **Targets:** 44px minimum touch targets (`min-h-11`; icon buttons use `size="icon"`).
- **Focus:** visible focus on everything interactive (`focus-ring`, or `focus-ring-dark` on dark surfaces). No `outline: none` without a replacement.
- **Status:** never colour alone (an icon plus a word).
- **Contrast:** AA, so 4.5:1 for text and 3:1 for UI parts. On cream and white, use `text-ink-600` or darker for small text. Don't put `text-champagne-*` on light backgrounds.
- **Structure:**
  - Landmarks and order: one `h1`, headings in order, and lists as `ul`/`ol`.
  - Icons: decorative icons get `aria-hidden="true"`; icon-only buttons get an `aria-label`.
- **Keyboard:** everything works with Tab, Enter, Space, Escape and the arrow keys (menus, tabs, radio groups). Dialogs trap focus and return it on close (Radix does this).
- **Live regions:** use `role="status"` for result counts and async results, and `role="alert"` for errors.
- **Motion:** use the `motion-safe:` prefix for entrance animations.

## Responsive rules

| Width | Layout |
|---|---|
| 375 (base) | One column. Filters stack and the search goes full width. Card grids have 1 column. Tables scroll inside their card. Side cards stack under the main column, or appear as a bottom sheet for booking. Tabs scroll horizontally. |
| 768 | Two-column grids. The filter bar becomes one row. The navbar shows desktop links. |
| 1280 | Three-column grids. `DetailLayout` shows the sticky side column (from 1024). The timetable shows the full five-day grid. |

At 375, 768 and 1280: no horizontal page scroll, no clipped text, and long names wrap (`min-w-0`, `break-words`).

## Booking components

- `<BookingCard professor={{ id, name, official_email, cabin }} />` is the whole booking flow: the picker, then a summary with the purpose, then Confirm, then a toast. It is a sticky card on desktop and a bottom sheet on mobile, and shows a "Not bookable online" card when booking isn't set up.
- `<SlotPicker professorId max={3} selected onChange groupCode blackouts />` is the bare picker. Use `max={3}` for "propose new times" inside a `Dialog`. When the viewer is a professor, pass `groupCode=""`: the appointment API doesn't expose the student's group, and the professor's own saved group would produce wrong clash markers. Also pass `blackouts` when the viewer is the professor.
