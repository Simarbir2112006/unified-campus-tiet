import { Link, NavLink, useLocation } from "react-router-dom";
import {
  BookOpenText,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  Inbox,
  LogOut,
  MapPinned,
  Menu,
  PackageSearch,
  ShieldCheck,
  UserRound,
  UsersRound,
  Clock4,
  House,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import { APP_NAME, LOGO_SRC } from "../brand";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const GROUPS = [
  {
    label: "Academics",
    links: [
      { to: "/schedule", label: "Timetable", Icon: CalendarRange },
      { to: "/calendar", label: "Academic Calendar", Icon: CalendarDays },
      { to: "/faculty", label: "Faculty", Icon: BookOpenText },
    ],
  },
  {
    label: "Campus",
    links: [
      { to: "/societies", label: "Societies", Icon: UsersRound },
      { to: "/map", label: "Campus Map", Icon: MapPinned },
      { to: "/lost-found", label: "Lost & Found", Icon: PackageSearch },
    ],
  },
];

function accountLinks(role) {
  if (role === "guest") return []; // guests have no personal pages
  return [
    ...(role === "faculty"
      ? [
          { to: "/requests", label: "Requests", Icon: Inbox },
          { to: "/requests#availability", label: "Availability", Icon: Clock4 },
        ]
      : [{ to: "/appointments", label: "My appointments", Icon: CalendarCheck }]),
    { to: "/profile", label: "Profile", Icon: UserRound },
    ...(role === "admin" ? [{ to: "/admin", label: "Admin", Icon: ShieldCheck }] : []),
  ];
}

const roleLabel = (role) => (role ? role.charAt(0).toUpperCase() + role.slice(1) : "Student");
const isIn = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

function Brand() {
  return (
    <Link to="/" className="focus-ring -ml-1 flex min-h-11 min-w-0 items-center gap-3 rounded-field px-1">
      <img src={LOGO_SRC} alt="" className="h-10 w-auto shrink-0" width="49" height="40" />
      <span className="truncate font-display text-[18px] leading-tight sm:text-[20px] font-semibold text-wine-900 [font-variation-settings:'opsz'_36]">
        {APP_NAME}
      </span>
    </Link>
  );
}

function GroupMenu({ group, pathname }) {
  const current = group.links.some((l) => isIn(pathname, l.to));
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "focus-ring group relative inline-flex min-h-11 items-center gap-1.5 rounded-pill px-4 text-nav font-medium transition-colors",
          "hover:bg-tint data-[state=open]:bg-tint",
          current ? "text-primary" : "text-ink-900"
        )}
      >
        {group.label}
        {current && <span className="sr-only">(current section)</span>}
        <ChevronDown aria-hidden="true" className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
        {current && <span aria-hidden="true" className="absolute inset-x-4 bottom-1.5 h-0.5 rounded-pill bg-primary" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-60">
        {group.links.map(({ to, label, Icon }) => (
          <DropdownMenuItem key={to} asChild>
            <Link to={to} aria-current={isIn(pathname, to) ? "page" : undefined} className="aria-[current=page]:font-semibold aria-[current=page]:text-primary">
              <Icon aria-hidden="true" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu({ user, logout, pathname }) {
  const firstName = (user.full_name || "").split(" ")[0] || "Account";
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="focus-ring inline-flex min-h-11 max-w-56 items-center gap-2 rounded-pill py-1 pr-3 pl-1 transition-colors hover:bg-tint data-[state=open]:bg-tint"
      >
        <span className="sr-only">Account menu for {user.full_name || user.email}</span>
        <Avatar name={user.full_name} className="size-9" />
        <span aria-hidden="true" className="hidden truncate text-nav font-medium text-ink-900 lg:block">
          {firstName}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink-600" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="flex flex-col gap-0.5 pb-2">
          <span className="truncate text-body font-semibold text-ink-900">{user.full_name}</span>
          <span className="truncate">{user.email}</span>
          <span className="text-caption font-semibold text-burgundy-700">{roleLabel(user.role)}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {accountLinks(user.role).map(({ to, label, Icon }) => (
          <DropdownMenuItem key={to} asChild>
            <Link to={to} aria-current={pathname === to ? "page" : undefined}>
              <Icon aria-hidden="true" />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        {user.role !== "guest" && <DropdownMenuSeparator />}
        <DropdownMenuItem onSelect={logout}>
          <LogOut aria-hidden="true" />
          {user.role === "guest" ? "Sign in" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SheetLink({ to, label, Icon, pathname }) {
  const current = to === pathname || (!to.includes("#") && isIn(pathname, to));
  return (
    <SheetClose asChild>
      <NavLink
        to={to}
        aria-current={current ? "page" : undefined}
        className="focus-ring flex min-h-12 items-center gap-3 rounded-field px-3 text-body text-ink-900 hover:bg-tint aria-[current=page]:bg-tint aria-[current=page]:font-semibold aria-[current=page]:text-primary"
      >
        <Icon aria-hidden="true" className="size-5 shrink-0 text-ink-600" />
        {label}
      </NavLink>
    </SheetClose>
  );
}

function MobileMenu({ user, logout, pathname }) {
  const sections = [...GROUPS, ...(user && user.role !== "guest" ? [{ label: "Account", links: accountLinks(user.role) }] : [])];
  return (
    <Sheet>
      <SheetTrigger className="focus-ring grid size-11 place-items-center rounded-pill text-ink-900 hover:bg-tint md:hidden">
        <Menu aria-hidden="true" className="size-6" />
        <span className="sr-only">Open menu</span>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Menu</SheetTitle>
          {user ? (
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={user.full_name} />
              <div className="min-w-0">
                <p className="truncate text-body font-semibold text-ink-900">{user.full_name}</p>
                <SheetDescription className="truncate">
                  {roleLabel(user.role)}, {user.email}
                </SheetDescription>
              </div>
            </div>
          ) : (
            <SheetDescription>Browse the campus app.</SheetDescription>
          )}
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-col gap-6 p-5">
          <SheetLink to="/" label="Home" Icon={House} pathname={pathname} />
          {sections.map((section) => (
            <section key={section.label} aria-labelledby={`sheet-${section.label}`}>
              <h2 id={`sheet-${section.label}`} className="eyebrow-text mb-1 px-3 text-burgundy-700">
                {section.label}
              </h2>
              <ul>
                {section.links.map((link) => (
                  <li key={link.to}>
                    <SheetLink {...link} pathname={pathname} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        {user && (
          <div className="mt-auto border-t border-border p-5">
            <SheetClose asChild>
              <button
                type="button"
                onClick={logout}
                className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-field px-3 text-body text-ink-900 hover:bg-tint"
              >
                <LogOut aria-hidden="true" className="size-5 text-ink-600" />
                {user.role === "guest" ? "Sign in" : "Sign out"}
              </button>
            </SheetClose>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}


function Navbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  return (
    <header className="ui sticky top-0 z-40 border-b border-border bg-cream-50/95 print:hidden">
      <a
        href="#main"
        className="focus-ring sr-only rounded-pill bg-primary px-5 py-3 text-primary-foreground focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>
      <div className="page-container flex h-[72px] items-center gap-2 md:gap-6">
        <Brand />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {GROUPS.map((group) => (
            <GroupMenu key={group.label} group={group} pathname={pathname} />
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {user && user.role !== "guest" && <NotificationBell />}
          {user && (
            <div className="hidden md:block">
              <UserMenu user={user} logout={logout} pathname={pathname} />
            </div>
          )}
          <MobileMenu user={user} logout={logout} pathname={pathname} />
        </div>
      </div>
    </header>
  );
}

export default Navbar;
