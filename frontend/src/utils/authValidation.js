// Client copies of the signup rules; the backend (app/core/security.py
// is_valid_full_name, app/core/email_rules.py) is the authority.
export const NAME_MAX = 70;
export const PASSWORD_MIN = 8;

// Letters from any script, combining marks (Devanagari/Gurmukhi vowel signs),
// spaces and . ' - plus U+2019, the curly apostrophe phone keyboards type.
// One repeated character class, so linear time on any input.
const NAME_CHARS = /^[\p{L}\p{M} .'’-]+$/u;
const HAS_LETTER = /\p{L}/u;

export function isValidFullName(name) {
  const clean = name.trim();
  const length = [...clean].length; // code points, as the backend counts
  return length >= 2 && length <= NAME_MAX && NAME_CHARS.test(clean) && HAS_LETTER.test(clean);
}

const FACULTY_EMAIL = /^[a-z]+\.[a-z]+[0-9]{0,2}@thapar\.edu$/;

/** firstname.lastname@thapar.edu: faculty accounts are created by an admin. */
export function isFacultyFormatEmail(email) {
  return FACULTY_EMAIL.test(email.trim().toLowerCase());
}
