import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Building2, MapPin, SearchX } from "lucide-react";
import { fetchDepartments, fetchProfessors, PROFESSORS_PAGE_SIZE } from "../api/professors";
import { fetchAllLocations } from "../api/campus";
import { findLocation } from "../utils/rooms";
import { DESIGNATIONS, designationGroup } from "../components/faculty/designation";
import { EmptyState, ErrorState, FilterBar, PageBody, PageHeader, PageShell, Pager, ResultsGrid, ResultsGridSkeleton } from "@/components/patterns";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function Professors() {
  // ?search= prefills the box (timetable cards link here with the faculty name).
  const [params] = useSearchParams();
  const [search, setSearch] = useState(() => params.get("search") || "");
  const [department, setDepartment] = useState("All");
  const [designation, setDesignation] = useState("all");
  const [departments, setDepartments] = useState(["All"]);
  const [locations, setLocations] = useState([]);
  const [professors, setProfessors] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    fetchDepartments()
      .then((data) => setDepartments(["All", ...data]))
      .catch(() => {
        // Department list is a secondary enhancement; keep default "All" only.
      });
    fetchAllLocations().then(setLocations).catch(() => {}); // map links are a bonus
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetchProfessors({ search, department, page })
        .then((data) => {
          if (cancelled) return;
          setProfessors(data.items);
          setTotal(data.total);
        })
        .catch(() => !cancelled && setError("Couldn't load professors. Check your connection and try again."))
        .finally(() => !cancelled && setLoading(false));
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search, department, page, reload]);

  const pageCount = Math.max(1, Math.ceil(total / PROFESSORS_PAGE_SIZE));
  // shortcut: the API has no designation filter, so this narrows the loaded page only; add a server param if users need it across pages.
  const visible = designation === "all" ? professors : professors.filter((p) => designationGroup(p.designation) === designation);
  const filtered = search || department !== "All" || designation !== "all";

  function clearFilters() {
    setSearch("");
    setDepartment("All");
    setDesignation("all");
    setPage(1);
  }

  let count = "";
  if (!loading && !error) count = designation === "all" ? total : `${visible.length} of ${professors.length} on this page`;

  return (
    <PageShell>
      <PageHeader title="Faculty directory" description="Find a professor, see their cabin and book a meeting." />
      <PageBody>
        <div className="flex flex-col gap-2">
          <FilterBar
            search={{
              value: search,
              onChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              placeholder: "Name, department or subject",
              label: "Search faculty",
            }}
            count={count}
            countLabel="professors"
          >
            <Select
              value={department}
              onValueChange={(value) => {
                setDepartment(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Department" className="md:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {departments.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item === "All" ? "All departments" : item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={designation} onValueChange={setDesignation}>
              <SelectTrigger aria-label="Designation" className="md:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DESIGNATIONS.map((d) => (
                  <SelectItem key={d.value} value={d.value}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterBar>
          {designation !== "all" && <p className="px-1 text-small text-ink-600">Designation narrows the professors on this page only.</p>}
        </div>

        {loading ? (
          <ResultsGridSkeleton label="Loading professors" />
        ) : error ? (
          <ErrorState title="Couldn't load professors" onRetry={() => setReload((r) => r + 1)}>
            Check your connection and try again.
          </ErrorState>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            headingLevel="h2"
            title="No professors found"
            className="rounded-card border border-border bg-white"
            action={filtered && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
          >
            {filtered ? "No one matches these filters. Try another name or clear the filters." : "The directory is empty for now."}
          </EmptyState>
        ) : (
          <ResultsGrid label="Professors">
            {visible.map((professor) => {
              const cabinLocation = findLocation(locations, professor.cabin);
              return (
                <li key={professor.id}>
                  <Card className="relative flex h-full flex-col gap-4 p-6 transition-[box-shadow,border-color] hover:border-primary/40 hover:shadow-2">
                    <div className="flex items-start gap-4">
                      <Avatar name={professor.name} className="size-12" />
                      <div className="flex min-w-0 flex-col gap-1">
                        <h2 className="font-display text-lead font-semibold break-words text-wine-900">
                          <Link
                            to={`/faculty/${professor.id}`}
                            className="focus-ring rounded-chip underline-offset-4 after:absolute after:inset-0 after:rounded-card hover:text-primary hover:underline"
                          >
                            {professor.name}
                          </Link>
                        </h2>
                        <p className="text-small break-words text-ink-600">{professor.designation}</p>
                      </div>
                    </div>
                    <p className="flex items-start gap-2 text-small text-ink-600">
                      <Building2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                      <span className="min-w-0 break-words">{professor.department}</span>
                    </p>
                    {professor.cabin &&
                      (cabinLocation ? (
                        <Link
                          to={`/map?code=${cabinLocation.code}`}
                          className="focus-ring relative z-10 -my-2 inline-flex min-h-11 items-center gap-2 self-start rounded-chip text-small font-medium text-primary underline-offset-4 hover:underline"
                        >
                          <MapPin aria-hidden="true" className="size-4 shrink-0" />
                          Cabin {professor.cabin}
                          <span className="sr-only">, view on campus map</span>
                        </Link>
                      ) : (
                        <p className="flex items-center gap-2 text-small text-ink-600">
                          <MapPin aria-hidden="true" className="size-4 shrink-0 text-primary" />
                          Cabin {professor.cabin}
                        </p>
                      ))}
                  </Card>
                </li>
              );
            })}
          </ResultsGrid>
        )}

        {!loading && !error && <Pager page={page} pageCount={pageCount} onPageChange={setPage} />}
      </PageBody>
    </PageShell>
  );
}

export default Professors;
