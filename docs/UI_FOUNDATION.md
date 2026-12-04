# UI foundation (Phase 5)

The new interface is built with Tailwind CSS 4 and shadcn/ui components on Radix, styled only with the tokens from `DESIGN.md`. Old pages keep their CSS until they are migrated, and the two systems run side by side.

To see every component in every state, run the dev server and open `/dev/components`. That page is dev-only and is left out of production builds.

## Files

| Path | What it is |
|---|---|
| `frontend/src/styles/ui.css` | The single stylesheet entry. It holds the tokens (`@theme`), the scoped reset, the signature surfaces and the list of new-system files. |
| `frontend/src/components/ui/` | Components: button, input, textarea, field, label, select, combobox, checkbox, switch, badge, card, tabs, dialog, sheet, dropdown-menu, tooltip, sonner (toasts), skeleton, avatar, table, empty-state. |
| `frontend/src/components/surfaces/` | `GrainBackground`, `FlutedGlass`, `Stipple`. |
| `frontend/src/lib/utils.js` | `cn()`, which combines clsx with tailwind-merge. The merge is configured so it knows our token names. |
| `frontend/src/lib/motion.js` | `useEnterOnChange` (the route transition) and `prefersReducedMotion`. |
| `frontend/src/dev/ComponentsPage.jsx` | The `/dev/components` gallery. |
| `frontend/scripts/check-css-collisions.mjs` | The coexistence guard. Run it after `npm run build`. |
| `frontend/components.json` | shadcn CLI config. Run the CLI inside the container. |

## Tokens

All tokens live in `@theme` in `ui.css`. Tailwind's default palette, font sizes, fonts and shadows are removed, so a class like `text-red-500` or `text-sm` does nothing. Only our names exist.

**Colour.** Each token comes from DESIGN.md section 2 and is used as `bg-*`, `text-*`, `border-*` or `ring-*`:
- **Brand:** `wine-950`, `wine-900`, `burgundy-700`, `burgundy-800`, `garnet-500`, `rose-300`.
- **Light surfaces:** `blush-100`, `blush-200`, `cream-50`.
- **Text:** `ink-900`, `ink-600`.
- **Accent:** `champagne-400`, `champagne-200`.
- **Status:** `success`, `warning`, `info`, `danger`, `neutral`.
- **Timetable fill:** `practical`.

Roles used by the components:

| Role | Token |
|---|---|
| `background` | `cream-50` |
| `foreground` | `ink-900` |
| `muted-foreground` | `ink-600` |
| `primary` | `burgundy-700` |
| `primary-hover` | `burgundy-800` |
| `primary-foreground` | `cream-50` |
| `surface` | white |
| `tint` | `blush-100` |
| `border` | `blush-200` |
| `ring` | `burgundy-700` |

**Type:**
- `font-display` is Fraunces Variable with the optical-size axis; italics are included. `font-sans` is DM Sans Variable. Both are self-hosted from `@fontsource-variable/*`.
- The sizes, with line height and tracking built in, are `text-display` (68), `text-h1` (48), `text-h2` (32), `text-h3` (24), `text-lead` (18), `text-body` (16), `text-nav` (15), `text-small` (14) and `text-caption` (12).
- `eyebrow-text` gives a 12px uppercase label with +0.18em tracking. Use it only where the label carries information.
- Use `tabular-nums`, or a `<time>` element, for times and numbers.

**Shape and depth:**
- Radius: `rounded-chip` (8), `rounded-field` (12), `rounded-card` (16), `rounded-modal` (24), `rounded-pill`.
- Shadow: `shadow-1`, `shadow-2`, `shadow-3` are DESIGN.md's levels 1 to 3.
- Spacing keeps Tailwind's 4px base: `p-1` is 4px, `p-6` is 24px, `p-24` is 96px.
- `page-container` gives 1200px of content with 20px side padding on mobile and 56px from 1024px up.
- Breakpoints: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. The mobile base is 375.

**Focus.** `focus-ring` gives 2px cream inside 2px burgundy, shown on `:focus-visible`. `focus-ring-dark` is the variant for dark surfaces.

**Motion:**
- `motion-safe:animate-enter` moves an element up, without a fade, so headlines still count for LCP.
- `motion-safe:animate-rise` moves up and fades in, for cards.
- Buttons have a press scale.
- The route change fades the page, via `useEnterOnChange` in `App.jsx`.
- `prefers-reduced-motion` turns all of it off. Always write entrance classes with the `motion-safe:` prefix.

## How old and new CSS coexist

1. **Layer order.** It is `legacy, theme, base, components, utilities`. `index.css` and `App.css` are imported into the lowest layer, `legacy`. Any rule in a higher layer beats any legacy rule, whatever the specificity.
2. **No global reset.** Tailwind's preflight is not loaded. A copy scoped to `.ui` sits in `base`. Every new root has the `ui` class: the navbar, the footer, the Login and Home `<main>`, the dev page, and every portal (dialog, sheet, menu, select, tooltip, toaster). Old pages never get the reset.
3. **Restricted scanning.** Utilities are generated only from the files listed with `@source` in `ui.css`. Old JSX uses class names Tailwind also owns, such as `container` and `eyebrow`. If those files were scanned, the generated utilities would restyle old pages.
4. **Collision guard.** `@source not inline("container")` blocks the one shared name found so far, which shadcn's card markup pulls in. `scripts/check-css-collisions.mjs` fails the check if any generated utility shares a name with a class in the legacy CSS or legacy markup.

