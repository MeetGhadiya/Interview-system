# AI-Powered Candidate Screening System

A role-based technical interview simulator. A candidate uploads a resume and picks a role;
the system parses the resume, retrieves grounded context from a role-specific knowledge base
(RAG), and generates interview questions that are influenced by the candidate's actual
background rather than a fixed question bank.

## Architecture

```
frontend/  React (Vite) - resume upload, interview flow, summary view
backend/   FastAPI - orchestration, RAG pipeline, persistence
  app/
    routers/      resume.py, interview.py, roles.py, admin.py  (HTTP layer only)
    services/      resume_parser.py, rag_pipeline.py, question_generator.py,
                    interview_service.py, gemini_client.py      (business logic)
    models/         db_models.py  (SQLAlchemy: sessions, questions, answers)
    data/
      knowledge_base/<role-slug>/   source .txt/.pdf documents per role
      chroma_db/                    persisted vector store (generated)
      interview.db                  SQLite (generated)
```

**Why this split:** routers stay thin (HTTP concerns only - validation, status codes),
`interview_service.py` is the single place that orchestrates the pipeline
(resume profile → query construction → retrieval → generation → persistence), and
`gemini_client.py` isolates the only file that would need to change if the LLM provider
were swapped later.

## System flow

1. **Candidate entry** — resume (PDF/TXT) + role selected → `POST /api/resume/upload`
2. **Resume processing** — text extracted (`pypdf`), then Gemini extracts structured
   `{skills, technologies, domains, experience_level}` as JSON
3. **Context construction** — `question_generator.build_query()` picks the next
   unexplored skill/domain from the resume (falling back to role-default topics once
   the resume is exhausted) and turns it into a retrieval query
4. **Knowledge retrieval (RAG)** — the query is embedded and matched against that role's
   Chroma collection; top-k chunks come back with their source document
5. **Question generation** — Gemini generates one question grounded in the retrieved
   chunks, shaped by the candidate's background and experience level, and (from the
   second question onward) aware of the previous Q&A so it can probe a revealed gap
6. **Interactive interview** — frontend fetches one question at a time, session state
   lives server-side keyed by `session_id`
7. **Response handling** — every question stores which chunks grounded it
   (`source_chunks_json`) before the answer is even given, so traceability isn't
   reconstructed after the fact; answers persist 1:1 against their question
8. **Final output** — `GET /api/interview/{id}/summary` returns the full transcript plus
   a short LLM-generated assessment (strengths / areas to probe further)

## Key design decisions

- **Gemini for both chat and embeddings** (`gemini-1.5-flash` + `text-embedding-004`) —
  free-tier friendly, single provider, isolated behind `gemini_client.py`.
- **ChromaDB, one collection per role** — keeps retrieval scoped to the right corpus
  without metadata filtering, and keeps re-ingesting one role's documents independent
  of the others.
- **Chunking: ~800 chars, 150 overlap** — large enough to stay topically coherent for
  grounding a single question, small enough that a chunk isn't a mash of unrelated ideas;
  overlap avoids splitting a concept mid-explanation.
- **Adaptive but bounded** — each question after the first is generated with the previous
  Q&A in the prompt, so the model can probe a gap the candidate revealed, while
  `MAX_QUESTIONS_PER_INTERVIEW` keeps sessions finite and predictable.
- **SQLite by default** — zero setup for evaluation; swapping `DATABASE_URL` to Postgres
  in `.env` is enough to move to a real DB since only vanilla SQLAlchemy is used.
- **Traceability by construction** — `source_chunks_json` is written at question-creation
  time, not derived afterward, so "why was this question asked" is always answerable.

## Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- A free Gemini API key: https://aistudio.google.com/apikey

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# edit .env and set GEMINI_API_KEY=<your key>

# Ingest the bundled knowledge base into ChromaDB (run once, or after editing data/knowledge_base/)
python ingest_kb.py

uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000` (docs at `/docs`).

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:8000 (default is fine locally)
npm run dev
```

Frontend runs at `http://localhost:5173`.

### GitHub Pages deployment note

If you deploy the frontend to GitHub Pages, update `frontend/.env` (or set a production env file before building) so `VITE_API_URL` points to a deployed backend URL. The frontend is static, so the API cannot stay on `localhost` after deployment.

This project already uses a hash-based router for GitHub Pages compatibility, so nested routes continue to work after refresh.

### 3. Use your own knowledge base (optional but recommended)

The repo ships with original, hand-written conceptual notes per role (see
`backend/data/knowledge_base/<role>/*.txt`) so the system works out of the box without
any external downloads. To use the actual reference books from the assignment brief:

1. Download the relevant PDFs for each role.
2. Drop them into `backend/data/knowledge_base/<role-slug>/` (e.g. `ai-ml-engineer/`).
3. Re-run `python ingest_kb.py` (or `POST /api/admin/ingest/{role_slug}`).

Roles are defined in `backend/app/config.py::ROLES` — add a new role there and a matching
folder under `knowledge_base/` to support it.

## API summary

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/roles` | List available roles |
| POST | `/api/resume/upload` | Upload resume + role → creates a session |
| POST | `/api/interview/{session_id}/next-question` | Get (or generate) the next question |
| POST | `/api/interview/{session_id}/answer` | Submit an answer to a question |
| GET | `/api/interview/{session_id}/summary` | Full transcript + generated insights |
| POST | `/api/admin/ingest/{role_slug}` | (Re)ingest a role's knowledge base |

## Notes / possible extensions

- Difficulty currently adapts to `experience_level` inferred from the resume; a natural
  extension is adapting mid-interview based on answer quality (e.g. a lightweight
  LLM-graded score per answer feeding into the next question's difficulty).
- The knowledge base ingestion script resets a role's collection on each run
  (idempotent re-ingestion) rather than appending, to avoid duplicate chunks.
- No auth layer is implemented since sessions are the unit of isolation for this
  assignment; a production version would add candidate/recruiter auth in front of it.
