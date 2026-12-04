import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DetailLayout, EmptyState, ErrorState, FilterBar, PageHeader, PageShell } from "@/components/patterns";
import {
  LOCATION_META,
  LocationDetail,
  LocationDetailSkeleton,
  LocationList,
  LocationListSkeleton,
  MapCanvas,
  hasPin,
} from "@/components/map/locations";
import campusMapImage from "../assets/campus-map.png";
import { LOCATION_CATEGORIES, fetchAllLocations } from "../api/campus";

function matches(location, text) {
  const needle = text.trim().toLowerCase();
  if (!needle) return true;
  return [location.name, location.code, location.category, location.description].some((v) => v && v.toLowerCase().includes(needle));
}

function CampusMap() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") || "";
  const category = params.get("category") || "All";
  const selectedId = Number(params.get("id")) || null;
  const code = params.get("code");

  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const pinRef = useRef(null);

  useEffect(() => {
    fetchAllLocations()
      .then((items) => {
        setLocations(items);
        setError(null);
      })
      .catch((err) => setError(err.message || "Could not load locations."))
      .finally(() => setLoading(false));
  }, [reload]);

  function retry() {
    setLoading(true);
    setReload((n) => n + 1);
  }

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "" || v === "All") next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  }

  // ?code=C (from a cabin or timetable room link) selects that building.
  const selected =
    locations.find((l) => l.id === selectedId) || (code && locations.find((l) => l.code === code.toUpperCase())) || null;
  const visible = locations.filter((l) => (category === "All" || l.category === category) && matches(l, search));
  // The selected pin stays on the map even when the filters hide it from the list.
  const pins = visible.filter(hasPin);
  if (selected && hasPin(selected) && !pins.includes(selected)) pins.push(selected);
  const select = (id) => update({ id, code: null });

  // On phones the map sits above the list; bring the pin into view when the selection changes.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    pinRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" });
  }, [selected?.id]);

  return (
    <PageShell>
      <PageHeader title="Campus map" description="Find buildings, classrooms, labs, hostels and facilities across campus." />

      <div className="page-container mb-8">
        <FilterBar
          search={{ value: search, onChange: (v) => update({ q: v }), placeholder: "Search a building, code or type", label: "Search locations" }}
          count={loading || error ? undefined : visible.length}
          countLabel="locations"
        >
          <Select value={category} onValueChange={(v) => update({ category: v })}>
            <SelectTrigger aria-label="Category" className="md:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All categories</SelectItem>
              {LOCATION_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>{LOCATION_META[c]?.label || c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterBar>
      </div>

      <DetailLayout
        main={
          <Card as="section" aria-label="Map" className="p-2 md:p-3">
            <MapCanvas image={campusMapImage} pins={pins} selectedId={selected?.id} onSelect={select} selectedRef={pinRef} />
          </Card>
        }
        side={
          error ? (
            <ErrorState title="Couldn't load locations" onRetry={retry}>
              Check your connection and try again.
            </ErrorState>
          ) : (
            <>
              {loading ? <LocationDetailSkeleton /> : <LocationDetail location={selected} />}
              <Card as="section" aria-labelledby="map-results">
                <CardHeader className="pb-3">
                  <CardTitle as="h2" id="map-results" className="text-lead">Locations</CardTitle>
                </CardHeader>
                <CardContent className="max-h-[26rem] overflow-y-auto px-3 pt-0 pb-3">
                  {loading ? (
                    <LocationListSkeleton />
                  ) : visible.length === 0 ? (
                    <EmptyState
                      icon={SearchX}
                      title="No locations found"
                      action={
                        <Button variant="secondary" size="sm" onClick={() => update({ q: null, category: null })}>
                          Clear filters
                        </Button>
                      }
                    >
                      Nothing matches this search. Try a building name, a room code such as LT or a category.
                    </EmptyState>
                  ) : (
                    <LocationList locations={visible} selectedId={selected?.id} onSelect={select} />
                  )}
                </CardContent>
              </Card>
            </>
          )
        }
      />
    </PageShell>
  );
}

export default CampusMap;
