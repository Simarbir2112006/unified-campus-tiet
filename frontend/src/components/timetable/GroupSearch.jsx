import { useEffect, useMemo, useState } from "react";
import { searchGroups } from "@/api/timetable";
import { groupHeading, normalizeGroupCode } from "@/utils/timetable";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th" };

/** Year filter + group combobox (grouped by year and section) + View. Enter on free text opens that group. */
export function GroupSearch({ inputId, value, onChange, onSelect, year, onYearChange }) {
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const needle = normalizeGroupCode(value);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (!needle && !year) {
        setStatus("idle");
        return;
      }
      setStatus("loading");
      searchGroups(needle, year)
        .then((groups) => {
          if (cancelled) return;
          setResults(groups);
          setStatus("done");
        })
        .catch(() => !cancelled && setStatus("error"));
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [needle, year]);

  // Display order: by year/section heading, then code.
  const options = useMemo(
    () =>
      [...results]
        .sort((a, b) => groupHeading(a).localeCompare(groupHeading(b)) || a.code.localeCompare(b.code))
        .map((group) => ({ value: group.code, label: group.code, description: group.branch_name, group: groupHeading(group) })),
    [results]
  );

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field label="Year" className="sm:w-40">
        <Select value={year ? String(year) : "all"} onValueChange={(v) => onYearChange(v === "all" ? null : Number(v))}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All years</SelectItem>
            {[1, 2, 3, 4].map((y) => (
              <SelectItem key={y} value={String(y)}>
                {ORDINAL[y]} year
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Group" id={inputId} className="min-w-0 flex-1">
        <Combobox
          value={value}
          onValueChange={onChange}
          options={options}
          status={status}
          openOnEmpty={Boolean(year)}
          onSelect={(option) => onSelect(option.value)}
          placeholder="Enter group, e.g. 3X14"
          listLabel="Groups"
          emptyText={value.trim() ? `No groups match "${value.trim()}"${year ? ` in ${ORDINAL[year]} year` : ""}.` : "No groups found."}
          errorText="Couldn't load groups. Check your connection and try again."
        />
      </Field>
      <Button onClick={() => value.trim() && onSelect(value.trim())}>View</Button>
    </div>
  );
}
