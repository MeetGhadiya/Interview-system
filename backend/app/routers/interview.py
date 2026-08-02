"""Interview lifecycle: next question, answer submission, summary."""
import json
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session as DBSession
from app.database import get_db
from app.models.db_models import InterviewSession, Question
from app.services import interview_service, question_generator
from app.schemas import QuestionOut, SourceChunk, AnswerIn, SummaryOut, QAItem

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _get_session_or_404(db: DBSession, session_id: int) -> InterviewSession:
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    return session


def _question_out(question: Question, session: InterviewSession, is_last: bool) -> QuestionOut:
    sources = json.loads(question.source_chunks_json or "[]")
    return QuestionOut(
        question_id=question.id,
        order_index=question.order_index,
        topic=question.topic,
        difficulty=question.difficulty,
        text=question.text,
        sources=[SourceChunk(**s) for s in sources],
        answer_text=question.answer.text if question.answer else None,
        is_last=is_last,
        role_label=session.role_label,
        total_questions=_max_questions(),
    )


@router.post("/{session_id}/next-question", response_model=QuestionOut)
def next_question(session_id: int, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    if session.status == "completed":
        raise HTTPException(status_code=409, detail="Interview already completed")

    # Guard: don't generate a new question if the most recent one is unanswered.
    unanswered = [q for q in session.questions if not q.answer]
    if unanswered:
        q = sorted(unanswered, key=lambda q: q.order_index)[0]
        return _question_out(q, session, q.order_index >= _max_questions())

    question, is_last = interview_service.generate_next_question(db, session)
    if question is None:
        raise HTTPException(status_code=409, detail="Interview already completed")

    return _question_out(question, session, is_last)


@router.get("/{session_id}/previous-question", response_model=QuestionOut)
def previous_question(session_id: int, current_question_id: int, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    current = db.query(Question).filter(
        Question.id == current_question_id,
        Question.session_id == session.id,
    ).first()
    if not current:
        raise HTTPException(status_code=404, detail="Question not found in this session")

    previous = (
        db.query(Question)
        .filter(Question.session_id == session.id, Question.order_index < current.order_index)
        .order_by(Question.order_index.desc())
        .first()
    )
    if not previous:
        raise HTTPException(status_code=409, detail="No previous question available")

    return _question_out(previous, session, previous.order_index >= _max_questions())


def _max_questions() -> int:
    from app.config import settings
    return settings.max_questions_per_interview


@router.post("/{session_id}/answer")
def submit_answer(session_id: int, payload: AnswerIn, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    question = db.query(Question).filter(Question.id == payload.question_id,
                                          Question.session_id == session.id).first()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found in this session")
    if not payload.answer_text.strip():
        raise HTTPException(status_code=422, detail="Answer cannot be empty")

    interview_service.submit_answer(db, question, payload.answer_text.strip())

    if question.order_index >= _max_questions():
        session.status = "completed"
        db.commit()

    return {"status": "ok", "session_status": session.status}


@router.get("/{session_id}/summary", response_model=SummaryOut)
def get_summary(session_id: int, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    qa_pairs = interview_service.build_summary(session)
    insights = question_generator.generate_summary_insights(session.role_slug, qa_pairs)

    return SummaryOut(
        session_id=session.id,
        role_label=session.role_label,
        status=session.status,
        total_questions=len(qa_pairs),
        answered_questions=len([q for q in qa_pairs if q["answer"]]),
        qa_history=[QAItem(**qa) for qa in qa_pairs],
        insights=insights,
    )
