"""
Orchestrates the end-to-end pipeline for a single session:
resume profile -> query construction -> RAG retrieval -> question generation
-> persistence, and later, answer storage + summary compilation.
This is the only module that talks to both the DB models and the AI/RAG
services, keeping routers thin and the pipeline logic in one place.
"""
import json
from sqlalchemy.orm import Session as DBSession
from app.models.db_models import InterviewSession, Question, Answer
from app.services import rag_pipeline, question_generator
from app.config import settings


def create_session(db: DBSession, role_slug: str, role_label: str, filename: str,
                    resume_text: str, resume_profile: dict) -> InterviewSession:
    session = InterviewSession(
        role_slug=role_slug,
        role_label=role_label,
        resume_filename=filename,
        resume_text=resume_text,
        resume_skills_json=json.dumps(resume_profile),
        status="in_progress",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def _history_for_prompt(session: InterviewSession) -> list[dict]:
    history = []
    for q in sorted(session.questions, key=lambda q: q.order_index):
        if q.answer:
            history.append({"question": q.text, "answer": q.answer.text})
    return history


def generate_next_question(db: DBSession, session: InterviewSession) -> tuple[Question | None, bool]:
    """Returns (question, is_last). question is None if the interview is already complete."""
    asked_count = len(session.questions)
    if asked_count >= settings.max_questions_per_interview:
        session.status = "completed"
        db.commit()
        return None, True

    resume_profile = json.loads(session.resume_skills_json or "{}")
    asked_topics = [q.topic for q in session.questions if q.topic]

    topic, query = question_generator.build_query(resume_profile, session.role_slug, asked_topics)
    context_chunks = rag_pipeline.retrieve(session.role_slug, query, top_k=settings.retrieval_top_k)
    history = _history_for_prompt(session)

    generated = question_generator.generate_question(
        role_slug=session.role_slug,
        resume_profile=resume_profile,
        context_chunks=context_chunks,
        topic=topic,
        history=history,
    )

    order_index = asked_count + 1
    is_last = order_index >= settings.max_questions_per_interview

    source_chunks = [{"doc": c["doc"], "preview": c["text"][:160], "score": c.get("score")} for c in context_chunks]
    metadata = {
        "resume_skill": generated.get("resume_skill", topic),
        "question_type": generated.get("question_type", generated.get("difficulty", "applied")),
        "knowledge_source": generated.get("knowledge_source", context_chunks[0]["doc"] if context_chunks else None),
        "estimated_time_minutes": generated.get("estimated_time_minutes", 2),
        "why_generated": generated.get("why_generated"),
        "adaptive_note": generated.get("adaptive_note"),
        "expected_concepts": generated.get("expected_concepts", []),
        "retrieval_context": [{"doc": c["doc"], "preview": c["text"][:160], "score": c.get("score")} for c in context_chunks],
    }

    question = Question(
        session_id=session.id,
        order_index=order_index,
        topic=generated.get("topic", topic),
        text=generated["question"],
        difficulty=generated.get("difficulty"),
        source_chunks_json=json.dumps(source_chunks),
        generation_metadata_json=json.dumps(metadata),
    )
    db.add(question)
    db.commit()
    db.refresh(question)
    return question, is_last


def submit_answer(db: DBSession, question: Question, answer_text: str) -> Answer:
    if question.answer:
        question.answer.text = answer_text
        answer = question.answer
    else:
        answer = Answer(question_id=question.id, text=answer_text)
        db.add(answer)
    db.commit()
    db.refresh(answer)
    return answer


def build_summary(session: InterviewSession) -> list[dict]:
    qa_pairs = []
    for q in sorted(session.questions, key=lambda q: q.order_index):
        qa_pairs.append({
            "order_index": q.order_index,
            "topic": q.topic,
            "difficulty": q.difficulty,
            "question": q.text,
            "answer": q.answer.text if q.answer else None,
        })
    return qa_pairs
