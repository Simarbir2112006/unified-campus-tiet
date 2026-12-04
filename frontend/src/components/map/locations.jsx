/* eslint-disable react-refresh/only-export-components -- small shared meta lives next to the components that use it */
import { BedDouble, Building2, FlaskConical, Landmark, MapPin, MapPinOff, School } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const LOCATION_META = {
  building: { label: "Building", Icon: Building2 },
  lab: { label: "Lab", Icon: FlaskConical },
  classroom: { label: "Classroom", Icon: School },
  hostel: { label: "Hostel", Icon: BedDouble },
  facility: { label: "Facility", Icon: Landmark },
};

export const locationMeta = (category) => LOCATION_META[category] || { label: category, Icon: MapPin };

export const hasPin = (l) => l.map_x !== null && l.map_y !== null;

/**
 * The map image with one labelled button per pin. Pins use % positions on a wrapper that is
 * exactly the image's box, so they stay on target at every width.
 */
export function MapCanvas({ image, pins, selectedId, onSelect, selectedRef }) {
  return (
    <div className="relative">
      <img src={image} alt="Campus map of Thapar University" width="4655" height="2246" className="block h-auto w-full rounded-chip" />
      {pins.map((l) => {
        const selected = l.id === selectedId;
        return (
          <button
            key={l.id}
            ref={selected ? selectedRef : undefined}
            type="button"
            // Out of the tab order: pins overlap where buildings cluster, and the list is the
            // equivalent keyboard control (WCAG 2.5.8 "equivalent" exception).
            tabIndex={-1}
            aria-label={l.name}
            aria-pressed={selected}
            title={l.name}
            onClick={() => onSelect(l.id)}
            // Runtime pin position: the only inline style on the page.
            style={{ left: `${l.map_x}%`, top: `${l.map_y}%` }}
            className={cn(
              "focus-ring group absolute grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-pill",
              selected ? "z-20" : "z-10 focus-visible:z-30"
            )}
          >
            {selected ? (
              <span className="grid size-7 place-items-center rounded-pill bg-primary text-primary-foreground shadow-2 ring-[3px] ring-white">
                <MapPin aria-hidden="true" className="size-4" strokeWidth={2.5} />
              </span>
            ) : (
              <span className="size-2 rounded-pill bg-primary ring-[1.5px] ring-white transition-transform group-hover:scale-150 md:size-2.5 md:ring-2" />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Results list: 44px buttons, the selected one marked with a check mark and a tint. */
export function LocationList({ locations, selectedId, onSelect }) {
  return (
    <ul aria-label="Locations" className="flex flex-col gap-1">
      {locations.map((l) => {
        const { label, Icon } = locationMeta(l.category);
        const selected = l.id === selectedId;
        return (
          <li key={l.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(l.id)}
              className={cn(
                "focus-ring flex min-h-11 w-full items-center gap-3 rounded-field border px-3 py-2 text-left transition-colors",
                selected ? "border-primary bg-tint" : "border-transparent hover:bg-tint"
              )}
            >
              <Icon aria-hidden="true" className="size-[18px] shrink-0 text-primary" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold break-words text-ink-900">{l.name}</span>
                <span className="text-small text-ink-600">
                  {label}
                  {l.code ? ` · Code ${l.code}` : ""}
                  {hasPin(l) ? "" : " · Not on the map yet"}
                </span>
              </span>
              {selected && <MapPin aria-hidden="true" className="size-[18px] shrink-0 text-primary" strokeWidth={2.5} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function LocationListSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-2">
      <span role="status" className="sr-only">Loading locations…</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <Skeleton className="size-5 rounded-pill" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Detail card for the selected location (announced politely when it changes). */
export function LocationDetail({ location }) {
  if (!location) {
    return (
      <Card aria-live="polite">
        <CardContent className="flex items-start gap-3">
          <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-body text-ink-600">Choose a location from the list, or a pin on the map, to see where it is.</p>
        </CardContent>
      </Card>
    );
  }
  const { label, Icon } = locationMeta(location.category);
  const pinned = hasPin(location);
  return (
    <Card aria-live="polite">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
            {label}
          </Badge>
          {location.code && <Badge className="bg-wine-900 text-cream-50 tabular-nums">Code {location.code}</Badge>}
        </div>
        <CardTitle as="h2" className="break-words">{location.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-body text-ink-900">
        {location.code && (
          <p>
            Rooms and cabins with code <strong>{location.code}</strong> are in this building.
          </p>
        )}
        {location.description && <p className="break-words text-ink-600">{location.description}</p>}
        <p className="flex items-center gap-2 text-small text-ink-600">
          {pinned ? <MapPin aria-hidden="true" className="size-4 text-primary" /> : <MapPinOff aria-hidden="true" className="size-4" />}
          {pinned ? "Marked with a pin on the map." : "Not marked on the map image yet."}
        </p>
      </CardContent>
    </Card>
  );
}

export function LocationDetailSkeleton() {
  return (
    <Card aria-hidden="true">
      <CardContent className="flex flex-col gap-3">
        <Skeleton className="h-6 w-24 rounded-pill" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </CardContent>
    </Card>
  );
}
