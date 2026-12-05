import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlmodel import Session, or_, select

from app.core.email_rules import email_format
from app.core.security import get_password_hash, is_valid_thapar_email
from app.db.session import get_session
from app.models.professor import Professor
from app.models.user import User
from app.routers.auth import rate_limited_admin, require_admin
from app.schemas.user import AdminUserRead, CreateFacultyRequest, SetPasswordLinkResponse
from app.services.accounts import issue_set_password_link

router = APIRouter(prefix="/admin/users", tags=["admin"])


@router.get("", response_model=list[AdminUserRead])
def list_users(
    search: str = "",
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Users for the admin list, with the email-format flag and the professor
    record whose email matches (a suggestion for the link-professor action)."""
    query = select(User).order_by(User.created_at.desc())
    if search.strip():
        needle = f"%{search.strip().lower()}%"
        query = query.where(or_(func.lower(User.email).like(needle), func.lower(User.full_name).like(needle)))
    # shortcut: first 200 matches, no pagination; add it when the user count grows.
    users = session.exec(query.limit(200)).all()

    professors = session.exec(
        select(Professor).where(or_(Professor.official_email.is_not(None), Professor.linked_user_id.is_not(None)))
    ).all()
    by_email = {p.official_email.lower(): p for p in professors if p.official_email}
    by_linked_user = {p.linked_user_id: p for p in professors if p.linked_user_id}

    rows = []
    for user in users:
        email_match = by_email.get(user.email.lower())
        linked = by_linked_user.get(user.id)
        suggested = email_match if email_match and not linked and email_match.linked_user_id is None else None
        fmt = email_format(user.email)
        if fmt == "unrecognised" and email_match:
            fmt = "professor"
        rows.append(
            AdminUserRead(
                **user.model_dump(exclude={"hashed_password"}),
                email_format=fmt,
                linked_professor_id=linked.id if linked else None,
                linked_professor_name=linked.name if linked else None,
                suggested_professor_id=suggested.id if suggested else None,
                suggested_professor_name=suggested.name if suggested else None,
            )
        )
    return rows


@router.post("/faculty", response_model=SetPasswordLinkResponse, status_code=201)
def create_faculty_account(
    payload: CreateFacultyRequest,
    session: Session = Depends(get_session),
    admin: User = Depends(rate_limited_admin),
):
    """Creates a faculty account linked to a professor record. Bypasses the
    self-signup email rules; the admin never picks a password. Returns the
    single-use set-password link, which is not retrievable again."""
    professor = session.get(Professor, payload.professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")
    if professor.linked_user_id is not None:
        raise HTTPException(status_code=400, detail="This professor already has a linked account.")

    email = payload.email.strip().lower()
    if not is_valid_thapar_email(email):
        raise HTTPException(status_code=400, detail="Enter a valid @thapar.edu address for this account.")
    if session.exec(select(User.id).where(func.lower(User.email) == email)).first() is not None:
        raise HTTPException(status_code=400, detail="An account with this email already exists. Link it from the Users list instead.")

    # Unusable until the faculty member sets their own password through the link.
    user = User(email=email, full_name=professor.name[:120], role="faculty",
                hashed_password=get_password_hash(secrets.token_urlsafe(32)))
    session.add(user)
    session.flush()
    professor.linked_user_id = user.id
    session.add(professor)
    path, expires_at = issue_set_password_link(session, user, "setup", admin)
    return SetPasswordLinkResponse(user_id=user.id, email=user.email, set_password_path=path, expires_at=expires_at)


@router.post("/{user_id}/reset-password", response_model=SetPasswordLinkResponse)
def reset_password(
    user_id: int,
    session: Session = Depends(get_session),
    admin: User = Depends(rate_limited_admin),
):
    """Issues a new single-use set-password link for any user. Their current
    password keeps working until the link is used."""
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role == "guest":
        raise HTTPException(status_code=400, detail="The guest account cannot have a password.")
    path, expires_at = issue_set_password_link(session, user, "reset", admin)
    return SetPasswordLinkResponse(user_id=user.id, email=user.email, set_password_path=path, expires_at=expires_at)
