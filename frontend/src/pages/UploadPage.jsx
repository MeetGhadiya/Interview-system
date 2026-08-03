import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

const pipelineStages = [
  "Upload resume",
  "Parse document",
  "Extract skills",
  "Build retrieval query",
  "Search knowledge base",
  "Generate interview",
];

const featureCards = [
  ["Resume parsing", "Text extraction from PDF/TXT"],
  ["Skill extraction", "Structured resume profile"],
  ["Knowledge retrieval", "Role-specific vector search"],
  ["Adaptive interview", "Question follows your profile"],
];

function MetricCard({ title, value, detail }) {
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 16,
        background: "linear-gradient(180deg, rgba(245,166,35,0.08), rgba(22,25,34,0.92))",
        padding: 16,
      }}
    >
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>{value}</div>
      <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>{detail}</div>
    </div>
  );
}

function PipelineRow({ label, detail, state }) {
  const colors = {
    done: { bg: "rgba(61,220,132,0.12)", fg: "var(--success)" },
    active: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    pending: { bg: "var(--surface-raised)", fg: "var(--text-muted)" },
  }[state];

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        alignItems: "center",
        padding: "10px 12px",
        borderRadius: 12,
        background: colors.bg,
        border: "1px solid var(--border)",
      }}
    >
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 2 }}>{label}</div>
        <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{detail}</div>
      </div>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: colors.fg }}>{state}</div>
    </div>
  );
}

