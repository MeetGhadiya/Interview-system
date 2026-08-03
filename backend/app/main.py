"""FastAPI application entrypoint. Wires up routers, CORS, and DB table creation."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine, ensure_sqlite_schema
from app.models import db_models  # noqa: F401 - ensures models are registered before create_all
from app.config import settings
from app.routers import roles, resume, interview, admin

Base.metadata.create_all(bind=engine)
ensure_sqlite_schema()

app = FastAPI(title="AI Candidate Screening System", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.frontend_origin,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://interview-system-ruby.vercel.app",
        "https://interview-system-glgy1e6u2-mg-767e.vercel.app",
        "https://interview-system-git-main-mg-767e.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(roles.router)
app.include_router(resume.router)
app.include_router(interview.router)
app.include_router(admin.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
