"""
Resume ingestion: extract raw text from an uploaded PDF/text resume, then use
Gemini to pull structured signal (skills, technologies, domain exposure,
inferred experience level) out of the free-form text. This structured data
is what later drives query construction and question difficulty.
"""
import io
from pypdf import PdfReader
from app.services.gemini_client import generate_json

EXTRACTION_PROMPT = """You are analyzing a candidate's resume for a technical interview system.
Extract structured information as STRICT JSON only, no prose, no markdown fences.

Resume text:
---
{resume_text}
---

Return JSON with exactly this shape:
{{
  "skills": ["string", ...],            // concrete skills, e.g. "REST API design", "gradient descent"
  "technologies": ["string", ...],       // tools/languages/frameworks, e.g. "Python", "PyTorch", "FastAPI"
  "domains": ["string", ...],            // domain exposure, e.g. "NLP", "distributed systems", "fintech"
  "experience_level": "entry" | "junior" | "mid" | "senior",
  "summary": "one or two sentence summary of the candidate's background"
}}
"""


def extract_text_from_pdf(file_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(file_bytes))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def extract_resume_text(filename: str, file_bytes: bytes) -> str:
    if filename.lower().endswith(".pdf"):
        return extract_text_from_pdf(file_bytes)
    return file_bytes.decode("utf-8", errors="ignore")


def extract_structured_profile(resume_text: str) -> dict:
    trimmed = resume_text[:12000]  # keep prompt bounded
    prompt = EXTRACTION_PROMPT.format(resume_text=trimmed)
    try:
        data = generate_json(prompt, temperature=0.2)
    except Exception:
        # Graceful fallback if the model returns malformed JSON - the interview
        # can still proceed on role-only context.
        data = {"skills": [], "technologies": [], "domains": [], "experience_level": "mid", "summary": None}
    data.setdefault("skills", [])
    data.setdefault("technologies", [])
    data.setdefault("domains", [])
    data.setdefault("experience_level", "mid")
    data.setdefault("summary", None)
    return data
