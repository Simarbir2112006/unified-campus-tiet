import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { CalendarDays, ChevronDown, Download, FileImage, FileText, Link2, SearchX, Users } from "lucide-react";
import { toast } from "sonner";
import { fetchAllLocations } from "../api/campus";
import { chooseElective, fetchElectiveChoices, fetchGroupSchedule } from "../api/timetable";
import { useAuth } from "../context/AuthContext";
import { APP_NAME } from "../brand";
import { GROUP_KEY, readSaved, writeSaved } from "../lib/userStorage";
import { buildDisplayEntries } from "../utils/timetable";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState, ErrorState, InlineAlert, PageBody, PageHeader, PageShell } from "@/components/patterns";
import { GroupSearch } from "@/components/timetable/GroupSearch";
import { DayTabs, TimetableSkeleton, WeekGrid } from "@/components/timetable/WeekGrid";
import { buildIcs, istParts } from "@/components/timetable/ics";

const GROUP_INPUT_ID = "timetable-group";

function generatedLabel(date) {
  return `${APP_NAME} timetable · generated ${date.toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}`;
}

function downloadFile(href, filename) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
}

function Timetable() {
  const { group: groupParam } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userRef = useRef(user); // read inside the fetch effect without refetching on every token refresh
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [groupInput, setGroupInput] = useState(groupParam || readSaved(user, GROUP_KEY) || "");
  // Pre-selected from the student's batch (derived from their email) when known.
  const [year, setYear] = useState(user?.year_of_study ?? null);
  const [printedAt, setPrintedAt] = useState(null);
  const [exportAt, setExportAt] = useState(null);
  const [exportError, setExportError] = useState(null);
  const exportRef = useRef(null);
  const [schedule, setSchedule] = useState(null);
  const [choices, setChoices] = useState({});
  const [loading, setLoading] = useState(Boolean(groupParam));
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => istParts());
  const [activeDay, setActiveDay] = useState(() => (now.weekday <= 4 ? now.weekday : 0)); // Monday on weekends
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    fetchAllLocations().then(setLocations).catch(() => {}); // room links are optional
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(istParts()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (!groupParam) return;
      setLoading(true);
      setError(null);
      setNotFound(false);
      Promise.all([fetchGroupSchedule(groupParam), fetchElectiveChoices(groupParam).catch(() => ({}))])
        .then(([sched, ch]) => {
          if (cancelled) return; // another group was opened meanwhile
          if (!sched) {
            setNotFound(true);
            setSchedule(null);
            return;
          }
          setSchedule(sched);
          setChoices(ch);
          writeSaved(userRef.current, GROUP_KEY, sched.group.code);
        })
        .catch((err) => !cancelled && setError(err.message || "Couldn't load this timetable."))
        .finally(() => !cancelled && setLoading(false));
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [groupParam, reloadKey]);

  const displayEntries = useMemo(
    () => (schedule ? buildDisplayEntries(schedule.entries, choices) : []),
    [schedule, choices]
  );

  function goToGroup(code) {
    setGroupInput(code);
    navigate(`/schedule/${encodeURIComponent(code)}`);
  }

  function handlePrint() {
    // Stamp the generation time before the browser snapshots the page for printing.
    flushSync(() => setPrintedAt(new Date()));
    window.print();
  }

  /** PNG of the full week grid at desktop width, also from the mobile view: the grid is
   * rendered off-screen at 1200px, so the page itself never changes. */
  async function handleDownloadPng() {
    setExportError(null);
    const stamp = new Date();
    flushSync(() => setExportAt(stamp));
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(exportRef.current, { backgroundColor: "white", pixelRatio: 2 });
      downloadFile(dataUrl, `timetable-${schedule.group.code}-${stamp.toISOString().slice(0, 10)}.png`);
    } catch {
      setExportError("Couldn't create the image. Try saving as PDF instead.");
    } finally {
      setExportAt(null);
    }
  }

  function handleDownloadIcs() {
    const blob = new Blob([buildIcs(displayEntries, { group: schedule.group.code })], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    downloadFile(url, `${schedule.group.code}-timetable.ics`);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function handleShare() {
    const url = `${window.location.origin}/schedule/${encodeURIComponent(schedule.group.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: url });
    } catch {
      toast("Copy this link to share your timetable", { description: url, duration: 15000 });
    }
  }

  async function handleSaveElective(slotId, courseCode) {
    await chooseElective(schedule.group.code, slotId, courseCode);
    setChoices((prev) => ({ ...prev, [slotId]: courseCode }));
  }

  const group = schedule?.group;
  const today = now.weekday <= 4 ? now.weekday : null;
  const showSchedule = groupParam && schedule && !loading && !error && !notFound;

  return (
    // Print shows only the grid: no header band or its grain (the print-only line names the group).
    <PageShell className="print:pb-0 print:[&>div[aria-hidden]]:hidden">
      <PageHeader
        className="print:hidden"
        title="Timetable"
        description={
          showSchedule
            ? `Group ${group.code}${group.alt_code ? ` (${group.alt_code})` : ""} · ${group.branch_name}`
            : "Find your group to see your week."
        }
      />
      <PageBody>
        <div className="flex flex-col gap-4 print:hidden">
          <GroupSearch
            inputId={GROUP_INPUT_ID}
            value={groupInput}
            onChange={setGroupInput}
            onSelect={goToGroup}
            year={year}
            onYearChange={setYear}
          />
          {showSchedule && (
            <div className="flex flex-wrap gap-3">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="sm" loading={exportAt !== null}>
                    <Download aria-hidden="true" />
                    Download
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="print:hidden">
                  <DropdownMenuItem onSelect={handleDownloadPng}>
                    <FileImage aria-hidden="true" />
                    Image (PNG)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setTimeout(handlePrint, 0)}>
                    <FileText aria-hidden="true" />
                    PDF (print)
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={handleDownloadIcs}>
                    <CalendarDays aria-hidden="true" />
                    Calendar file (.ics)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="secondary" size="sm" onClick={handleShare}>
                <Link2 aria-hidden="true" />
                Share link
              </Button>
            </div>
          )}
          {exportError && <InlineAlert>{exportError}</InlineAlert>}
        </div>

        {!groupParam ? (
          <EmptyState
            icon={Users}
            headingLevel="h2"
            title="Enter your group"
            action={<Button onClick={() => document.getElementById(GROUP_INPUT_ID)?.focus()}>Search for your group</Button>}
          >
            Type your group code, such as 3X14, and pick it from the list. You can also open a shared link.
          </EmptyState>
        ) : loading ? (
          <TimetableSkeleton />
        ) : error ? (
          <ErrorState title="Couldn't load this timetable" onRetry={() => setReloadKey((k) => k + 1)}>
            {error.replace(/\.?$/, ".")} Check your connection and try again.
          </ErrorState>
        ) : notFound ? (
          <EmptyState icon={SearchX} headingLevel="h2" title={`No timetable for “${groupParam}”`}>
            Check the code on your timetable sheet, for example 3C11, or search above and pick your group from the list.
          </EmptyState>
        ) : (
          showSchedule && (
            <section aria-label={`Week timetable for ${group.code}`} className="flex flex-col gap-3">
              <p className="hidden text-small text-ink-600 print:block">
                {group.code} · {generatedLabel(printedAt || new Date())}
              </p>
              <div className="hidden md:block print:block">
                <WeekGrid
                  entries={displayEntries}
                  today={today}
                  nowMinutes={now.minutes}
                  locations={locations}
                  onSaveElective={handleSaveElective}
                  label={`Week grid for ${group.code}`}
                />
              </div>
              <div className="md:hidden print:hidden">
                <DayTabs
                  entries={displayEntries}
                  day={activeDay}
                  onDayChange={setActiveDay}
                  today={today}
                  locations={locations}
                  onSaveElective={handleSaveElective}
                />
              </div>
            </section>
          )
        )}
      </PageBody>

      {exportAt && (
        // Off-screen stage: the PNG is always the 1200px desktop grid. The inner node is captured, without the offset.
        <div aria-hidden="true" style={{ position: "fixed", left: -10000, top: 0 }}>
          <div ref={exportRef} style={{ width: 1200 }} className="flex flex-col gap-4 bg-white p-8">
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-h3 font-semibold text-wine-900">
                {group.code}
                {group.alt_code && <span className="text-body font-normal text-ink-600"> ({group.alt_code})</span>}
                <span className="text-body font-normal text-ink-600"> · {group.branch_name}</span>
              </p>
              <p className="text-small text-ink-600">{generatedLabel(exportAt)}</p>
            </div>
            <WeekGrid entries={displayEntries} locations={locations} onSaveElective={handleSaveElective} label="Week grid" exportMode />
          </div>
        </div>
      )}
    </PageShell>
  );
}

export default Timetable;