Result: with Tailwind loaded and the old navbar still in place, legacy pages were pixel-identical to before. The comparison ran on 10 routes at 375 and 1280 with Playwright; the only difference was 5 pixels of image-load noise.

## Component API (the short version)

```jsx
import { Button } from "@/components/ui/button";
<Button>Book slot</Button>                       // variant: primary (default) | secondary | ghost | destructive | link
<Button size="sm|md|lg|icon" loading disabled /> // every size keeps a 44px minimum target
<Button asChild><Link to="/faculty">Book a professor</Link></Button>

import { Field } from "@/components/ui/field";
<Field label="Thapar email" hint="Only @thapar.edu." error={msg} labelHidden={false} labelAside={...}>
  <Input type="email" />                         // Field wires id, aria-describedby and aria-invalid onto its child
</Field>
<Input search />                                  // the pill search style
<Textarea />
<Select><SelectTrigger><SelectValue placeholder="All years" /></SelectTrigger>
  <SelectContent><SelectItem value="3">3rd year</SelectItem></SelectContent></Select>   // works inside <Field>

<Combobox value={q} onValueChange={setQ} options={[{ value, label, description, group }]}
          status="idle|loading|done|error" onSelect={(option) => ...} />   // the caller filters; arrows, Enter, Escape

<Checkbox checked onCheckedChange />  <Switch checked onCheckedChange />   // 44px hit area around a small control
<Badge variant="lecture|practical|tutorial|elective|pending|reschedule_proposed|confirmed|declined|cancelled|completed|no_show|expired" />
<Card as="section"><CardHeader><CardTitle /><CardDescription /></CardHeader><CardContent /><CardFooter /></Card>
<Tabs value onValueChange><TabsList><TabsTrigger value="a" /></TabsList><TabsContent value="a" /></Tabs>
<Dialog><DialogTrigger asChild>…</DialogTrigger><DialogContent><DialogHeader><DialogTitle /><DialogDescription /></DialogHeader>…<DialogFooter /></DialogContent></Dialog>
<Sheet> … <SheetContent side="right|left|bottom"> … </Sheet>
<DropdownMenu><DropdownMenuTrigger /><DropdownMenuContent><DropdownMenuItem destructive? asChild?>…</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
<Tooltip><TooltipTrigger asChild>…</TooltipTrigger><TooltipContent>Label</TooltipContent></Tooltip>   // TooltipProvider is in App.jsx
toast.success("Appointment confirmed") / toast.error("…") / toast("…")   // from "sonner"; <Toaster /> is in App.jsx
<Skeleton className="h-6 w-2/3" />   // put aria-busy on the region that is loading
<EmptyState icon={CalendarX2} title="No appointments yet" action={<Button …/>}>Body text</EmptyState>
<Avatar name="Neeraj Kumar" src? />
<Table compact caption="Professors"><TableHeader><TableRow><SortableHead direction onSort>Name</SortableHead><TableHead /></TableRow></TableHeader>
  <TableBody><TableRow><TableCell /></TableRow></TableBody></Table>   // compact: 40px rows and a sticky header, for admin
```

Rules every component follows:
- 44px minimum touch targets.
- A visible `focus-visible` ring.
- A disabled state at 45% opacity.
- Errors and statuses always pair an icon with a word.
- Radix handles focus trapping, Escape and focus return for the dialog, the sheet and the menus.

## Signature surfaces

```jsx
<section className="relative isolate overflow-hidden">
  <GrainBackground orbX="88%" orbY="38%" />   {/* the default for light pages */}
  …
</section>
<FlutedGlass className="[--flute-mask:linear-gradient(90deg,#000_0%,transparent_60%)]" />   {/* login and register only */}
<Stipple x="100%" y="100%" />                 {/* empty states, the footer and dividers */}
```

- **Decorative only.** Each surface is `aria-hidden` with `pointer-events: none`. Never put one behind tables, forms, the timetable grid or booking pickers, and use at most one per viewport region.
- **Grain noise.** It is an inline SVG (feTurbulence, `fractalNoise`, `.9`, 3 octaves) drawn into a 200px pattern tile. As a CSS background image, Chrome counted it as the page's LCP element.
- **Phones.** Below 640px the noise is lighter and there is no backdrop blur. Blur is never animated.
- **Reduced transparency.** Under `prefers-reduced-transparency: reduce`, every surface and glass card falls back to a solid colour.

## Adding a page to the new system

1. Build the page from `@/components/ui/*` and tokens only, with no hex values and no legacy classes. Give its root `className="ui …"` and use `page-container` for width.
2. Add the file, or its folder, to the `@source` list in `src/styles/ui.css`. Until it is listed, its Tailwind classes generate nothing.
3. Keep behaviour and routes exactly as they are. Move markup only; leave the data and logic code where it is.
4. Use skeletons for loading, `EmptyState` for empty, `toast` for action feedback and an inline `role="alert"` for form errors.
5. Check:
   1. `npm run lint`, `npm test` and `npm run build`.
   2. `node scripts/check-css-collisions.mjs`.
   3. axe on the page at 375 and 1280: it must be clean.
   4. A keyboard-only pass.
   5. Screenshots at 375, 768 and 1280, then critique, fix and re-shoot.
6. Once a legacy page is fully migrated, delete its legacy CSS block from `App.css`. When the last page is migrated, delete `App.css`, `index.css` and the Inter `<link>` in `index.html`.
