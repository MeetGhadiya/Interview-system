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
    api.listRoles().then((data) => {
      setRoles(data);
      if (data.length) setRoleSlug(data[0].slug);
    }).catch((e) => setError(e.message));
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
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "64px 32px", width: "100%" }}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--accent)", marginBottom: 12 }}>
        01 / CANDIDATE ENTRY
      </div>
      <h1 style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15, margin: "0 0 12px" }}>
        Upload a resume, get a grounded interview.
      </h1>
      <p style={{ color: "var(--text-muted)", fontSize: 15, lineHeight: 1.6, margin: "0 0 40px" }}>
        Every question below is generated from your resume and retrieved directly from a
        role-specific knowledge base — not templated prompts.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 12,
          marginBottom: 32,
        }}
      >
        {[
          ["Resume parsing", "Text extraction from PDF/TXT"],
          ["Skill extraction", "Structured resume profile"],
          ["Knowledge retrieval", "Role-specific vector search"],
          ["Adaptive interview", "Question follows your profile"],
        ].map(([title, text]) => (
          <div
            key={title}
            style={{
              border: "1px solid var(--border)",
              borderRadius: 14,
              background: "linear-gradient(180deg, rgba(245,166,35,0.08), rgba(22,25,34,0.95))",
              padding: 16,
            }}
          >
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 6 }}>
              WHAT HAPPENS NEXT
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{title}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>{text}</div>
          </div>
        ))}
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
            padding: "12px 14px",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            color: "var(--text)",
            fontSize: 14,
            marginBottom: 24,
          }}
        >
          {roles.map((r) => (
            <option key={r.slug} value={r.slug}>{r.label}</option>
          ))}
        </select>

        <label style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
          RESUME (PDF OR TXT)
        </label>
        <div
          style={{
            border: "1px dashed var(--border)",
            borderRadius: "var(--radius)",
            padding: "28px",
            textAlign: "center",
            marginBottom: 28,
            background: "var(--surface)",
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
            <div style={{ fontSize: 14, marginBottom: 4 }}>
              {file ? file.name : "Click to choose a file"}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {file ? `${(file.size / 1024).toFixed(0)} KB` : ".pdf or .txt, up to a few MB"}
            </div>
          </label>
        </div>

        {error && (
          <div style={{ color: "var(--danger)", fontSize: 13, marginBottom: 20, fontFamily: "var(--font-mono)" }}>
            error: {error}
          </div>
        )}

        {(loading || extracted || progressPhase !== "idle") && (
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 16,
              background: "var(--surface)",
              padding: 18,
              marginBottom: 18,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>
                  RESUME ANALYSIS PIPELINE
                </div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>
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
                  <div
                    key={stage}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: isActive ? "var(--accent-soft)" : "var(--surface-raised)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{stage}</div>
                    <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: isDone ? "var(--success)" : "var(--text-muted)" }}>
                      {isDone ? "done" : isActive ? "active" : "pending"}
                    </div>
                  </div>
                );
              })}
            </div>

            {extracted && (
              <div style={{ marginTop: 14, background: "var(--success-soft)", border: "1px solid var(--success)", borderRadius: 12, padding: 14, fontSize: 13.5 }}>
                Resume parsed - {extracted.extracted.skills.length} skills, {extracted.extracted.technologies.length} technologies detected.
                <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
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
        )}

        {!extracted && (
          <button
            type="submit"
            disabled={!file || !roleSlug || loading}
            style={{
              width: "100%",
              padding: "14px",
              background: !file || loading ? "var(--surface-raised)" : "var(--accent)",
              color: !file || loading ? "var(--text-muted)" : "#161200",
              border: "none",
              borderRadius: "var(--radius)",
              fontWeight: 700,
              fontSize: 14,
              cursor: !file || loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Analyzing resume…" : "Start interview"}
          </button>
        )}
      </form>
    </div>
  );
}
