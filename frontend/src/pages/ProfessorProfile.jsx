import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Mail, MapPin, UserPlus } from "lucide-react";
import { fetchProfessor } from "../api/professors";
import { fetchAllLocations } from "../api/campus";
import { findLocation } from "../utils/rooms";
import { CreateFacultyAccount } from "../components/FacultyAccountForms";
import { useAuth } from "../context/AuthContext";
import { BookingCard } from "@/components/booking/BookingCard";
import { DetailLayout, ErrorState, PageHeader, PageShell } from "@/components/patterns";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const LINK_LABELS = {
  google_scholar_url: "Google Scholar",
  personal_website_url: "Personal Website",
  linkedin_url: "LinkedIn",
};

const CRUMB = { label: "Faculty", to: "/faculty" };

function Section({ title, children }) {
  return (
    <Card as="section">
      <CardHeader>
        <CardTitle as="h2">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ProfileSkeleton() {
  return (
    <PageShell>
      <div aria-busy="true" className="flex flex-col gap-8">
        <span className="sr-only" role="status">Loading profile…</span>
        <div className="page-container flex flex-col gap-5 pt-8 pb-8 md:pt-12 md:pb-10">
          <Skeleton className="h-5 w-40" />
          <div className="flex items-center gap-4">
            <Skeleton className="size-16 rounded-pill md:size-20" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-10 w-full max-w-md" />
              <Skeleton className="h-5 w-full max-w-xs" />
            </div>
          </div>
        </div>
        <DetailLayout
          main={[<Skeleton key="a" className="h-48 rounded-card" />, <Skeleton key="b" className="h-32 rounded-card" />]}
          side={<Skeleton className="h-96 rounded-card" />}
        />
      </div>
    </PageShell>
  );
}

function ProfessorProfile() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const [creatingAccount, setCreatingAccount] = useState(false);

  const [professor, setProfessor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(null);
  const [locations, setLocations] = useState([]);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    fetchAllLocations().then(setLocations).catch(() => {}); // links are a bonus; the profile works without them
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProfessor() {
      setLoading(true);
      setNotFound(false);
      setError(null);

      try {
        const data = await fetchProfessor(id);
        if (cancelled) return;

        if (data === null) {
          setNotFound(true);
        } else {
          setProfessor(data);
        }
      } catch {
        if (!cancelled) {
          setError("Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProfessor();

    return () => {
      cancelled = true;
    };
  }, [id, reload]);

  if (loading) return <ProfileSkeleton />;

  if (notFound) {
    return (
      <PageShell>
        <PageHeader
          breadcrumb={[CRUMB, { label: "Not found" }]}
          title="Professor not found"
          description="This profile doesn't exist or may have been removed. Find the professor in the directory instead."
          actions={
            <Button asChild variant="secondary">
              <Link to="/faculty">
                <ArrowLeft aria-hidden="true" />
                Back to the directory
              </Link>
            </Button>
          }
        />
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell>
        <PageHeader breadcrumb={[CRUMB, { label: "Profile" }]} title="Faculty profile" />
        <div className="page-container">
          <ErrorState title="Couldn't load this profile" onRetry={() => setReload((r) => r + 1)}>
            {error}
          </ErrorState>
        </div>
      </PageShell>
    );
  }

  const links = [
    ...Object.entries(LINK_LABELS)
      .filter(([field]) => professor[field])
      .map(([field, label]) => ({ label, url: professor[field] })),
    ...(professor.other_links || [])
      .filter((link) => link && link.url)
      .map((link) => ({ label: link.label || "Link", url: link.url })),
  ];

  const cabinLocation = findLocation(locations, professor.cabin);
  const subjects = (professor.subjects || "").split(/[,;]/).map((s) => s.trim()).filter(Boolean);

  const about = [
    ["Department", professor.department],
    ["Designation", professor.designation],
    ["Email", professor.official_email && <a href={`mailto:${professor.official_email}`} className="focus-ring rounded-chip break-all text-primary underline underline-offset-4">{professor.official_email}</a>],
    ["Phone", professor.phone && <a href={`tel:${professor.phone}`} className="focus-ring rounded-chip text-primary underline underline-offset-4 tabular-nums">{professor.phone}</a>],
    ["Cabin", professor.cabin],
  ].filter(([, value]) => value);

  const main = (
    <>
      <Section title="About">
        <dl className="grid gap-4 sm:grid-cols-2">
          {about.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-caption font-semibold text-ink-600">{label}</dt>
              <dd className="break-words text-body text-ink-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {subjects.length > 0 && (
        <Section title="Subjects">
          <ul className="flex flex-wrap gap-2">
            {subjects.map((subject) => (
              <li key={subject}>
                <Badge className="h-auto min-h-7 py-1 whitespace-normal">{subject}</Badge>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {links.length > 0 && (
        <Section title="Research and links">
          <ul className="flex flex-wrap gap-3">
            {links.map((link) => (
              <li key={link.url}>
                <Button asChild variant="secondary" size="sm">
                  <a href={link.url} target="_blank" rel="noreferrer">
                    {link.label}
                    <ExternalLink aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </Button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Stays open after creation so the one-time link can be copied. */}
      {user?.role === "admin" && (!professor.linked_user_id || creatingAccount) && (
        <Card as="section" aria-labelledby="faculty-account-title">
          <CardHeader>
            <CardTitle as="h2" id="faculty-account-title">Faculty account</CardTitle>
            <CardDescription>Give this professor a sign-in linked to this profile.</CardDescription>
          </CardHeader>
          <CardContent>
            {creatingAccount ? (
              <CreateFacultyAccount
                token={token}
                professor={professor}
                onCreated={(created) => setProfessor({ ...professor, linked_user_id: created.user_id })}
                onCancel={() => setCreatingAccount(false)}
              />
            ) : (
              <Button variant="secondary" onClick={() => setCreatingAccount(true)}>
                <UserPlus aria-hidden="true" />
                Create faculty account
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );

  return (
    <PageShell>
      <PageHeader
        breadcrumb={[CRUMB, { label: professor.name }]}
        title={
          <span className="flex items-center gap-4">
            <Avatar name={professor.name} className="size-16 md:size-20 [&>span]:font-display [&>span]:text-h3" />
            <span className="min-w-0 break-words">{professor.name}</span>
          </span>
        }
        description={`${professor.designation} · ${professor.department}`}
        actions={
          (professor.official_email || professor.cabin) && (
            <>
              {professor.official_email && (
                <Button asChild variant="secondary" size="sm">
                  <a href={`mailto:${professor.official_email}`}>
                    <Mail aria-hidden="true" />
                    Email
                  </a>
                </Button>
              )}
              {professor.cabin &&
                (cabinLocation ? (
                  <Button asChild variant="secondary" size="sm">
                    <Link to={`/map?code=${cabinLocation.code}`}>
                      <MapPin aria-hidden="true" />
                      Cabin {professor.cabin}
                      <span className="sr-only">, view on campus map</span>
                    </Link>
                  </Button>
                ) : (
                  <p className="inline-flex min-h-11 items-center gap-2 text-small font-medium text-ink-900">
                    <MapPin aria-hidden="true" className="size-4 text-primary" />
                    Cabin {professor.cabin}
                  </p>
                ))}
            </>
          )
        }
      />
      <DetailLayout
        main={main}
        side={<BookingCard professor={{ id: professor.id, name: professor.name, official_email: professor.official_email, cabin: professor.cabin }} />}
      />
    </PageShell>
  );
}

export default ProfessorProfile;
