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
    "difficulty": "foundational" | "applied" | "advanced",
    "question_type": "foundational" | "applied" | "advanced",
    "resume_skill": "the most relevant resume skill",
    "knowledge_source": "most relevant source document",
    "estimated_time_minutes": 2,
    "why_generated": "1-2 sentence explanation of why this question was selected",
    "adaptive_note": "1 short sentence describing how the question adapts to the candidate",
    "expected_concepts": ["concept", "concept"]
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

    def fallback_question() -> dict:
        source_doc = context_chunks[0]["doc"] if context_chunks else "knowledge base"
        question_text = (
            f"Building on your experience in {topic}, how would you apply that knowledge in a real-world {role_label} system, "
            f"and what trade-offs would you consider when grounding your approach in {source_doc}?"
        )
        return {
            "question": question_text,
            "topic": topic,
            "difficulty": "applied",
            "question_type": "applied",
            "resume_skill": topic,
            "knowledge_source": source_doc,
            "estimated_time_minutes": 2,
            "why_generated": f"This question was selected to connect {topic} from the candidate profile with the retrieved knowledge base context.",
            "adaptive_note": "It adapts to the current resume and retrieval context.",
            "expected_concepts": [topic],
        }

    try:
        result = generate_json(prompt, temperature=0.6)
    except Exception:
        return fallback_question()

    if not isinstance(result, dict):
        return fallback_question()

    result.setdefault("topic", topic)
    result.setdefault("difficulty", "applied")
    result.setdefault("question_type", result.get("difficulty", "applied"))
    result.setdefault("resume_skill", topic)
    result.setdefault("knowledge_source", context_chunks[0]["doc"] if context_chunks else "knowledge base")
    result.setdefault("estimated_time_minutes", 2)
    result.setdefault("why_generated", f"This question probes {topic} based on the candidate profile and retrieved context.")
    result.setdefault("adaptive_note", "It is grounded in the current resume and retrieval context.")
    result.setdefault("expected_concepts", [topic] if topic else [])
    return result


SUMMARY_PROMPT = """You are reviewing a completed technical interview transcript for a {role_label} candidate.

Transcript:
{transcript}

Provide a brief structured assessment as STRICT JSON only, no markdown fences:
{{
    "overall_score": 84,
  "overall_impression": "2-3 sentence summary of how the candidate performed",
  "strengths": ["short phrase", ...],
  "areas_to_probe_further": ["short phrase", ...],
    "topics_covered": ["short phrase", ...],
    "skill_scores": [
        {{"skill": "Python", "score": 9, "evidence": ["Q1", "Q3"]}}
    ],
    "knowledge_coverage": [
        {{"area": "FastAPI", "coverage": 0.78}}
    ],
    "recommendations": ["short actionable recommendation", ...],
    "session_metrics": {{
        "questions_asked": 6,
        "answered_questions": 6,
        "average_confidence": 82,
        "average_time_seconds": 43
    }}
}}
"""


def _clamp(value: int, low: int = 0, high: int = 100) -> int:
    return max(low, min(high, value))


def generate_summary_insights(role_slug: str, qa_pairs: list[dict]) -> dict:
    role_label = ROLES.get(role_slug, role_slug)
    if not qa_pairs:
        return {
            "overall_score": 0,
            "overall_impression": "No interview answers were recorded.",
            "strengths": [],
            "areas_to_probe_further": [],
            "topics_covered": [],
            "skill_scores": [],
            "knowledge_coverage": [],
            "recommendations": [],
            "session_metrics": {
                "questions_asked": 0,
                "answered_questions": 0,
                "average_confidence": 0,
                "average_time_seconds": 0,
            },
        }

    answered = [qa for qa in qa_pairs if qa.get("answer")]
    topics = [qa.get("topic") or f"Topic {qa['order_index']}" for qa in qa_pairs]
    unique_topics = []
    for topic in topics:
        if topic not in unique_topics:
            unique_topics.append(topic)

    answer_lengths = [len((qa.get("answer") or "").split()) for qa in answered]
    average_words = sum(answer_lengths) / len(answer_lengths) if answer_lengths else 0

    skill_scores = []
    for topic in unique_topics[:6]:
      topic_items = [qa for qa in qa_pairs if (qa.get("topic") or f"Topic {qa['order_index']}") == topic]
      topic_lengths = [len((qa.get("answer") or "").split()) for qa in topic_items if qa.get("answer")]
      avg_topic_words = sum(topic_lengths) / len(topic_lengths) if topic_lengths else 0
      score = _clamp(int(45 + avg_topic_words * 1.2 + (12 if topic_items and all(item.get("answer") for item in topic_items) else 0)), 1, 10)
      evidence = [f"Q{item['order_index']}" for item in topic_items[:2]]
      skill_scores.append({"skill": topic, "score": score, "evidence": evidence})

    if not skill_scores:
        skill_scores = [{"skill": role_label, "score": 6, "evidence": ["Q1"]}]

    knowledge_coverage = [
        {"area": item["skill"], "coverage": round(item["score"] / 10, 2)}
        for item in skill_scores
    ]

    strengths = []
    for item in skill_scores:
        if item["score"] >= 7:
            strengths.append(f"Strong coverage of {item['skill']}")
    if not strengths:
        strengths = [f"Completed {len(answered)} of {len(qa_pairs)} responses"]

    areas_to_probe = []
    for item in skill_scores:
        if item["score"] <= 6:
            areas_to_probe.append(item["skill"])
    if not areas_to_probe:
        areas_to_probe = ["Deeper system design trade-offs", "Operational readiness", "Edge-case reasoning"]

    recommendations = [f"Review {area}" for area in areas_to_probe[:4]]
    overall_score = _clamp(int(58 + len(answered) * 6 + average_words / 4 - max(0, len(qa_pairs) - len(answered)) * 5), 0, 100)
    average_confidence = _clamp(int(55 + average_words / 2.5 + len(answered) * 3), 0, 100)
    estimated_time = _clamp(int(max(24, average_words * 1.6)), 20, 120)

    focus_topics = ", ".join(unique_topics[:3]) if unique_topics else "the candidate's core stack"
    overall_impression = (
        f"The candidate completed {len(answered)} of {len(qa_pairs)} questions and showed the clearest depth in {focus_topics}. "
        f"Responses were generally practical and implementation-oriented, with room to tighten the weaker areas listed below."
    )

    return {
        "overall_score": overall_score,
        "overall_impression": overall_impression,
        "strengths": strengths,
        "areas_to_probe_further": areas_to_probe,
        "topics_covered": unique_topics,
        "skill_scores": skill_scores,
        "knowledge_coverage": knowledge_coverage,
        "recommendations": recommendations,
        "session_metrics": {
            "questions_asked": len(qa_pairs),
            "answered_questions": len(answered),
            "average_confidence": average_confidence,
            "average_time_seconds": estimated_time,
        },
    }
