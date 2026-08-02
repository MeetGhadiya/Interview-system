import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api.js";

function Tag({ children, tone = "muted" }) {
  const colors = {
    muted: { bg: "var(--surface-raised)", fg: "var(--text-muted)" },
    accent: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    success: { bg: "var(--success-soft)", fg: "var(--success)" },
  }[tone];
  return (
    <span
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        padding: "3px 9px",
        borderRadius: 999,
        background: colors.bg,
        color: colors.fg,
      }}
    >
      {children}
    </span>
  );
}

export default function SummaryPage() {
  const { sessionId } = useParams();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getSummary(sessionId).then(setSummary).catch((e) => setError(e.message));
  }, [sessionId]);

  if (error) {
    return <div style={{ padding: 48, color: "var(--danger)", fontFamily: "var(--font-mono)" }}>error: {error}</div>;
  }
  if (!summary) {
    return <div style={{ padding: 48, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>compiling summary…</div>;
  }

  const { insights } = summary;

  return (
    <div style={{ maxWidth: 780, margin: "0 auto", padding: "56px 32px", width: "100%" }}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--accent)", marginBottom: 12 }}>
        03 / SESSION SUMMARY
      </div>
      <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 6px" }}>{summary.role_label} interview</h1>
      <p style={{ color: "var(--text-muted)", fontSize: 14, marginBottom: 36 }}>
        {summary.answered_questions} of {summary.total_questions} questions answered · session #{summary.session_id} ·{" "}
        {summary.status}
      </p>

      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          padding: 24,
          marginBottom: 36,
        }}
      >
        <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 10 }}>
          OVERALL IMPRESSION
        </div>
        <p style={{ fontSize: 15, lineHeight: 1.6, margin: "0 0 20px" }}>{insights.overall_impression}</p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--success)", marginBottom: 8 }}>
              STRENGTHS
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {insights.strengths?.length ? insights.strengths.map((s, i) => <Tag key={i} tone="success">{s}</Tag>) : (
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>—</span>
              )}
            </div>
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 8 }}>
              PROBE FURTHER
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {insights.areas_to_probe_further?.length ? insights.areas_to_probe_further.map((s, i) => <Tag key={i} tone="accent">{s}</Tag>) : (
                <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>—</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 14 }}>
        FULL TRANSCRIPT
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 40 }}>
        {summary.qa_history.map((qa) => (
          <div
            key={qa.order_index}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              padding: 20,
              background: "var(--surface)",
            }}
          >
            <div style={{ display: "flex", gap: 8, marginBottom: 10, alignItems: "center" }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>
                Q{qa.order_index}
              </span>
              {qa.topic && <Tag>{qa.topic}</Tag>}
              {qa.difficulty && <Tag>{qa.difficulty}</Tag>}
            </div>
            <p style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px", lineHeight: 1.5 }}>{qa.question}</p>
            <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6, margin: 0, whiteSpace: "pre-wrap" }}>
              {qa.answer || "(not answered)"}
            </p>
          </div>
        ))}
      </div>

      <Link
        to="/"
        style={{
          display: "inline-block",
          textDecoration: "none",
          padding: "12px 22px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          color: "var(--text)",
          fontSize: 13.5,
        }}
      >
        Start a new session
      </Link>
    </div>
  );
}
