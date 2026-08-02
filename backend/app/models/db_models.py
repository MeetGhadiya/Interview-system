"""
Data-layer schema for interview persistence.

InterviewSession  -> one per candidate run (resume + role)
Question          -> one per generated interview question, keeps traceability
                      back to the RAG chunks that grounded it (source_chunks)
Answer             -> one per candidate response, 1:1 with Question
"""
import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    role_slug = Column(String, nullable=False)
    role_label = Column(String, nullable=False)
    resume_filename = Column(String, nullable=True)
    resume_text = Column(Text, nullable=True)
    resume_skills_json = Column(Text, nullable=True)   # JSON: {skills, technologies, domains, seniority}
    status = Column(String, default="in_progress")       # in_progress | completed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    questions = relationship("Question", back_populates="session", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("interview_sessions.id"), nullable=False)
    order_index = Column(Integer, nullable=False)
    topic = Column(String, nullable=True)
    text = Column(Text, nullable=False)
    source_chunks_json = Column(Text, nullable=True)   # JSON list of {doc, chunk_id, preview} used to ground this Q
    generation_metadata_json = Column(Text, nullable=True)  # JSON blob for UI transparency / reasoning
    difficulty = Column(String, nullable=True)          # foundational | applied | advanced
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    session = relationship("InterviewSession", back_populates="questions")
    answer = relationship("Answer", back_populates="question", uselist=False, cascade="all, delete-orphan")


class Answer(Base):
    __tablename__ = "answers"

    id = Column(Integer, primary_key=True, index=True)
    question_id = Column(Integer, ForeignKey("questions.id"), nullable=False, unique=True)
    text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    question = relationship("Question", back_populates="answer")
