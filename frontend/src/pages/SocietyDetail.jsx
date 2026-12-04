import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Mail, SearchX, Star, Users } from "lucide-react";
import { fetchSociety } from "../api/societies";
import { CategoryBadge } from "../components/societies/CategoryBadge";
import { DetailLayout, EmptyState, ErrorState, PageBody, PageHeader, PageShell, StatTile } from "@/components/patterns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const BACK = { label: "Societies", to: "/societies" };

function Leader({ role, children }) {
  return (
    <div className="relative min-h-10 min-w-0 pl-13">
      <dt className="text-small text-ink-600">
        <span className="absolute top-0 left-0 grid size-10 place-items-center rounded-pill bg-blush-100 text-primary">
          <Star aria-hidden="true" className="size-5" />
        </span>
        {role}
      </dt>
      <dd className="font-medium break-words text-ink-900">{children}</dd>
    </div>
  );
}

function SocietyDetail() {
  const { id } = useParams();

  const [society, setSociety] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadSociety() {
      setLoading(true);
      setNotFound(false);
      setError(null);

      try {
        const data = await fetchSociety(id);
        if (cancelled) return;

        if (data === null) {
          setNotFound(true);
        } else {
          setSociety(data);
        }
      } catch {
        if (!cancelled) {
          setError("Couldn't load this society's page. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSociety();

    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  if (loading) {
    return (
      <PageShell>
        <PageHeader breadcrumb={[BACK, { label: "Society" }]} title="Loading society…" />
        <div aria-busy="true">
          <DetailLayout main={<Skeleton className="h-64 rounded-card" />} side={<Skeleton className="h-48 rounded-card" />} />
        </div>
      </PageShell>
    );
  }

  if (notFound || error) {
    return (
      <PageShell>
        <PageHeader breadcrumb={[BACK, { label: notFound ? "Not found" : "Error" }]} title={notFound ? "Society not found" : "Couldn't load this society"} />
        <PageBody>
          {notFound ? (
            <EmptyState
              icon={SearchX}
              headingLevel="h2"
              title="This society isn't here"
              action={<Button asChild variant="secondary"><Link to="/societies">Back to all societies</Link></Button>}
            >
              Its page doesn't exist or may have been removed.
            </EmptyState>
          ) : (
            <ErrorState title="Something went wrong" onRetry={() => setRetryKey((k) => k + 1)}>
              {error}
            </ErrorState>
          )}
        </PageBody>
      </PageShell>
    );
  }

  const hasLeaders = society.presidents || society.vice_presidents;
  const hasContact = society.email || society.website_url;

  return (
    <PageShell grain={!society.cover_url}>
      {society.cover_url && (
        <div className="page-container pt-6">
          <img src={society.cover_url} alt="" className="aspect-[3/1] w-full rounded-card object-cover shadow-1" />
        </div>
      )}

      <PageHeader breadcrumb={[BACK, { label: society.name }]} title={society.name}>
        <div>
          <CategoryBadge category={society.category} />
        </div>
      </PageHeader>

      <DetailLayout
        main={
          <>
            <Card as="section" aria-labelledby="about-heading">
              <CardHeader>
                <CardTitle as="h2" id="about-heading">About</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-body break-words whitespace-pre-line text-ink-900">{society.description}</p>
              </CardContent>
            </Card>

            {hasLeaders && (
              <Card as="section" aria-labelledby="leaders-heading">
                <CardHeader>
                  <CardTitle as="h2" id="leaders-heading">Who runs it</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="flex flex-col gap-4">
                    {society.presidents && <Leader role="President">{society.presidents}</Leader>}
                    {society.vice_presidents && <Leader role="Vice president">{society.vice_presidents}</Leader>}
                  </dl>
                </CardContent>
              </Card>
            )}
          </>
        }
        side={
          <>
            {society.member_count != null && <StatTile label="Members" value={society.member_count} icon={Users} />}

            <Card as="section" aria-labelledby="contact-heading">
              <CardHeader>
                <CardTitle as="h2" id="contact-heading">Get in touch</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {society.email && (
                  <>
                    <p className="text-small break-all text-ink-600">{society.email}</p>
                    <Button asChild>
                      <a href={`mailto:${society.email}`}>
                        <Mail aria-hidden="true" />
                        Send an email
                      </a>
                    </Button>
                  </>
                )}
                {society.website_url && (
                  <Button asChild variant="secondary">
                    <a href={society.website_url} target="_blank" rel="noreferrer">
                      <ExternalLink aria-hidden="true" />
                      Visit website
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </Button>
                )}
                {!hasContact && <p className="text-small text-ink-600">This society hasn't shared contact details yet.</p>}
              </CardContent>
            </Card>
          </>
        }
      />
    </PageShell>
  );
}

export default SocietyDetail;
