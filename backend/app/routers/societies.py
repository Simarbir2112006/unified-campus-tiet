from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlmodel import Session, or_, select

from app.db.session import get_session
from app.models.society import Society
from app.models.user import User
from app.routers.auth import get_current_user, require_admin
from app.schemas.society import SocietyCreate, SocietyPage, SocietyRead, SocietyUpdate

router = APIRouter(prefix="/societies", tags=["societies"])


@router.get("", response_model=SocietyPage)
def list_societies(
    search: str | None = None,
    category: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    query = select(Society)

    if category and category != "All":
        query = query.where(Society.category == category)

    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                Society.name.ilike(pattern),
                Society.description.ilike(pattern),
                Society.category.ilike(pattern),
            )
        )

    try:
        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        items = session.exec(query.order_by(Society.name).offset(offset).limit(limit)).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve societies")

    return SocietyPage(items=items, total=total, limit=limit, offset=offset)


@router.get("/categories", response_model=list[str])
def list_categories(
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    try:
        categories = session.exec(
            select(Society.category).distinct().order_by(Society.category)
        ).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve categories")

    return categories


@router.get("/{society_id}", response_model=SocietyRead)
def get_society(
    society_id: int,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    try:
        society = session.get(Society, society_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve society")

    if society is None:
        raise HTTPException(status_code=404, detail="Society not found")

    return society


@router.post("", response_model=SocietyRead, status_code=201)
def create_society(
    payload: SocietyCreate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    existing = session.exec(select(Society).where(Society.name == payload.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="A society with this name already exists.")

    society = Society(**payload.model_dump())
    try:
        session.add(society)
        session.commit()
        session.refresh(society)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not create society")

    return society


@router.patch("/{society_id}", response_model=SocietyRead)
def update_society(
    society_id: int,
    payload: SocietyUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    society = session.get(Society, society_id)
    if society is None:
        raise HTTPException(status_code=404, detail="Society not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(society, field, value)

    try:
        session.add(society)
        session.commit()
        session.refresh(society)
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=400, detail="That name is already used by another society, or a required field is empty.")
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not update society")

    return society


@router.delete("/{society_id}")
def delete_society(
    society_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    society = session.get(Society, society_id)
    if society is None:
        raise HTTPException(status_code=404, detail="Society not found")

    try:
        session.delete(society)
        session.commit()
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not delete society")

    return {"message": "Society deleted successfully", "id": society_id}


@router.post("/reimport")
def reimport_societies(
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    from seed.import_societies import import_societies, load_dataset_rows

    try:
        rows = load_dataset_rows()
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="Society dataset file not found on the server")

    return import_societies(session, rows, dry_run=False)
