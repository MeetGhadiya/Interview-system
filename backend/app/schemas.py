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


class RetrievalChunk(BaseModel):
    doc: str
    preview: str
    score: Optional[float] = None


class SkillScore(BaseModel):
    skill: str
    score: int
    evidence: List[str] = []


class QuestionOut(BaseModel):
    question_id: int
    order_index: int
    topic: Optional[str]
    difficulty: Optional[str]
    question_type: Optional[str] = None
    resume_skill: Optional[str] = None
    knowledge_source: Optional[str] = None
    estimated_time_minutes: Optional[int] = None
    why_generated: Optional[str] = None
    adaptive_note: Optional[str] = None
    expected_concepts: List[str] = []
    text: str
    sources: List[SourceChunk] = []
    retrieval_context: List[RetrievalChunk] = []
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
