// Dev-only gallery at /dev/components (never in production builds: see App.jsx).
// Every component in every state, side by side. data-force="hover|active|focus"
// on a wrapper shows that state without a pointer.
import { useState } from "react";
import { CalendarX2, Plus, Search, Settings, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { BADGES } from "@/components/ui/badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { SortableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { FlutedGlass, GrainBackground, Stipple } from "@/components/surfaces";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AuthContext } from "@/context/AuthContext";

const STATES = ["default", "hover", "active", "focus", "disabled", "loading"];
const COLORS = ["wine-950", "wine-900", "burgundy-800", "burgundy-700", "garnet-500", "rose-300", "blush-200", "blush-100", "cream-50", "ink-900", "ink-600", "champagne-400", "champagne-200", "success", "warning", "info", "danger", "neutral", "practical"];
const TYPE = [
  ["display", "font-display text-display font-semibold", "Fraunces display 68"],
  ["h1", "font-display text-h1 font-semibold", "Heading one 48"],
  ["h2", "font-display text-h2 font-semibold", "Heading two 32"],
  ["h3", "font-display text-h3 font-semibold", "Heading three 24"],
  ["lead", "text-lead", "Lead 18: the opening line of a page."],
  ["body", "text-body", "Body 16: DM Sans for everything you read and click."],
  ["small", "text-small", "Small 14: hints and secondary details."],
  ["caption", "text-caption uppercase tracking-caption font-semibold", "Caption 12"],
];
const GROUPS = [
  { value: "3C11", label: "3C11", description: "Computer Engg", group: "3rd year, C" },
  { value: "3C12", label: "3C12", description: "Computer Engg", group: "3rd year, C" },
  { value: "3C13", label: "3C13", description: "Computer Engg", group: "3rd year, C" },
  { value: "3E11", label: "3E11", description: "Electronics", group: "3rd year, E" },
  { value: "2C11", label: "2C11", description: "Computer Engg", group: "2nd year, C" },
];
const ROWS = [
  { name: "Dr. Neeraj Kumar", dept: "Computer Science", cabin: "C-207", status: "confirmed" },
  { name: "Dr. Maninder Singh", dept: "Computer Science", cabin: "C-114", status: "pending" },
  { name: "Dr. Anjali Sharma Bhardwaj-Venkataraman", dept: "Electronics and Communication", cabin: "E-301", status: "reschedule_proposed" },
];
// A fake signed-in user so the shell renders here without a session.
const DEV_AUTH = {
  user: { full_name: "Gurpreet Kaur Sandhu Dhillon Randhawa", email: "gurpreet.kaur.sandhu.dhillon@thapar.edu", role: "admin" },
  logout: () => toast("Sign out (preview only)"),
};

function Section({ id, title, note, children }) {
  return (
    <section aria-labelledby={id} className="border-t border-blush-200 py-10">
      <h2 id={id} className="font-display text-h2 font-semibold text-wine-900">
        {title}
      </h2>
      {note && <p className="mt-1 max-w-2xl text-small text-ink-600">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Cell({ label, force, children, className }) {
  return (
    <div className={className}>
      <p className="mb-2 text-caption font-semibold text-ink-600">{label}</p>
      <div data-force={force} className="flex flex-wrap items-center gap-3">
        {children}
      </div>
    </div>
  );
}

function ButtonRow({ variant }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {STATES.map((state) => (
        <Cell key={state} label={state} force={["hover", "active", "focus"].includes(state) ? state : undefined}>
          <Button variant={variant} disabled={state === "disabled"} loading={state === "loading"}>
            {variant === "destructive" ? "Delete" : "Book slot"}
          </Button>
        </Cell>
      ))}
    </div>
  );
}

function ComboboxDemo({ status = "done" }) {
  const [query, setQuery] = useState("3C");
  const [picked, setPicked] = useState(null);
  const options = GROUPS.filter((g) => g.label.includes(query.trim().toUpperCase()));
  return (
    <Field label="Group code" hint={picked ? `Picked ${picked}` : "Try 3C, then arrow keys and Enter."}>
      <Combobox value={query} onValueChange={setQuery} options={status === "done" ? options : []} status={status} onSelect={(o) => setPicked(o.value)} placeholder="Enter group, e.g. 3X14" listLabel="Groups" />
    </Field>
  );
}

function SortableTable({ compact }) {
  const [direction, setDirection] = useState("ascending");
  const rows = [...ROWS].sort((a, b) => (direction === "ascending" ? 1 : -1) * a.name.localeCompare(b.name));
  return (
    <Table compact={compact} caption={compact ? "Professors, compact admin table" : "Professors"}>
      <TableHeader>
        <TableRow>
          <SortableHead direction={direction} onSort={() => setDirection(direction === "ascending" ? "descending" : "ascending")}>
            Name
          </SortableHead>
          <TableHead>Department</TableHead>
          <TableHead>Cabin</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.name}>
            <TableCell className="font-medium">{r.name}</TableCell>
            <TableCell>{r.dept}</TableCell>
            <TableCell className="tabular-nums">{r.cabin}</TableCell>
            <TableCell>
              <Badge variant={r.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function ComponentsPage() {
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(true);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="ui min-h-dvh bg-cream-50">
        <AuthContext.Provider value={DEV_AUTH}>
          <Navbar />
        </AuthContext.Provider>

        <main className="page-container py-12">
          <p className="eyebrow-text text-burgundy-700">Development only</p>
          <h1 className="mt-2 font-display text-h1 font-semibold text-wine-900">Components</h1>
          <p className="mt-3 max-w-2xl text-lead text-ink-600">
            Every component and state in the new system. Tokens, API and how to add a page: docs/UI_FOUNDATION.md.
          </p>

          <Section id="s-tokens" title="Tokens" note="Colours from DESIGN.md. No other colours exist in the new system.">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {COLORS.map((c) => (
                <li key={c} className="overflow-hidden rounded-field border border-blush-200 bg-white">
                  <span className="block h-14" style={{ background: `var(--color-${c})` }} />
                  <span className="block px-3 py-2 text-caption font-semibold text-ink-900">{c}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-4">
              {TYPE.map(([name, cls, sample]) => (
                <div key={name} className="grid items-baseline gap-2 sm:grid-cols-[6rem_1fr]">
                  <span className="text-caption font-semibold text-ink-600">{name}</span>
                  <span className={`${cls} text-wine-900`}>{sample}</span>
                </div>
              ))}
              <p className="text-body text-ink-900 tabular-nums">Tabular numerals: 8:00 AM, 10:50 AM, 11:40 AM, 1:30 PM</p>
            </div>
            <div className="mt-8 flex flex-wrap gap-6">
              {["shadow-1", "shadow-2", "shadow-3"].map((s) => (
                <div key={s} className={`grid size-28 place-items-center rounded-card bg-white text-caption font-semibold text-ink-600 ${s}`}>
                  {s}
                </div>
              ))}
              {["rounded-chip", "rounded-field", "rounded-card", "rounded-modal", "rounded-pill"].map((r) => (
                <div key={r} className={`grid h-28 w-36 place-items-center border border-blush-200 bg-blush-100 text-caption font-semibold text-wine-900 ${r}`}>
                  {r}
                </div>
              ))}
            </div>
          </Section>

          <Section id="s-button" title="Button" note="Pill, 44px minimum. Variants: primary, secondary, ghost, destructive, link.">
            <div className="flex flex-col gap-8">
              {["primary", "secondary", "ghost", "destructive", "link"].map((v) => (
                <div key={v}>
                  <h3 className="mb-3 text-body font-semibold text-ink-900">{v}</h3>
                  <ButtonRow variant={v} />
                </div>
              ))}
              <Cell label="sizes and icons">
                <Button size="sm">Small</Button>
                <Button>Medium</Button>
                <Button size="lg">Large</Button>
                <Button variant="secondary">
                  <Plus aria-hidden="true" /> With icon
                </Button>
                <Button size="icon" variant="ghost" aria-label="Settings">
                  <Settings aria-hidden="true" />
                </Button>
                <Button size="icon" variant="destructive" aria-label="Delete">
                  <Trash2 aria-hidden="true" />
                </Button>
              </Cell>
            </div>
          </Section>

          <Section id="s-inputs" title="Inputs" note="Label always present; errors pair an icon with text.">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <Field label="Default" hint="Hint text sits under the field.">
                <Input placeholder="name@thapar.edu" />
              </Field>
              <div data-force="hover">
                <Field label="Hover">
                  <Input defaultValue="name@thapar.edu" />
                </Field>
              </div>
              <div data-force="focus">
                <Field label="Focus">
                  <Input defaultValue="name@thapar.edu" />
                </Field>
              </div>
              <Field label="Disabled">
                <Input defaultValue="Read only for now" disabled />
              </Field>
              <Field label="Error" error="Only @thapar.edu addresses can sign in.">
                <Input defaultValue="name@gmail.com" />
              </Field>
              <Field label="Search (pill)" labelHidden>
                <div className="relative">
                  <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ink-600" />
                  <Input search placeholder="Search faculty" />
                </div>
              </Field>
              <Field label="Textarea" hint="Tell the professor what you want to discuss.">
                <Textarea placeholder="Purpose of the meeting" />
              </Field>
              <Field label="Textarea with error" error="Write at least 10 characters.">
                <Textarea defaultValue="Hi" />
              </Field>
              <Field label="Textarea disabled">
                <Textarea disabled defaultValue="Locked after the meeting is confirmed." />
              </Field>
            </div>

            <h3 className="mt-10 mb-4 text-body font-semibold text-ink-900">Select</h3>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                ["Default", {}],
                ["Disabled", { disabled: true }],
              ].map(([label, props]) => (
                <Field key={label} label={label}>
                  <Select {...props}>
                    <SelectTrigger>
                      <SelectValue placeholder="All years" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Year</SelectLabel>
                        {["1st year", "2nd year", "3rd year", "4th year"].map((y) => (
                          <SelectItem key={y} value={y}>
                            {y}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              ))}
              <div data-force="focus">
                <Field label="Focus">
                  <Select defaultValue="3rd year">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3rd year">3rd year</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field label="Error" error="Choose a year.">
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="All years" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1st year</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <h3 className="mt-10 mb-4 text-body font-semibold text-ink-900">Combobox (group search)</h3>
            <div className="grid gap-6 md:grid-cols-3">
              <ComboboxDemo />
              <ComboboxDemo status="loading" />
              <ComboboxDemo status="error" />
            </div>

            <h3 className="mt-10 mb-4 text-body font-semibold text-ink-900">Checkbox and switch</h3>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Cell label="checkbox: default, checked, indeterminate">
                <Checkbox aria-label="Unchecked" />
                <Checkbox aria-label="Checked" checked={checked} onCheckedChange={setChecked} />
                <Checkbox aria-label="Indeterminate" checked="indeterminate" />
              </Cell>
              <Cell label="checkbox: hover, focus" force="focus">
                <Checkbox aria-label="Focused" defaultChecked />
              </Cell>
              <Cell label="checkbox: disabled, error">
                <Checkbox aria-label="Disabled" disabled />
                <Checkbox aria-label="Disabled checked" disabled defaultChecked />
                <Checkbox aria-label="Error" aria-invalid />
              </Cell>
              <Cell label="with a label">
                <div className="flex min-h-11 items-center gap-3">
                  <Checkbox id="dev-remember" defaultChecked />
                  <Label htmlFor="dev-remember">Remember my group</Label>
                </div>
              </Cell>
              <Cell label="switch: off, on, disabled">
                <Switch aria-label="Off" />
                <Switch aria-label="On" checked={on} onCheckedChange={setOn} />
                <Switch aria-label="Disabled" disabled />
                <Switch aria-label="Disabled on" disabled defaultChecked />
              </Cell>
              <Cell label="switch: focus" force="focus">
                <Switch aria-label="Focused" defaultChecked />
                <Label className="text-ink-600">Auto-confirm bookings</Label>
              </Cell>
            </div>
          </Section>

          <Section id="s-badge" title="Badge" note="Class types and appointment statuses. Every badge has an icon and a word.">
            <div className="flex flex-wrap gap-3">
              {Object.keys(BADGES)
                .filter((k) => k !== "neutral")
                .map((k) => (
                  <Badge key={k} variant={k} />
                ))}
              <Badge>Holiday</Badge>
            </div>
          </Section>

          <Section id="s-surfaces-small" title="Card, tabs, avatar, skeleton, empty state">
            <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
              <Card>
                <CardHeader>
                  <CardTitle>Dr. Neeraj Kumar</CardTitle>
                  <CardDescription>Computer Science, cabin C-207</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Badge variant="lecture" />
                  <Badge variant="confirmed" />
                </CardContent>
                <CardFooter>
                  <Button size="sm">Book a slot</Button>
                  <Button size="sm" variant="ghost">
                    Profile
                  </Button>
                </CardFooter>
              </Card>

              <Card className="p-6">
                <Tabs defaultValue="week">
                  <TabsList className="w-full" aria-label="Timetable view">
                    <TabsTrigger value="week">Week</TabsTrigger>
                    <TabsTrigger value="day">Day</TabsTrigger>
                    <TabsTrigger value="off" disabled>
                      Exams
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="week" className="pt-4 text-body text-ink-600">
                    The five-day grid.
                  </TabsContent>
                  <TabsContent value="day" className="pt-4 text-body text-ink-600">
                    A single day as a list.
                  </TabsContent>
                </Tabs>
                <div className="mt-6 flex flex-wrap items-center gap-3" data-force="focus">
                  <p className="text-caption font-semibold text-ink-600">focus:</p>
                  <Tabs defaultValue="a">
                    <TabsList aria-label="Focus demo">
                      <TabsTrigger value="a">Sign in</TabsTrigger>
                      <TabsTrigger value="b">Create account</TabsTrigger>
                    </TabsList>
                    <TabsContent value="a" className="sr-only">Sign in panel</TabsContent>
                    <TabsContent value="b" className="sr-only">Create account panel</TabsContent>
                  </Tabs>
                </div>
                <div className="mt-6 flex items-center gap-3">
                  <Avatar name="Neeraj Kumar" />
                  <Avatar name="Simran" className="size-12" />
                  <Avatar name="" />
                  <span className="min-w-0 truncate text-small text-ink-900">Gurpreet Kaur Sandhu Dhillon Randhawa</span>
                </div>
              </Card>

              <Card className="flex flex-col gap-3 p-6" aria-busy="true">
                <p className="text-caption font-semibold text-ink-600">skeleton (loading)</p>
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-20 rounded-card" />
              </Card>
            </div>
            <Card className="mt-6">
              <EmptyState
                icon={CalendarX2}
                title="No appointments yet"
                action={
                  <Button asChild size="sm">
                    <a href="#s-surfaces-small">Find a professor</a>
                  </Button>
                }
              >
                Book a slot with a professor and it will show up here.
              </EmptyState>
            </Card>
          </Section>

          <Section id="s-overlays" title="Dialog, sheet, dropdown menu, tooltip, toast" note="Focus moves in, is trapped, Escape closes and focus returns to the trigger.">
            <div className="flex flex-wrap gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary">Open dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Cancel this appointment?</DialogTitle>
                    <DialogDescription>Dr. Neeraj Kumar will be told. You can book another slot afterwards.</DialogDescription>
                  </DialogHeader>
                  <Field label="Reason (optional)">
                    <Textarea placeholder="Let them know why" />
                  </Field>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="ghost">Keep it</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button variant="destructive" onClick={() => toast.success("Appointment cancelled")}>
                        Cancel appointment
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="secondary">Open sheet</Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Filters</SheetTitle>
                    <SheetDescription>Narrow the faculty list.</SheetDescription>
                  </SheetHeader>
                  <div className="flex flex-col gap-4 p-5">
                    <Field label="Department">
                      <Input placeholder="Computer Science" />
                    </Field>
                  </div>
                </SheetContent>
              </Sheet>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">Open menu</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuLabel>Signed in as Gurpreet</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>
                    <UserRound aria-hidden="true" /> Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled>
                    <Settings aria-hidden="true" /> Settings (disabled)
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive>
                    <Trash2 aria-hidden="true" /> Delete report
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Room details">
                    <Search aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Room details</TooltipContent>
              </Tooltip>

              <Button variant="ghost" onClick={() => toast.success("Appointment confirmed", { description: "Mon 8 Dec, 10:00 AM with Dr. Neeraj Kumar" })}>
                Toast: success
              </Button>
              <Button variant="ghost" onClick={() => toast.error("Could not save. Check your connection and try again.")}>
                Toast: error
              </Button>
              <Button variant="ghost" onClick={() => toast("Reminder set for 9:50 AM")}>
                Toast: info
              </Button>
            </div>
          </Section>

          <Section id="s-table" title="Table" note="Default and the compact admin variant (40px rows, sticky header, sortable).">
            <div className="flex flex-col gap-6">
              <SortableTable />
              <SortableTable compact />
            </div>
          </Section>

          <Section id="s-signature" title="Signature surfaces" note="Decorative only, one per region, never behind dense data. Solid fallbacks under prefers-reduced-transparency.">
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="relative isolate flex h-72 items-end overflow-hidden rounded-modal p-6">
                <GrainBackground orbX="70%" orbY="30%" />
                <p className="font-display text-h3 font-semibold text-wine-900">Grainy gradient</p>
              </div>
              <div className="relative isolate flex h-72 items-end overflow-hidden rounded-modal p-6">
                <FlutedGlass />
                <p className="font-display text-h3 font-semibold text-cream-50">
                  Fluted glass <em className="font-normal text-rose-300">login only</em>
                </p>
              </div>
              <div className="relative isolate flex h-72 items-end overflow-hidden rounded-modal border border-blush-200 bg-white p-6">
                <Stipple />
                <p className="font-display text-h3 font-semibold text-wine-900">Stipple</p>
              </div>
            </div>
          </Section>

          <Section id="s-motion" title="Motion" note="One entrance per page, press feedback on buttons, a short fade between routes. All off under prefers-reduced-motion.">
            <MotionDemo />
          </Section>
        </main>

        <Footer />
        <Toaster />
      </div>
    </TooltipProvider>
  );
}

function MotionDemo() {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-col items-start gap-4">
      <Button variant="secondary" onClick={() => setRun(run + 1)}>
        Replay entrance
      </Button>
      <div key={run} className="flex gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 w-24 rounded-card bg-blush-100 motion-safe:animate-enter" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}
