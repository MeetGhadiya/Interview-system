"""
Turns (role + resume profile + retrieved context + interview history) into
the next interview question. Two responsibilities live here:

1. build_query(): decide what to search the knowledge base for next. This is
   the "context construction" step - it picks an unexplored skill/domain
   from the resume (or a role fallback topic) so each question probes new
   ground instead of repeating itself.
2. generate_question(): given retrieved chunks, produce one grounded,
   non-generic question, adapting difficulty to experience_level and
   (optionally) to how the candidate answered the previous question.
"""
import json
from app.config import ROLES
from app.services.gemini_client import generate_json

ROLE_FALLBACK_TOPICS = {
    "ai-ml-engineer": ["model evaluation", "overfitting and regularization", "gradient-based optimization",
                        "feature engineering", "neural network architectures"],
    "backend-engineer": ["API design", "database indexing", "caching strategies", "concurrency", "system scaling"],
    "data-scientist": ["statistical inference", "data cleaning", "experiment design", "model interpretability",
                        "feature selection"],
}

QUESTION_PROMPT = """You are conducting a structured technical interview for the role of {role_label}.

Candidate background:
- Skills: {skills}
- Technologies: {technologies}
- Domain exposure: {domains}
- Experience level: {experience_level}

Retrieved knowledge base context (ground the question in this material):
---
{context}
---

{history_block}

Generate exactly ONE interview question about the topic "{topic}" that:
- Is grounded in the retrieved context above (do not invent facts outside it)
- Is influenced by the candidate's background (reference their stack/domain naturally where relevant)
- Avoids generic textbook-definition phrasing ("What is X?") in favor of applied/scenario-based framing
- Matches difficulty to their experience level ({experience_level})
- Is answerable in a few sentences (not multi-part)

Return STRICT JSON only, no markdown fences:
{{
  "question": "the interview question text",
  "topic": "short topic label",
  "difficulty": "foundational" | "applied" | "advanced"
}}
"""


def build_query(resume_profile: dict, role_slug: str, asked_topics: list[str]) -> tuple[str, str]:
    """Pick the next topic to probe and turn it into a retrieval query.
    Prefers unexplored resume skills/domains; falls back to role defaults."""
    candidates = (resume_profile.get("skills", []) + resume_profile.get("domains", [])
                  + resume_profile.get("technologies", []))
    candidates = [c for c in candidates if c.lower() not in [t.lower() for t in asked_topics]]
    if not candidates:
        fallback = ROLE_FALLBACK_TOPICS.get(role_slug, ["core concepts"])
        candidates = [t for t in fallback if t.lower() not in [x.lower() for x in asked_topics]] or fallback

    topic = candidates[0]
    role_label = ROLES.get(role_slug, role_slug)
    query = f"{topic} concepts and applications relevant to a {role_label} interview"
    return topic, query


def generate_question(role_slug: str, resume_profile: dict, context_chunks: list[dict],
                       topic: str, history: list[dict]) -> dict:
    role_label = ROLES.get(role_slug, role_slug)
    context_text = "\n\n".join(f"[{c['doc']}] {c['text']}" for c in context_chunks) or "(no retrieved context - rely on general role knowledge)"

    history_block = ""
    if history:
        last = history[-1]
        history_block = (f"Previous question: {last['question']}\n"
                          f"Candidate's answer: {last['answer']}\n"
                          "If the answer revealed a gap, you may probe it further; otherwise move to the new topic.")

    prompt = QUESTION_PROMPT.format(
        role_label=role_label,
        skills=", ".join(resume_profile.get("skills", [])) or "not specified",
        technologies=", ".join(resume_profile.get("technologies", [])) or "not specified",
        domains=", ".join(resume_profile.get("domains", [])) or "not specified",
        experience_level=resume_profile.get("experience_level", "mid"),
        context=context_text,
        history_block=history_block,
        topic=topic,
    )
    result = generate_json(prompt, temperature=0.6)
    result.setdefault("topic", topic)
    result.setdefault("difficulty", "applied")
    return result


SUMMARY_PROMPT = """You are reviewing a completed technical interview transcript for a {role_label} candidate.

Transcript:
{transcript}

Provide a brief structured assessment as STRICT JSON only, no markdown fences:
{{
  "overall_impression": "2-3 sentence summary of how the candidate performed",
  "strengths": ["short phrase", ...],
  "areas_to_probe_further": ["short phrase", ...],
  "topics_covered": ["short phrase", ...]
}}
"""


def generate_summary_insights(role_slug: str, qa_pairs: list[dict]) -> dict:
    role_label = ROLES.get(role_slug, role_slug)
    transcript = "\n\n".join(
        f"Q{i+1} ({qa['topic']}, {qa['difficulty']}): {qa['question']}\nA{i+1}: {qa['answer'] or '(no answer given)'}"
        for i, qa in enumerate(qa_pairs)
    )
    if not transcript.strip():
        return {"overall_impression": "No answers were recorded.", "strengths": [],
                "areas_to_probe_further": [], "topics_covered": []}
    prompt = SUMMARY_PROMPT.format(role_label=role_label, transcript=transcript)
    try:
        return generate_json(prompt, temperature=0.3)
    except Exception:
        return {"overall_impression": "Automated insight generation failed; review the transcript manually.",
                "strengths": [], "areas_to_probe_further": [], "topics_covered": []}
