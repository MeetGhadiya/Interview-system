"""
Thin wrapper around google-generativeai so the rest of the app never talks
to the SDK directly. Centralizes retry logic and makes it trivial to swap
providers later (only this file would change).
"""
import json
import google.generativeai as genai
from tenacity import retry, stop_after_attempt, wait_exponential
from app.config import settings

genai.configure(api_key=settings.gemini_api_key)

_chat_model = genai.GenerativeModel(settings.gemini_chat_model)


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
def embed_text(text: str, task_type: str = "retrieval_document") -> list[float]:
    """Embed a single piece of text using Gemini's embedding model."""
    result = genai.embed_content(
        model=settings.gemini_embedding_model,
        content=text,
        task_type=task_type,
    )
    return result["embedding"]


def embed_batch(texts: list[str], task_type: str = "retrieval_document") -> list[list[float]]:
    return [embed_text(t, task_type=task_type) for t in texts]


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
def generate_text(prompt: str, temperature: float = 0.7) -> str:
    response = _chat_model.generate_content(
        prompt,
        generation_config=genai.types.GenerationConfig(temperature=temperature),
    )
    return response.text.strip()


def generate_json(prompt: str, temperature: float = 0.4) -> dict:
    """Ask Gemini for strict JSON and parse it, stripping markdown fences if present."""
    raw = generate_text(prompt, temperature=temperature)
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:]
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start, end = cleaned.find("{"), cleaned.rfind("}")
        if start != -1 and end != -1:
            return json.loads(cleaned[start:end + 1])
        raise
