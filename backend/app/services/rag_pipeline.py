"""
Retrieval-Augmented Generation pipeline: ingestion (chunk -> embed -> store)
and retrieval (query -> embed -> similarity search) against a per-role
Chroma collection.

Design choices:
- Chunking: ~800-character windows with 150-character overlap. Small enough
  to keep each chunk topically coherent (good for grounding a single
  question), large enough to preserve surrounding context so a chunk isn't
  a dangling sentence fragment.
- One Chroma collection per role: keeps retrieval scoped to the relevant
  textbook/corpus instead of relying on metadata filtering, and keeps
  ingestion for one role independent of the others.
"""
import os
import glob
import chromadb
from pypdf import PdfReader
from app.config import settings
from app.services.gemini_client import embed_text, embed_batch

_client = chromadb.PersistentClient(path=settings.chroma_persist_dir)


def _collection_name(role_slug: str) -> str:
    return f"kb_{role_slug.replace('-', '_')}"


def get_collection(role_slug: str):
    return _client.get_or_create_collection(name=_collection_name(role_slug))


def _read_pdf(path: str) -> str:
    reader = PdfReader(path)
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _read_text_file(path: str) -> str:
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 150) -> list[str]:
    text = " ".join(text.split())  # normalize whitespace
    if not text:
        return []
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start = end - overlap
    return [c for c in chunks if len(c.strip()) > 40]


def ingest_role(role_slug: str) -> dict:
    """Load every document under data/knowledge_base/<role_slug>/, chunk it,
    embed each chunk, and upsert into that role's Chroma collection."""
    role_dir = os.path.join(settings.knowledge_base_dir, role_slug)
    if not os.path.isdir(role_dir):
        raise FileNotFoundError(f"No knowledge base directory for role '{role_slug}' at {role_dir}")

    collection = get_collection(role_slug)
    # Reset the collection so re-running ingestion doesn't duplicate chunks.
    existing_ids = collection.get()["ids"]
    if existing_ids:
        collection.delete(ids=existing_ids)

    files = glob.glob(os.path.join(role_dir, "*.pdf")) + glob.glob(os.path.join(role_dir, "*.txt"))
    total_chunks = 0
    for path in files:
        doc_name = os.path.basename(path)
        raw = _read_pdf(path) if path.endswith(".pdf") else _read_text_file(path)
        chunks = chunk_text(raw)
        if not chunks:
            continue
        embeddings = embed_batch(chunks, task_type="retrieval_document")
        ids = [f"{doc_name}::{i}" for i in range(len(chunks))]
        metadatas = [{"doc": doc_name, "chunk_index": i} for i in range(len(chunks))]
        collection.add(ids=ids, embeddings=embeddings, documents=chunks, metadatas=metadatas)
        total_chunks += len(chunks)

    return {"role": role_slug, "files_ingested": len(files), "chunks_stored": total_chunks}


def retrieve(role_slug: str, query: str, top_k: int | None = None) -> list[dict]:
    """Return the most relevant chunks for a query, each with its source doc."""
    top_k = top_k or settings.retrieval_top_k
    collection = get_collection(role_slug)
    if collection.count() == 0:
        return []
    query_embedding = embed_text(query, task_type="retrieval_query")
    results = collection.query(query_embeddings=[query_embedding], n_results=min(top_k, collection.count()))
    hits = []
    distances = results.get("distances", [[]])[0] if isinstance(results, dict) else []
    for index, (doc, meta) in enumerate(zip(results["documents"][0], results["metadatas"][0])):
        distance = distances[index] if index < len(distances) else None
        score = None if distance is None else round(max(0.0, 1.0 - float(distance)), 2)
        hits.append({
            "doc": meta.get("doc", "unknown"),
            "text": doc,
            "chunk_index": meta.get("chunk_index"),
            "score": score,
        })
    return hits