export default function UploadPage() {
  const [roles, setRoles] = useState([]);
  const [roleSlug, setRoleSlug] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [extracted, setExtracted] = useState(null);
  const [progressPhase, setProgressPhase] = useState("idle");
  const [stageIndex, setStageIndex] = useState(0);
  const navigate = useNavigate();

  const resumeSignals = useMemo(() => {
    const profile = extracted?.extracted;
    if (!profile) return [];
    return [
      ...(profile.skills || []).slice(0, 3),
      ...(profile.technologies || []).slice(0, 3),
      ...(profile.domains || []).slice(0, 2),
    ];
  }, [extracted]);

  useEffect(() => {
    api
      .listRoles()
      .then((data) => {
        setRoles(data);
        if (data.length) setRoleSlug(data[0].slug);
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (progressPhase !== "running") return undefined;
    setStageIndex(0);
    const timer = setInterval(() => {
      setStageIndex((current) => Math.min(current + 1, pipelineStages.length - 1));
    }, 650);
    return () => clearInterval(timer);
  }, [progressPhase]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !roleSlug) return;
    setLoading(true);
    setError(null);
    setExtracted(null);
    setProgressPhase("running");
    try {
      const result = await api.uploadResume(roleSlug, file);
      setExtracted(result);
      setProgressPhase("ready");
      setStageIndex(pipelineStages.length - 1);
      setLoading(false);
      setTimeout(() => navigate(`/interview/${result.session_id}`), 1000);
    } catch (err) {
      setError(err.message);
      setProgressPhase("error");
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "44px 32px 64px", width: "100%" }}>
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.15fr) minmax(320px, 0.85fr)",
          gap: 20,
          alignItems: "start",
          marginBottom: 24,
        }}
      >
        <div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--accent)", marginBottom: 12 }}>
            01 / CANDIDATE ENTRY
          </div>
          <h1 style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.04em", margin: "0 0 16px", maxWidth: 700 }}>
            Upload a resume, then let the system explain itself.
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 17, lineHeight: 1.7, margin: "0 0 24px", maxWidth: 680 }}>
            The interview adapts from the candidate profile, retrieves grounded context from the knowledge base,
            and generates questions with visible traceability for reviewers.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 26 }}>
            <a
              href="#start"
              style={{
                textDecoration: "none",
                padding: "12px 18px",
                borderRadius: 999,
                background: "var(--accent)",
                color: "#161200",
                fontWeight: 800,
                fontSize: 14,
              }}
            >
              Start screening
            </a>
            <a
              href="#workflow"
              style={{
                textDecoration: "none",
                padding: "12px 18px",
                borderRadius: 999,
                border: "1px solid var(--border)",
                color: "var(--text)",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              View workflow
            </a>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {[
              "Resume intelligence",
              "RAG transparency",
              "Adaptive questioning",
              "Evidence-backed evaluation",
            ].map((tag) => (
              <span
                key={tag}
                style={{
                  padding: "7px 11px",
                  borderRadius: 999,
                  background: "var(--surface-raised)",
                  border: "1px solid var(--border)",
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          <MetricCard title="WHAT REVIEWERS SEE" value="Enterprise AI screening" detail="A polished screening flow with resume parsing, retrieval, and evaluation shown directly in the UI." />
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 18,
              background: "var(--surface)",
              padding: 18,
            }}
          >
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 12 }}>
              SYSTEM SNAPSHOT
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              <PipelineRow label="Resume parsed" detail="PDF/TXT extraction" state="done" />
              <PipelineRow label="Skills extracted" detail="Structured candidate profile" state="done" />
              <PipelineRow label="Knowledge retrieved" detail="Role-specific vector search" state="done" />
              <PipelineRow label="Question generation" detail="Adaptive interview prompt" state="active" />
            </div>
          </div>
        </div>
      </section>

      <section id="workflow" style={{ marginBottom: 28 }}>
        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 14 }}>
          WHAT HAPPENS NEXT
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          {featureCards.map(([title, text]) => (
            <div
              key={title}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 16,
                background: "linear-gradient(180deg, rgba(245,166,35,0.10), rgba(22,25,34,0.96))",
                padding: 18,
                minHeight: 132,
              }}
            >
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 8 }}>
                STEP
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>{title}</div>
              <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>{text}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="start" style={{ display: "grid", gridTemplateColumns: "minmax(0, 0.95fr) minmax(320px, 1.05fr)", gap: 18, alignItems: "start" }}>
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: 18,
            background: "var(--surface)",
            padding: 22,
          }}
        >
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 10 }}>
            CANDIDATE SETUP
          </div>
          <form onSubmit={handleSubmit}>
            <label style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
              TARGET ROLE
            </label>
            <select
              value={roleSlug}
              onChange={(e) => setRoleSlug(e.target.value)}
              style={{
                width: "100%",
                padding: "13px 14px",
                background: "var(--bg)",
                border: "1px solid var(--border)",
                borderRadius: 14,
                color: "var(--text)",
                fontSize: 14,
                marginBottom: 18,
              }}
            >
              {roles.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.label}
                </option>
              ))}
            </select>

            <label style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
              RESUME (PDF OR TXT)
            </label>
            <div
              style={{
                border: "1px dashed var(--border)",
                borderRadius: 16,
                padding: 28,
                textAlign: "center",
                marginBottom: 20,
                background: "var(--bg)",
              }}
            >
              <input
                id="resume-file"
                type="file"
                accept=".pdf,.txt"
                onChange={(e) => setFile(e.target.files[0])}
                style={{ display: "none" }}
              />
              <label htmlFor="resume-file" style={{ cursor: "pointer" }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                  {file ? file.name : "Click to choose a file"}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {file ? `${(file.size / 1024).toFixed(0)} KB` : ".pdf or .txt, up to a few MB"}
                </div>
              </label>
            </div>

            {error && (
              <div style={{ color: "var(--danger)", fontSize: 13, marginBottom: 16, fontFamily: "var(--font-mono)" }}>
                error: {error}
              </div>
            )}

            {!extracted && (
              <button
                type="submit"
                disabled={!file || !roleSlug || loading}
                style={{
                  width: "100%",
                  padding: "14px 16px",
                  background: !file || loading ? "var(--surface-raised)" : "var(--accent)",
                  color: !file || loading ? "var(--text-muted)" : "#161200",
                  border: "none",
                  borderRadius: 14,
                  fontWeight: 800,
                  fontSize: 14,
                  cursor: !file || loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "Analyzing resume…" : "Start interview"}
              </button>
            )}
          </form>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 18,
              background: "var(--surface)",
              padding: 20,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>
                  RESUME ANALYSIS PIPELINE
                </div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>
                  {progressPhase === "ready" ? "Interview ready" : progressPhase === "error" ? "Analysis failed" : "Analyzing resume"}
                </div>
              </div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>
                {stageIndex + 1}/{pipelineStages.length}
              </div>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              {pipelineStages.map((stage, index) => {
                const isActive = index === stageIndex;
                const isDone = index < stageIndex || progressPhase === "ready";
                return (
                  <PipelineRow
                    key={stage}
                    label={stage}
                    detail={isActive ? "Processing now" : index === 0 ? "User upload" : "Traceable stage"}
                    state={isDone ? "done" : isActive ? "active" : "pending"}
                  />
                );
              })}
            </div>

            {extracted && (
              <div style={{ marginTop: 14, background: "var(--success-soft)", border: "1px solid var(--success)", borderRadius: 14, padding: 14, fontSize: 13.5 }}>
                <div style={{ fontWeight: 800, marginBottom: 10 }}>
                  Resume parsed - {extracted.extracted.skills.length} skills, {extracted.extracted.technologies.length} technologies detected.
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {resumeSignals.map((signal) => (
                    <span
                      key={signal}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 999,
                        background: "rgba(61,220,132,0.12)",
                        color: "var(--success)",
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                      }}
                    >
                      {signal}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 18,
              background: "linear-gradient(180deg, rgba(61,220,132,0.06), rgba(22,25,34,0.94))",
              padding: 18,
            }}
          >
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>
              REVIEWER TAKEAWAY
            </div>
            <div style={{ fontSize: 14.5, lineHeight: 1.7, color: "var(--text)" }}>
              The system demonstrates resume parsing, skill extraction, RAG retrieval, adaptive questioning, and traceable evaluation in a single flow.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
