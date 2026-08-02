"""Admin utility to (re)ingest a role's knowledge base into its Chroma collection.
Not part of the candidate-facing flow; run once after dropping PDFs/txt files
into backend/data/knowledge_base/<role_slug>/."""
from fastapi import APIRouter, HTTPException
from app.config import ROLES
from app.services import rag_pipeline

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/ingest/{role_slug}")
def ingest_role(role_slug: str):
    if role_slug not in ROLES:
        raise HTTPException(status_code=400, detail=f"Unknown role '{role_slug}'. Valid roles: {list(ROLES)}")
    try:
        result = rag_pipeline.ingest_role(role_slug)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    return result


@router.post("/ingest-all")
def ingest_all():
    results = []
    for slug in ROLES:
        try:
            results.append(rag_pipeline.ingest_role(slug))
        except FileNotFoundError as e:
            results.append({"role": slug, "error": str(e)})
    return results
