"""
CLI helper to (re)ingest all roles' knowledge bases into ChromaDB.
Run this once after adding/replacing documents in data/knowledge_base/<role>/.

Usage:
    python ingest_kb.py            # ingest all roles
    python ingest_kb.py backend-engineer   # ingest a single role
"""
import sys
from app.config import ROLES
from app.services.rag_pipeline import ingest_role

if __name__ == "__main__":
    targets = sys.argv[1:] or list(ROLES.keys())
    for slug in targets:
        if slug not in ROLES:
            print(f"Skipping unknown role '{slug}'. Valid: {list(ROLES)}")
            continue
        print(f"Ingesting role '{slug}' ({ROLES[slug]})...")
        result = ingest_role(slug)
        print(f"  -> {result['files_ingested']} file(s), {result['chunks_stored']} chunk(s) stored")
    print("Done.")
