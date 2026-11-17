from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    get_password_hash,
    is_valid_thapar_email,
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


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, session: Session = Depends(get_session)):
    email_clean = user_in.email.strip().lower()

    if not is_valid_thapar_email(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Registration is only allowed with official @thapar.edu email addresses.",
        )

    full_name_clean = user_in.full_name.strip()
    if len(full_name_clean) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name must be at least 2 characters long.",
        )

    if len(user_in.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )

    try:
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
            role="student",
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
def login(credentials: UserLogin, session: Session = Depends(get_session)):
    email_clean = credentials.email.strip().lower()

    if not is_valid_thapar_email(email_clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Login is only allowed with official @thapar.edu email addresses.",
        )

    # Check for Developer test credentials bypass / quick access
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

    # Standard database credentials check
    try:
        user = session.exec(select(User).where(User.email == email_clean)).first()
        if not user or not verify_password(credentials.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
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
