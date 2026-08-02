"""Interview lifecycle: next question, answer submission, summary."""
import json
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session as DBSession
from app.database import get_db
from app.models.db_models import InterviewSession, Question
from app.services import interview_service, question_generator
from app.schemas import QuestionOut, SourceChunk, RetrievalChunk, AnswerIn, SummaryOut, QAItem

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _get_session_or_404(db: DBSession, session_id: int) -> InterviewSession:
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    return session


def _ordered_questions(session: InterviewSession) -> list[Question]:
    return sorted(session.questions, key=lambda q: (q.created_at, q.id))


def _question_display_index(session: InterviewSession, question: Question) -> int:
    for index, item in enumerate(_ordered_questions(session), start=1):
        if item.id == question.id:
            return index
    return question.order_index


def _question_out(question: Question, session: InterviewSession, is_last: bool) -> QuestionOut:
    sources = json.loads(question.source_chunks_json or "[]")
    metadata = json.loads(question.generation_metadata_json or "{}")
    display_index = _question_display_index(session, question)
    return QuestionOut(
        question_id=question.id,
        order_index=display_index,
        topic=question.topic,
        difficulty=question.difficulty,
        question_type=metadata.get("question_type"),
        resume_skill=metadata.get("resume_skill"),
        knowledge_source=metadata.get("knowledge_source"),
        estimated_time_minutes=metadata.get("estimated_time_minutes"),
        why_generated=metadata.get("why_generated"),
        adaptive_note=metadata.get("adaptive_note"),
        expected_concepts=metadata.get("expected_concepts", []),
        text=question.text,
        sources=[SourceChunk(**s) for s in sources],
        retrieval_context=[RetrievalChunk(**c) for c in metadata.get("retrieval_context", [])],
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
    unanswered = [q for q in _ordered_questions(session) if not q.answer]
    if unanswered:
        q = unanswered[0]
        return _question_out(q, session, q.order_index >= _max_questions())

    question, is_last = interview_service.generate_next_question(db, session)
    if question is None:
        raise HTTPException(status_code=409, detail="Interview already completed")

    return _question_out(question, session, is_last)


@router.get("/{session_id}/previous-question", response_model=QuestionOut)
def previous_question(session_id: int, current_question_id: int, db: DBSession = Depends(get_db)):
    session = _get_session_or_404(db, session_id)
    questions = _ordered_questions(session)
    current_index = next((i for i, q in enumerate(questions) if q.id == current_question_id), None)
    if current_index is None:
        raise HTTPException(status_code=404, detail="Question not found in this session")

    if current_index == 0:
        raise HTTPException(status_code=409, detail="No previous question available")

    previous = questions[current_index - 1]
    return _question_out(previous, session, _question_display_index(session, previous) >= _max_questions())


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

    if _question_display_index(session, question) >= _max_questions():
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
