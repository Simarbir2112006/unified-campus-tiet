"""Signup rules for @thapar.edu addresses.

Formats, checked against the professor dataset (docs/STATUS.md, 2026-12-04):
- Student: initial + lastname, an optional 1-2 digit disambiguator, "_", a short
  program code and a 2-digit admission year, e.g. ssandhu_be23@thapar.edu.
- Faculty: firstname.lastname with the same optional disambiguator, e.g.
  ravneet.kaur1@thapar.edu (8 professors in the dataset use a digit suffix).
Many real professor emails follow neither format (msingh@, seema@,
sbawa_phd18@), so signup also rejects any exact professor email.
Each pattern is a fullmatch over disjoint ASCII character classes: linear time.
"""

import re
from datetime import date

STUDENT_EMAIL = re.compile(r"([a-z]+[0-9]{0,2})_([a-z]{2,5})([0-9]{2})@thapar\.edu")
FACULTY_EMAIL = re.compile(r"[a-z]+\.[a-z]+[0-9]{0,2}@thapar\.edu")

# shortcut: only B.E. (4 years) is confirmed; other program codes get no year of
# study until their length is added here.
PROGRAM_YEARS = {"be": 4}


def email_format(email: str) -> str:
    """'student', 'faculty' or 'unrecognised' for an @thapar.edu address."""
    clean = email.strip().lower()
    if STUDENT_EMAIL.fullmatch(clean):
        return "student"
    if FACULTY_EMAIL.fullmatch(clean):
        return "faculty"
    return "unrecognised"


def parse_student_email(email: str) -> tuple[str, int] | None:
    """(program_code, admission_year) for a student-format address, else None."""
    match = STUDENT_EMAIL.fullmatch(email.strip().lower())
    return (match.group(2), 2000 + int(match.group(3))) if match else None


def year_of_study(program_code: str | None, admission_year: int | None, today: date | None = None) -> int | None:
    """Academic years start in July, so in December 2026 a 2023 admit is in
    year 2026 - 2023 + 1 = 4. Capped at the program length; None when the
    program length is unknown or the batch has not started yet."""
    if not admission_year or program_code not in PROGRAM_YEARS:
        return None
    today = today or date.today()
    academic_start = today.year if today.month >= 7 else today.year - 1
    year = academic_start - admission_year + 1
    return min(year, PROGRAM_YEARS[program_code]) if year >= 1 else None
