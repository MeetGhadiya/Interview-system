"""Candidate entry: resume upload + role selection -> creates a session."""
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from sqlalchemy.orm import Session as DBSession
from app.database import get_db
from app.config import ROLES
from app.services import resume_parser, interview_service
from app.schemas import SessionCreateResponse, ResumeSkills

router = APIRouter(prefix="/api/resume", tags=["resume"])

ALLOWED_EXTENSIONS = (".pdf", ".txt")


@router.post("/upload", response_model=SessionCreateResponse)
async def upload_resume(
    role_slug: str = Form(...),
    file: UploadFile = File(...),
    db: DBSession = Depends(get_db),
):
    if role_slug not in ROLES:
        raise HTTPException(status_code=400, detail=f"Unknown role '{role_slug}'. Valid roles: {list(ROLES)}")
    if not file.filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(status_code=400, detail="Resume must be a .pdf or .txt file")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    resume_text = resume_parser.extract_resume_text(file.filename, file_bytes)
    if not resume_text.strip():
        raise HTTPException(status_code=422, detail="Could not extract any text from the resume")

    profile = resume_parser.extract_structured_profile(resume_text)

    session = interview_service.create_session(
        db=db,
        role_slug=role_slug,
        role_label=ROLES[role_slug],
        filename=file.filename,
        resume_text=resume_text,
        resume_profile=profile,
    )

    return SessionCreateResponse(
        session_id=session.id,
        role_slug=role_slug,
        role_label=ROLES[role_slug],
        extracted=ResumeSkills(**profile),
    )
