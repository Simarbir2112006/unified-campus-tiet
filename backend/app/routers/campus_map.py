from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlmodel import Session, or_, select

from app.db.session import get_session
from app.models.campus import CampusLocation
from app.models.user import User
from app.routers.auth import get_current_user, require_admin
from app.schemas.campus import (
    CampusLocationCreate,
    CampusLocationPage,
    CampusLocationRead,
    CampusLocationUpdate,
    LocationCategory,
)

router = APIRouter(prefix="/map/locations", tags=["campus-map"])


@router.get("", response_model=CampusLocationPage)
def list_locations(
    search: str | None = Query(default=None, max_length=100),
    category: LocationCategory | None = None,
    limit: int = Query(default=100, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    query = select(CampusLocation)
    if category:
        query = query.where(CampusLocation.category == category)
    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                CampusLocation.name.ilike(pattern),
                CampusLocation.code.ilike(pattern),
                CampusLocation.description.ilike(pattern),
            )
        )
    try:
        total = session.exec(select(func.count()).select_from(query.subquery())).one()
        items = session.exec(query.order_by(CampusLocation.name).offset(offset).limit(limit)).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve locations")
    return CampusLocationPage(items=items, total=total, limit=limit, offset=offset)


def _save(session: Session, location: CampusLocation) -> CampusLocation:
    if location.code:
        location.code = location.code.upper()
    try:
        session.add(location)
        session.commit()
        session.refresh(location)
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=400, detail="A location with this name or code already exists.")
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not save location")
    return location


@router.post("", response_model=CampusLocationRead, status_code=201)
def create_location(
    payload: CampusLocationCreate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    return _save(session, CampusLocation(**payload.model_dump()))


@router.patch("/{location_id}", response_model=CampusLocationRead)
def update_location(
    location_id: int,
    payload: CampusLocationUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    location = session.get(CampusLocation, location_id)
    if location is None:
        raise HTTPException(status_code=404, detail="Location not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(location, field, value)
    return _save(session, location)


@router.delete("/{location_id}")
def delete_location(
    location_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    location = session.get(CampusLocation, location_id)
    if location is None:
        raise HTTPException(status_code=404, detail="Location not found")
    session.delete(location)
    session.commit()
    return {"message": "Location deleted", "id": location_id}
