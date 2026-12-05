import secrets
import unicodedata

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlmodel import Session, select

from datetime import datetime, timedelta, timezone

from app.core.config import get_settings
from app.core.email_rules import email_format, parse_student_email
from app.core.security import (
    auth_limiter,
    guest_limiter,
    write_limiter,
    contains_injection_payload,
    create_access_token,
    decode_access_token,
    get_password_hash,
    is_valid_full_name,
    is_valid_thapar_email,
    password_problem,
    verify_password,
)
from app.db.session import get_session
from app.models.professor import Professor
from app.models.user import User
from app.schemas.user import SetPasswordRequest, TokenResponse, UserCreate, UserLogin, UserRead
from app.services.accounts import audit, redeem_set_password_token

router = APIRouter(prefix="/auth", tags=["auth"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    session: Session = Depends(get_session),
) -> User:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    subject = payload.get("sub")
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_id = int(subject)
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = session.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


def rate_limited_user(current_user: User = Depends(get_current_user)) -> User:
    """get_current_user plus a per-user write rate limit."""
    if write_limiter.is_rate_limited(f"write_{current_user.id}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please wait a minute before trying again.",
        )
    return current_user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Restricts an endpoint to users with the 'admin' role."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges are required to perform this action.",
        )
    return current_user


def rate_limited_admin(admin: User = Depends(require_admin)) -> User:
    """require_admin plus the per-user write rate limit."""
    return rate_limited_user(admin)


@router.post("/set-password", response_model=TokenResponse)
def set_password(payload: SetPasswordRequest, request: Request, session: Session = Depends(get_session)):
    """Redeems an admin-issued set-password link and signs the user in.
    Every bad token (unknown, used, expired) gets the same answer."""
    client_ip = request.client.host if request.client else "unknown"
    if auth_limiter.is_rate_limited(f"setpw_{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Please wait a minute before trying again.",
        )
    if contains_injection_payload(payload.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Suspicious characters or malicious injection payload detected.",
        )
    problem = password_problem(payload.password)
    if problem:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=problem)

    user = redeem_set_password_token(session, payload.token)
    if user is None:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This link is invalid, already used or expired. Ask an admin for a new one.",
        )
    user.hashed_password = get_password_hash(payload.password)
    session.add(user)
    audit(session, user, user, "password_set")
    session.commit()
    session.refresh(user)

    token = create_access_token(subject=user.id, extra_data={"email": user.email, "role": user.role})
    return TokenResponse(access_token=token, token_type="bearer", user=UserRead.model_validate(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    user_in: UserCreate,
    request: Request,
    session: Session = Depends(get_session),
):
    if not get_settings().allow_self_registration:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Self-registration is disabled.",
        )

    # Rate Limiting Guard
    client_ip = request.client.host if request.client else "unknown"
    if auth_limiter.is_rate_limited(f"reg_{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many registration attempts. Please wait a minute before trying again.",
        )

    # Payload Injection & SQLi/XSS Detection
    if (
        contains_injection_payload(user_in.email)
        or contains_injection_payload(user_in.full_name)
        or contains_injection_payload(user_in.password)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Suspicious characters or malicious injection payload detected.",
        )

    # Self-registration always creates a student account. Faculty and admin
    # roles can only be granted by an admin afterward - any role the client
    # sends here is ignored, not just validated.
    role_clean = "student"

    email_clean = user_in.email.strip().lower()

    if not is_valid_thapar_email(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration is only allowed with official @thapar.edu email addresses.",
        )

    # Faculty accounts are created by an admin. The lookup always runs and both
    # reasons share one response, so it never says whether a professor record
    # exists for this address.
    is_professor_email = (
        session.exec(select(Professor.id).where(func.lower(Professor.official_email) == email_clean)).first()
        is not None
    )
    category = email_format(email_clean)
    if is_professor_email or category == "faculty":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Faculty accounts are created by an admin.",
        )

    # NFC so the same name typed or pasted is stored the same way.
    full_name_clean = unicodedata.normalize("NFC", user_in.full_name).strip()
    if not is_valid_full_name(full_name_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name may only contain letters, spaces, apostrophes, dots and hyphens (2-70 characters).",
        )

    problem = password_problem(user_in.password)
    if problem:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=problem)

    try:
        # Parameterized query to prevent SQL Injection
        existing = session.exec(select(User).where(User.email == email_clean)).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this @thapar.edu email already exists.",
            )

        program_code, admission_year = parse_student_email(email_clean) or (None, None)
        new_user = User(
            email=email_clean,
            full_name=full_name_clean,
            hashed_password=get_password_hash(user_in.password),
            role=role_clean,
            program_code=program_code,
            admission_year=admission_year,
        )
        session.add(new_user)
        session.commit()
        session.refresh(new_user)

        token = create_access_token(
            subject=new_user.id,
            extra_data={"email": new_user.email, "role": new_user.role},
        )

        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserRead.model_validate(new_user),
        )
    except HTTPException:
        raise
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error occurred during registration.",
        )


