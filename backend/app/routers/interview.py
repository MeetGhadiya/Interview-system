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


@router.post("/{session_id}/next-question", response_model=QuestionOut)
def next_question(session_id: int, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    if session.status == "completed":
        raise HTTPException(status_code=409, detail="Interview already completed")

    # Guard: don't generate a new question if the most recent one is unanswered.
    unanswered = [q for q in session.questions if not q.answer]
    if unanswered:
        q = sorted(unanswered, key=lambda q: q.order_index)[0]
        sources = json.loads(q.source_chunks_json or "[]")
        return QuestionOut(question_id=q.id, order_index=q.order_index, topic=q.topic,
                            difficulty=q.difficulty, text=q.text,
                            sources=[SourceChunk(**s) for s in sources],
                            is_last=q.order_index >= _max_questions(),
                            role_label=session.role_label, total_questions=_max_questions())

    question, is_last = interview_service.generate_next_question(db, session)
    if question is None:
        raise HTTPException(status_code=409, detail="Interview already completed")

    sources = json.loads(question.source_chunks_json or "[]")
    return QuestionOut(question_id=question.id, order_index=question.order_index, topic=question.topic,
                        difficulty=question.difficulty, text=question.text,
                        sources=[SourceChunk(**s) for s in sources], is_last=is_last,
                        role_label=session.role_label, total_questions=_max_questions())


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
    if question.answer:
        raise HTTPException(status_code=409, detail="This question has already been answered")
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
