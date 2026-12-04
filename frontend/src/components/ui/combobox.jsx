import { useEffect, useId, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "./input";

function Highlight({ text, needle }) {
  const at = needle ? text.toUpperCase().indexOf(needle.toUpperCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[3px] bg-rose-300/70 px-px text-inherit">{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

/** ARIA combobox (the group-search behaviour): type, then a scrollable listbox
 * grouped by heading, with arrow keys, Enter, Escape and highlighted matches.
 * The caller filters: pass the matching `options` ({ value, label, description,
 * group }) and a `status` of "idle" | "loading" | "done" | "error".
 * Use it inside <Field> so it gets a label, hint and error. */
function Combobox({
  id,
  value,
  onValueChange,
  options,
  onSelect,
  status = "done",
  placeholder,
  emptyText = "No matches.",
  errorText = "Could not load results.",
  listLabel = "Results",
  allowFreeText = true,
  openOnEmpty = false,
  disabled,
  className,
  ...inputProps
}) {
  const autoId = useId();
  const listboxId = `${autoId}-listbox`;
  const optionId = (index) => `${autoId}-option-${index}`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Grouped in the order given, each option keeping its flat index for keyboard focus.
  const sections = [];
  options.forEach((option, index) => {
    const last = sections.at(-1);
    if (last && last.heading === (option.group || "")) last.items.push({ option, index });
    else sections.push({ heading: option.group || "", items: [{ option, index }] });
  });

  useEffect(() => {
    if (active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  // `openOnEmpty`: show the list with no text typed (e.g. a year filter alone narrows the options).
  const wanted = open && (openOnEmpty || value.trim() !== "");
  const showPopup = wanted && status !== "idle";
  const showList = showPopup && options.length > 0;

  function choose(option) {
    setOpen(false);
    setActive(-1);
    onSelect(option);
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current < 0 && step < 0 ? options.length - 1 : (current + step + options.length) % options.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (showList && active >= 0) choose(options[active]);
      else if (allowFreeText && value.trim()) choose({ value: value.trim(), label: value.trim() });
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ink-600" />
      <Input
        {...inputProps}
        id={id}
        search
        role="combobox"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onValueChange(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />

      {showPopup && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-field border border-border bg-white shadow-2">
          {showList ? (
            <div role="listbox" id={listboxId} aria-label={listLabel} className="max-h-[280px] overflow-y-auto p-1.5">
              {sections.map(({ heading, items }, sectionIndex) => (
                <div role="group" key={`${heading}-${sectionIndex}`} aria-labelledby={heading ? `${autoId}-heading-${sectionIndex}` : undefined}>
                  {heading && (
                    <div role="presentation" id={`${autoId}-heading-${sectionIndex}`} className="sticky top-0 bg-white px-3 pt-2 pb-1 text-caption font-semibold text-burgundy-700">
                      {heading}
                    </div>
                  )}
                  {items.map(({ option, index }) => (
                    <div
                      key={option.value}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === active}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-baseline justify-between gap-3 rounded-chip px-3 py-2",
                        index === active ? "bg-tint" : "hover:bg-cream-50"
                      )}
                      onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                      onClick={() => choose(option)}
                    >
                      <span className="font-semibold text-ink-900 tabular-nums">
                        <Highlight text={option.label} needle={value.trim()} />
                      </span>
                      {option.description && <span className="truncate text-small text-ink-600">{option.description}</span>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <p role="status" className={cn("px-4 py-3 text-small", status === "error" ? "text-danger" : "text-ink-600")}>
              {status === "loading" ? "Searching…" : status === "error" ? errorText : emptyText}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export { Combobox };
