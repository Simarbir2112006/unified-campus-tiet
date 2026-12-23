from datetime import date as date_type

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, or_, select

from app.core.storage import delete_photo, save_photo
from app.db.session import get_session
from app.models.lost_found import LostFoundReport, ReportStatus, ReportType
from app.models.user import User
from app.routers.auth import get_current_user, rate_limited_user, require_admin
from app.schemas.lost_found import (
    CloseCaseRequest,
    CloseCaseResponse,
    LostFoundReportDetail,
    LostFoundReportSummary,
    StatusUpdate,
)

router = APIRouter(prefix="/lost-found/reports", tags=["lost-found"])


@router.post("", response_model=LostFoundReportDetail, status_code=201)
async def create_report(
    type: ReportType = Form(...),
    item_name: str = Form(..., min_length=1, max_length=120),
    description: str = Form(..., min_length=1, max_length=2000),
    location: str = Form(..., min_length=1, max_length=120),
    date: date_type = Form(...),
    reporter_name: str = Form(..., min_length=1, max_length=70),
    roll_number: str = Form(..., min_length=1, max_length=20),
    contact_number: str = Form(..., pattern=r"^\d{10}$"),
    photo: UploadFile | None = File(None),
    session: Session = Depends(get_session),
    _user: User = Depends(rate_limited_user),
):
    photo_path = None
    if photo is not None and photo.filename:
        photo_path = await save_photo(photo)

    report = LostFoundReport(
        type=type,
        item_name=item_name,
        description=description,
        location=location,
        date=date,
        reporter_name=reporter_name,
        roll_number=roll_number,
        contact_number=contact_number,
        photo=photo_path,
    )

    try:
        session.add(report)
        session.commit()
        session.refresh(report)
    except SQLAlchemyError:
        session.rollback()
        if photo_path:
            await run_in_threadpool(delete_photo, photo_path)
        raise HTTPException(status_code=500, detail="Could not save report")

    return report


@router.post("/close-case", response_model=CloseCaseResponse)
def close_matched_case(
    payload: CloseCaseRequest,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Admin-only: close a matching pair of one Lost and one Found item,
    and optionally delete their records once the item is found and claimed.
    """
    try:
        lost_report = session.get(LostFoundReport, payload.lost_report_id)
        found_report = session.get(LostFoundReport, payload.found_report_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve reports")

    if lost_report is None or found_report is None:
        raise HTTPException(status_code=404, detail="One or both reports were not found")

    if lost_report.type != ReportType.LOST or found_report.type != ReportType.FOUND:
        raise HTTPException(
            status_code=400,
            detail="Closing a case requires one LOST item and one FOUND item.",
        )

    try:
        if payload.delete_items:
            photo_paths = (lost_report.photo, found_report.photo)
            session.delete(lost_report)
            session.delete(found_report)
            session.commit()
            for photo_path in photo_paths:
                delete_photo(photo_path)
            return CloseCaseResponse(
                message="Case closed and both item records deleted.",
                lost_report_id=payload.lost_report_id,
                found_report_id=payload.found_report_id,
                deleted=True,
            )

        lost_report.status = ReportStatus.RESOLVED
        found_report.status = ReportStatus.RESOLVED
        session.add(lost_report)
        session.add(found_report)
        session.commit()
        return CloseCaseResponse(
            message="Case closed. Both items marked as RESOLVED.",
            lost_report_id=payload.lost_report_id,
            found_report_id=payload.found_report_id,
            deleted=False,
        )
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not close case")


@router.get("", response_model=list[LostFoundReportSummary])
def list_reports(
    type: ReportType | None = None,
    search: str | None = None,
    status: ReportStatus | None = None,
    session: Session = Depends(get_session),
    _user: User = Depends(get_current_user),
):
    query = select(LostFoundReport)

    if type is not None:
        query = query.where(LostFoundReport.type == type)

    if status is not None:
        query = query.where(LostFoundReport.status == status)

    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                LostFoundReport.item_name.ilike(pattern),
                LostFoundReport.description.ilike(pattern),
                LostFoundReport.location.ilike(pattern),
            )
        )

    try:
        return session.exec(query.order_by(LostFoundReport.created_at.desc())).all()
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve reports")


@router.get("/{report_id}", response_model=LostFoundReportDetail)
def get_report(
    report_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
):
    try:
        report = session.get(LostFoundReport, report_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve report")

    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")

    if user.role == "guest":
        return LostFoundReportDetail(
            **report.model_dump(exclude={"reporter_name", "contact_number"}), reporter_name=None, contact_number=None
        )
    return report


@router.patch("/{report_id}/status", response_model=LostFoundReportDetail)
def update_status(
    report_id: int,
    payload: StatusUpdate,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    try:
        report = session.get(LostFoundReport, report_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not update report")

    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")

    report.status = payload.status

    try:
        session.add(report)
        session.commit()
        session.refresh(report)
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not update report")

    return report


@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    session: Session = Depends(get_session),
    _admin: User = Depends(require_admin),
):
    """Admin-only: delete a lost or found item record once found/claimed."""
    try:
        report = session.get(LostFoundReport, report_id)
    except SQLAlchemyError:
        raise HTTPException(status_code=500, detail="Could not retrieve report")

    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")

    photo_path = report.photo
    try:
        session.delete(report)
        session.commit()
    except SQLAlchemyError:
        session.rollback()
        raise HTTPException(status_code=500, detail="Could not delete report")

    delete_photo(photo_path)
    return {"message": "Report deleted successfully", "id": report_id}
