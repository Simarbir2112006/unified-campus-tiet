export const DESIGNATIONS = [
  { value: "all", label: "All designations" },
  { value: "professor", label: "Professor" },
  { value: "associate", label: "Associate professor" },
  { value: "assistant", label: "Assistant professor" },
  { value: "other", label: "Other" },
];

// Raw titles vary ("Asstt. Professor", "Assoc. Prof.", "Professor & Associate Dean"), so group by the leading word.
export function designationGroup(text = "") {
  const t = text.replace(/^\([^)]*\)\s*/, "").trim().toLowerCase();
  if (t.startsWith("assoc")) return "associate";
  if (t.startsWith("ass")) return "assistant";
  if (t.startsWith("prof")) return "professor";
  return "other";
}
