import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SearchX, Users } from "lucide-react";
import { fetchCategories, fetchSocieties, SOCIETIES_PAGE_SIZE } from "../api/societies";
import { CategoryBadge } from "../components/societies/CategoryBadge";
import {
  EmptyState,
  ErrorState,
  FilterBar,
  FilterChips,
  PageBody,
  PageHeader,
  PageShell,
  Pager,
  ResultsGrid,
  ResultsGridSkeleton,
} from "@/components/patterns";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";

function SocietyCard({ society }) {
  return (
    <li>
      <Card as="article" className="relative flex h-full flex-col gap-4 p-6 transition-[box-shadow,border-color] hover:border-primary/40 hover:shadow-2">
        <div className="flex items-center gap-4">
          {/* Decorative: the name sits right next to it. */}
          <Avatar name={society.name.replace(/[^\p{L}\p{N}\s]/gu, "")} src={society.logo_url} className="size-14" />
          <CardTitle className="min-w-0 text-lead break-words">
            <Link to={`/societies/${society.id}`} className="focus-ring rounded-chip after:absolute after:inset-0 hover:text-primary">
              {society.name}
            </Link>
          </CardTitle>
        </div>
        {society.description && <p className="line-clamp-3 text-small text-ink-600">{society.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
          <CategoryBadge category={society.category} />
          {society.member_count != null && (
            <span className="inline-flex items-center gap-1.5 text-small text-ink-600 tabular-nums">
              <Users aria-hidden="true" className="size-4" />
              {society.member_count} {society.member_count === 1 ? "member" : "members"}
            </span>
          )}
        </div>
      </Card>
    </li>
  );
}

function Societies() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [categories, setCategories] = useState(["All"]);
  const [societies, setSocieties] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    fetchCategories()
      .then((data) => setCategories(["All", ...data]))
      .catch(() => {
        // Category list is a secondary enhancement; keep default "All" only.
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);

      fetchSocieties({ search, category, page })
        .then((data) => {
          if (cancelled) return;
          setSocieties(data.items);
          setTotal(data.total);
        })
        .catch(() => !cancelled && setError("Couldn't load societies. Check your connection and try again."))
        .finally(() => !cancelled && setLoading(false));
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search, category, page, retryKey]);

  const pageCount = Math.max(1, Math.ceil(total / SOCIETIES_PAGE_SIZE));
  const hasFilters = Boolean(search) || category !== "All";
  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setPage(1);
  };

  return (
    <PageShell>
      <PageHeader
        eyebrow="Campus communities"
        title="Find your community"
        description="Explore the technical, cultural and academic societies around campus."
      />

      <PageBody>
        <section aria-labelledby="societies-heading" className="flex flex-col gap-6">
          <h2 id="societies-heading" className="sr-only">Societies</h2>

          <FilterBar
            search={{
              value: search,
              onChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              placeholder: "Search societies",
              label: "Search societies",
            }}
            count={loading || error ? undefined : `${total} ${total === 1 ? "society" : "societies"}`}
          >
            <FilterChips
              label="Filter by category"
              options={categories.map((c) => ({ value: c, label: c }))}
              value={category}
              onChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
            />
          </FilterBar>

          {loading ? (
            <ResultsGridSkeleton label="Loading societies" />
          ) : error ? (
            <ErrorState title="Couldn't load societies" onRetry={() => setRetryKey((k) => k + 1)}>
              {error}
            </ErrorState>
          ) : societies.length > 0 ? (
            <>
              <ResultsGrid label="Societies">
                {societies.map((society) => (
                  <SocietyCard key={society.id} society={society} />
                ))}
              </ResultsGrid>
              <Pager page={page} pageCount={pageCount} onPageChange={setPage} />
            </>
          ) : (
            <EmptyState
              icon={SearchX}
              title={hasFilters ? "No societies match these filters" : "No societies yet"}
              action={hasFilters && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
            >
              {hasFilters ? "Try another search or category, or clear the filters to see every society." : "Societies will show up here once they're added."}
            </EmptyState>
          )}
        </section>
      </PageBody>
    </PageShell>
  );
}

export default Societies;
