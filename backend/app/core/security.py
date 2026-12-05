import html
import re
import time
import unicodedata
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import get_settings

settings = get_settings()

pwd_context = CryptContext(
    schemes=["pbkdf2_sha256", "bcrypt"],
    deprecated="auto",
)

ALGORITHM = "HS256"

# ============================================================================
# SECURITY REGEX & SIGNATURES (SQLi & XSS Prevention)
# ============================================================================

# Strict RFC-compliant and hardened email pattern for @thapar.edu
# Rejects quotes, slashes, comments, semicolons, brackets, spaces, etc.
THAPAR_EMAIL_PATTERN = re.compile(r"^[a-zA-Z0-9_.+-]{1,64}@thapar\.edu$", re.IGNORECASE)

# Allowed in a full name besides letters and combining marks. U+2019 is the
# curly apostrophe phone keyboards type in place of '.
NAME_PUNCTUATION = frozenset(" .'-\u2019")

# Signatures for SQL Injection attempts
SQLI_PATTERNS = [
    re.compile(r"(--|#|/\*)", re.IGNORECASE),
    re.compile(
        r"\b(union\s+select|union\s+all|select\s+.*from|insert\s+into|delete\s+from|drop\s+table|drop\s+database|alter\s+table)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(or|and)\s+['\"]?\d+['\"]?\s*=\s*['\"]?\d+", re.IGNORECASE),
    re.compile(
        r"(\bexec\s*\(|\bexecute\s*\(|\bxp_cmdshell\b|\bwaitfor\s+delay\b|\bsleep\s*\()",
        re.IGNORECASE,
    ),
    re.compile(r"[;]\s*(select|drop|insert|delete|update|create|alter)\b", re.IGNORECASE),
    re.compile(r"\b(information_schema|sys\.tables|pg_catalog|pg_user)\b", re.IGNORECASE),
]

# Signatures for Cross-Site Scripting (XSS) and Script Injection attempts
XSS_PATTERNS = [
    re.compile(r"<\s*script\b[^>]*>", re.IGNORECASE),
    re.compile(r"<\s*/\s*script\s*>", re.IGNORECASE),
    re.compile(
        r"<\s*(iframe|object|embed|svg|img|style|link|base|meta|form|body|applet)\b[^>]*>",
        re.IGNORECASE,
    ),
    re.compile(r"javascript\s*:", re.IGNORECASE),
    re.compile(r"vbscript\s*:", re.IGNORECASE),
    re.compile(r"data\s*:\s*text/html", re.IGNORECASE),
    re.compile(r"\bon\w+\s*=", re.IGNORECASE),  # e.g., onerror=, onload=, onclick=
]


def sanitize_text(val: str) -> str:
    """Strips null bytes, removes raw HTML tags, and escapes HTML entities."""
    if not val:
        return ""
    # Strip null bytes & control chars to prevent truncation or parser exploits
    cleaned = val.replace("\x00", "").strip()
    # Strip any HTML angle brackets & enclosed tags
    cleaned = re.sub(r"<[^>]*>", "", cleaned)
    # Encode special HTML entities
    return html.escape(cleaned, quote=True)


def contains_injection_payload(val: str) -> bool:
    """Returns True if the string matches any known SQLi or XSS signature."""
    if not val:
        return False

    # Check for null byte injection
    if "\x00" in val:
        return True

    for pattern in SQLI_PATTERNS:
        if pattern.search(val):
            return True

    for pattern in XSS_PATTERNS:
        if pattern.search(val):
            return True

    return False


def is_valid_thapar_email(email: str) -> bool:
    """Validates that the email strictly adheres to safe @thapar.edu format."""
    if not email:
        return False
    email_clean = email.strip()
    if len(email_clean) > 100 or len(email_clean) < 12:
        return False
    # ASCII only: with IGNORECASE, [a-z] would also accept look-alikes such as U+017F (long s).
    if not email_clean.isascii() or contains_injection_payload(email_clean):
        return False
    return bool(THAPAR_EMAIL_PATTERN.fullmatch(email_clean))


def is_valid_full_name(name: str) -> bool:
    """Validates that the name contains only safe alphabetic characters."""
    if not name:
        return False
    name_clean = name.strip()
    # Length first, then one pass over the characters: letters from any script,
    # combining marks (Devanagari/Gurmukhi vowel signs) and NAME_PUNCTUATION.
    # Linear, and the quadratic signature scan below never sees long input.
    if not 2 <= len(name_clean) <= 70:
        return False
    categories = [unicodedata.category(ch)[0] for ch in name_clean]
    if "L" not in categories:
        return False
    if not all(cat in ("L", "M") or ch in NAME_PUNCTUATION for ch, cat in zip(name_clean, categories)):
        return False
    return not contains_injection_payload(name_clean)


# ============================================================================
# RATE LIMITING (Brute Force & Automated Attack Protection)
# ============================================================================

class AuthRateLimiter:
    """In-memory sliding-window rate limiter to protect auth endpoints from
    automated credential stuffing, injection fuzzing, and brute-force sweeps."""

    def __init__(self, max_requests: int = 15, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.records: dict[str, list[float]] = defaultdict(list)

    def is_rate_limited(self, client_id: str) -> bool:
        now = time.time()
        # Keep only records within current window
        valid_timestamps = [
            t for t in self.records[client_id] if now - t < self.window_seconds
        ]
        self.records[client_id] = valid_timestamps

        if len(valid_timestamps) >= self.max_requests:
            return True

        self.records[client_id].append(now)
        return False

    def reset(self, client_id: str) -> None:
        if client_id in self.records:
            del self.records[client_id]


auth_limiter = AuthRateLimiter(max_requests=15, window_seconds=60)
# POST /auth/guest has its own bucket so guest sign-ins never use up real logins.
guest_limiter = AuthRateLimiter(max_requests=15, window_seconds=60)
# Per-user cap on writes that create rows or files (reports with photo
# uploads, booking requests). shortcut: in-memory and per-process, so each
# uvicorn worker counts separately; move to Redis if running multiple workers.
write_limiter = AuthRateLimiter(max_requests=10, window_seconds=60)


# ============================================================================
# PASSWORDS & TOKENS
# ============================================================================

def password_problem(password: str) -> str | None:
    """Signup and set-password share these rules (the 128 cap keeps bcrypt cheap)."""
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password cannot exceed 128 characters."
    if "\x00" in password:
        return "Password contains invalid characters."
    return None


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not plain_password or not hashed_password:
        return False
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(
    subject: str | int,
    extra_data: dict[str, Any] | None = None,
    expires_delta: timedelta | None = None,
) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)

    to_encode: dict[str, Any] = {"sub": str(subject), "exp": expire}
    if extra_data:
        to_encode.update(extra_data)
    # Original sign-in time; /auth/refresh carries it forward to cap session length.
    to_encode.setdefault("auth_time", int(datetime.now(timezone.utc).timestamp()))

    return jwt.encode(to_encode, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any] | None:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None


def is_guest_token(authorization: str | None) -> bool:
    """True for an Authorization header carrying a valid, unexpired guest token."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return False
    payload = decode_access_token(token.strip())
    return bool(payload) and payload.get("role") == "guest"