@router.post("/login", response_model=TokenResponse)
def login(
    credentials: UserLogin,
    request: Request,
    session: Session = Depends(get_session),
):
    # Rate Limiting Guard
    client_ip = request.client.host if request.client else "unknown"
    if auth_limiter.is_rate_limited(f"login_{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please wait a minute before trying again.",
        )

    # Check for SQLi / XSS injection attempts in login fields
    if (
        contains_injection_payload(credentials.email)
        or contains_injection_payload(credentials.password)
        or (credentials.role and contains_injection_payload(credentials.role))
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Suspicious characters or malicious injection payload detected.",
        )

    role_clean: str | None = None
    if credentials.role is not None:
        role_clean = credentials.role.strip().lower()
        if role_clean not in ("student", "faculty"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Login role must be either 'student' or 'faculty'.",
            )

    email_clean = credentials.email.strip().lower()

    if not is_valid_thapar_email(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Login is only allowed with official @thapar.edu email addresses.",
        )

    if len(credentials.password) > 128 or "\x00" in credentials.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    # Standard database credentials check using parameterized query
    try:
        user = session.exec(select(User).where(User.email == email_clean)).first()
        if not user or not verify_password(credentials.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if role_clean and user.role != "admin" and user.role != role_clean:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This account is registered as {user.role.capitalize()}. Please switch to {user.role.capitalize()} Login.",
            )

        token = create_access_token(
            subject=user.id,
            extra_data={"email": user.email, "role": user.role},
        )

        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserRead.model_validate(user),
        )
    except HTTPException:
        raise
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error occurred during login.",
        )


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    token: str | None = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_user),
):
    """Swap a still-valid token for a fresh one (sliding session), up to
    max_session_days after the original sign-in. Role is re-read from the
    database, so role changes take effect on the next refresh."""
    payload = decode_access_token(token) or {}
    now = int(datetime.now(timezone.utc).timestamp())
    auth_time = int(payload.get("auth_time", now))
    if now - auth_time > get_settings().max_session_days * 86400:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    new_token = create_access_token(
        subject=current_user.id,
        extra_data={"email": current_user.email, "role": current_user.role, "auth_time": auth_time},
    )
    return TokenResponse(access_token=new_token, token_type="bearer", user=UserRead.model_validate(current_user))


# The shared read-only guest account. The .invalid TLD is reserved (RFC 2606):
# never a real mailbox, never @thapar.edu, so login, register and faculty
# account creation all reject it before any lookup.
GUEST_EMAIL = "guest@ucms.invalid"
_guest_logins = 0  # per process; counted to stdout, never stored


def _get_or_create_guest(session: Session) -> User:
    guest = session.exec(select(User).where(User.email == GUEST_EMAIL)).first()
    if guest is None:
        # Random unknown password, the same "unusable" pattern as new faculty accounts.
        guest = User(email=GUEST_EMAIL, full_name="Guest", role="guest",
                     hashed_password=get_password_hash(secrets.token_urlsafe(32)))
        session.add(guest)
        try:
            session.commit()
            session.refresh(guest)
        except IntegrityError:  # another first request created it at the same moment
            session.rollback()
            guest = session.exec(select(User).where(User.email == GUEST_EMAIL)).one()
    if guest.role != "guest":
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Guest access is unavailable.")
    return guest


@router.get("/guest-status")
def guest_status():
    return {"enabled": get_settings().allow_guest_login}


@router.post("/guest", response_model=TokenResponse)
def guest_login(request: Request, session: Session = Depends(get_session)):
    """A short read-only session. No refresh: the token simply expires."""
    settings = get_settings()
    if not settings.allow_guest_login:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")
    # Own limiter, not login's. Client IP is the socket peer; forwarded headers
    # are not trusted, a client could set them to dodge the limit.
    client_ip = request.client.host if request.client else "unknown"
    if guest_limiter.is_rate_limited(f"guest_{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many guest sign-ins. Please wait a minute before trying again.",
        )
    guest = _get_or_create_guest(session)
    global _guest_logins
    _guest_logins += 1
    print(f"guest login: {_guest_logins} since start", flush=True)
    token = create_access_token(
        subject=guest.id,
        extra_data={"email": guest.email, "role": "guest"},
        expires_delta=timedelta(minutes=settings.guest_session_minutes),
    )
    return TokenResponse(access_token=token, token_type="bearer", user=UserRead.model_validate(guest))


@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)):
    return UserRead.model_validate(current_user)
