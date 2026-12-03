from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, or_, select

from app.db.session import get_session
from app.models.professor import Professor
from app.models.user import User
from app.routers.auth import require_admin
from app.schemas.professor import ProfessorCreate, ProfessorPage, ProfessorRead, ProfessorUpdate

router = APIRouter(prefix="/professors", tags=["professors"])


@router.get("", response_model=ProfessorPage)
def list_professors(
    search: str | None = None,
    department: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
):
    query = select(Professor)

    if department and department != "All":
        query = query.where(Professor.department == department)

    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                Professor.name.ilike(pattern),
                Professor.department.ilike(pattern),
                Professor.subjects.ilike(pattern),
            )
        )

    try:
        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        items = session.exec(query.order_by(Professor.name).offset(offset).limit(limit)).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve professors")

    return ProfessorPage(items=items, total=total, limit=limit, offset=offset)


@router.get("/departments", response_model=list[str])
def list_departments(session: Session = Depends(get_session)):
    try:
        departments = session.exec(
            select(Professor.department).distinct().order_by(Professor.department)
        ).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve departments")

    return departments


@router.get("/{professor_id}", response_model=ProfessorRead)
def get_professor(professor_id: int, session: Session = Depends(get_session)):
    try:
        professor = session.get(Professor, professor_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve professor")

    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    return professor


@router.post("", response_model=ProfessorRead, status_code=201)
def create_professor(
    payload: ProfessorCreate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    if payload.official_email:
        existing = session.exec(
            select(Professor).where(Professor.official_email == payload.official_email)
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="A professor with this email already exists.")

    professor = Professor(**payload.model_dump())
    try:
        session.add(professor)
        session.commit()
        session.refresh(professor)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not create professor")

    return professor


@router.patch("/{professor_id}", response_model=ProfessorRead)
def update_professor(
    professor_id: int,
    payload: ProfessorUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(professor, field, value)

    try:
        session.add(professor)
        session.commit()
        session.refresh(professor)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not update professor")

    return professor


@router.delete("/{professor_id}")
def delete_professor(
    professor_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    professor = session.get(Professor, professor_id)
    if professor is None:
        raise HTTPException(status_code=404, detail="Professor not found")

    try:
        session.delete(professor)
        session.commit()
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not delete professor")

    return {"message": "Professor deleted successfully", "id": professor_id}


@router.post("/reimport")
def reimport_professors(
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    from seed.import_profs import import_professors, load_curated_emails, load_dataset_rows

    try:
        rows = load_dataset_rows()
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="Professor dataset file not found on the server")

    curated_emails = load_curated_emails()
    return import_professors(session, rows, curated_emails, dry_run=False)
