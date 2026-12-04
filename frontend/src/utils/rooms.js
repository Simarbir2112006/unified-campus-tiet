/** Building code for a professor cabin or timetable room, used to link
 * them to campus map locations:
 *   "322, Block C" -> "C", "212, CSED" -> "CSED", "L102" -> "L", "LT101" -> "LT",
 *   "NA1(G201)" -> "G".
 * Lab codes with no building (e.g. "TA1") resolve to a code with no matching
 * location, so they simply don't get a link. */
export function buildingCode(text) {
  if (!text) return null;
  const block = /\bBlock\s+([A-Za-z]+)\b/.exec(text);
  if (block) return block[1].toUpperCase();
  const afterComma = /,\s*([A-Za-z]+)\s*$/.exec(text);
  if (afterComma) return afterComma[1].toUpperCase();
  const inner = /\(([^)]+)\)/.exec(text);
  const room = (inner ? inner[1] : text).trim();
  const prefix = /^([A-Za-z]+)\d/.exec(room);
  return prefix ? prefix[1].toUpperCase() : null;
}

export function findLocation(locations, text) {
  const code = buildingCode(text);
  return (code && locations.find((loc) => loc.code === code)) || null;
}
