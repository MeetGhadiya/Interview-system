"""Pydantic request/response schemas exposed over the API."""
from typing import List, Optional
from pydantic import BaseModel


class RoleOut(BaseModel):
    slug: str
    label: str


class ResumeSkills(BaseModel):
    skills: List[str] = []
    technologies: List[str] = []
    domains: List[str] = []
    experience_level: Optional[str] = None
    summary: Optional[str] = None


class SessionCreateResponse(BaseModel):
    session_id: int
    role_slug: str
    role_label: str
    extracted: ResumeSkills


class SourceChunk(BaseModel):
    doc: str
    preview: str


class QuestionOut(BaseModel):
    question_id: int
    order_index: int
    topic: Optional[str]
    difficulty: Optional[str]
    text: str
    sources: List[SourceChunk] = []
    answer_text: Optional[str] = None
    is_last: bool = False
    role_label: str
    total_questions: int


class AnswerIn(BaseModel):
    question_id: int
    answer_text: str


class QAItem(BaseModel):
    order_index: int
    topic: Optional[str]
    difficulty: Optional[str]
    question: str
    answer: Optional[str]


class SummaryOut(BaseModel):
    session_id: int
    role_label: str
    status: str
    total_questions: int
    answered_questions: int
    qa_history: List[QAItem]
    insights: dict
