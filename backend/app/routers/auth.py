from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import (
    auth_limiter,
    contains_injection_payload,
    create_access_token,
    decode_access_token,
    get_password_hash,
    is_valid_full_name,
    is_valid_thapar_email,
    sanitize_text,
    verify_password,
)
from app.db.session import get_session
from app.models.user import User
from app.schemas.user import TokenResponse, UserCreate, UserLogin, UserRead

settings = get_settings()

router = APIRouter(prefix="/auth", tags=["auth"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def seed_developer_account(session: Session) -> User:
    """Ensures the built-in developer account exists in the database."""
    dev_email = settings.developer_email.strip().lower()
    user = session.exec(select(User).where(User.email == dev_email)).first()
    if not user:
        user = User(
            email=dev_email,
            full_name=settings.developer_name,
            hashed_password=get_password_hash(settings.developer_password),
            role="developer",
            is_developer=True,
        )
        session.add(user)
        session.commit()
        session.refresh(user)
    return user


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


def require_developer(current_user: User = Depends(get_current_user)) -> User:
    """Restricts an endpoint strictly to the developer account."""
    if not current_user.is_developer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the developer account can perform this action.",
        )
    return current_user


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    user_in: UserCreate,
    request: Request,
    session: Session = Depends(get_session),
):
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
        or contains_injection_payload(user_in.role)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Suspicious characters or malicious injection payload detected.",
        )

    role_clean = (user_in.role or "student").strip().lower()
    if role_clean not in ("student", "faculty"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account role must be either 'student' or 'faculty'.",
        )

    email_clean = user_in.email.strip().lower()

    if not is_valid_thapar_email(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration is only allowed with official @thapar.edu email addresses.",
        )

    if not is_valid_full_name(user_in.full_name):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name may only contain standard letters, spaces, dots, and hyphens (2-70 characters).",
        )

    # Sanitize inputs to prevent stored XSS
    full_name_clean = sanitize_text(user_in.full_name)

    # Password safety limits (prevent bcrypt CPU exhaustion DoS)
    if len(user_in.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )
    if len(user_in.password) > 128:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password cannot exceed 128 characters.",
        )
    if "\x00" in user_in.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password contains invalid characters.",
        )

    try:
        # Parameterized query to prevent SQL Injection
        existing = session.exec(select(User).where(User.email == email_clean)).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this @thapar.edu email already exists.",
            )

        new_user = User(
            email=email_clean,
            full_name=full_name_clean,
            hashed_password=get_password_hash(user_in.password),
            role=role_clean,
            is_developer=False,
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

    # Developer test credentials check
    dev_email = settings.developer_email.strip().lower()
    if email_clean == dev_email and credentials.password == settings.developer_password:
        dev_user = seed_developer_account(session)
        token = create_access_token(
            subject=dev_user.id,
            extra_data={"email": dev_user.email, "role": dev_user.role},
        )
        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserRead.model_validate(dev_user),
        )

    # Standard database credentials check using parameterized query
    try:
        user = session.exec(select(User).where(User.email == email_clean)).first()
        if not user or not verify_password(credentials.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        if role_clean and not user.is_developer and user.role != role_clean:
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


@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)):
    return UserRead.model_validate(current_user)
