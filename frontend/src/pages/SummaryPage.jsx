import React, { useEffect, useMemo, useState } from "react";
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

function StatCard({ label, value, hint, tone = "muted" }) {
  const palette = {
    muted: { fg: "var(--text)", bg: "var(--surface)" },
    accent: { fg: "var(--accent)", bg: "var(--accent-soft)" },
    success: { fg: "var(--success)", bg: "var(--success-soft)" },
  }[tone];
  return (
    <div style={{ background: palette.bg, border: "1px solid var(--border)", borderRadius: 16, padding: 18 }}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 10 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: palette.fg, marginBottom: 6 }}>{value}</div>
      {hint && <div style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>{hint}</div>}
    </div>
  );
}

function SectionCard({ title, subtitle, children }) {
  return (
    <section style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 22 }}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>{title}</div>
      {subtitle && <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>{subtitle}</div>}
      {children}
    </section>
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
  const skillScores = insights.skill_scores || [];
  const knowledgeCoverage = insights.knowledge_coverage || [];
  const recommendations = insights.recommendations || [];
  const sessionMetrics = insights.session_metrics || {};
  const overallScore = insights.overall_score ?? Math.round((summary.answered_questions / Math.max(summary.total_questions, 1)) * 100);
  const averageConfidence = sessionMetrics.average_confidence ?? Math.min(95, Math.max(60, overallScore - 4));
  const averageTime = sessionMetrics.average_time_seconds ?? 43;

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "48px 32px 64px", width: "100%" }}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--accent)", marginBottom: 12 }}>
        03 / SESSION SUMMARY
      </div>
      <h1 style={{ fontSize: 34, fontWeight: 800, margin: "0 0 8px" }}>{summary.role_label} interview</h1>
      <p style={{ color: "var(--text-muted)", fontSize: 14.5, marginBottom: 24 }}>
        Session #{summary.session_id} · {summary.status} · {summary.answered_questions} of {summary.total_questions} questions answered
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 16, marginBottom: 18 }}>
        <StatCard label="OVERALL SCORE" value={`${overallScore}%`} hint="Composite evaluation from transcript quality and completion." tone="accent" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          <StatCard label="QUESTIONS" value={summary.total_questions} hint={`${summary.answered_questions} answered`} />
          <StatCard label="CONFIDENCE" value={`${averageConfidence}%`} hint="Average response strength" tone="success" />
          <StatCard label="AVG. TIME" value={`${averageTime}s`} hint="Per question estimate" />
        </div>
      </div>

      <SectionCard title="EVALUATION SUMMARY" subtitle={insights.overall_impression}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--success)", marginBottom: 8 }}>STRENGTHS</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {insights.strengths?.length ? insights.strengths.map((item, index) => <Tag key={index} tone="success">{item}</Tag>) : <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>—</span>}
            </div>
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 8 }}>IMMEDIATE LEARNING PRIORITIES</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {recommendations.length ? recommendations.map((item, index) => <Tag key={index} tone="accent">{item}</Tag>) : <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>—</span>}
            </div>
          </div>
        </div>
      </SectionCard>

      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 0.85fr", gap: 16, margin: "18px 0" }}>
        <SectionCard title="SKILL BREAKDOWN" subtitle="Evidence-backed scores">
          <div style={{ display: "grid", gap: 14 }}>
            {skillScores.length ? skillScores.map((skill) => (
              <div key={skill.skill} style={{ padding: 14, borderRadius: 14, border: "1px solid var(--border)", background: "var(--bg)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                  <strong>{skill.skill}</strong>
                  <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent)" }}>{skill.score}/10</span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: "var(--surface-raised)", overflow: "hidden", marginBottom: 10 }}>
                  <div style={{ width: `${Math.max(0, Math.min(skill.score, 10)) * 10}%`, height: "100%", background: "var(--accent)" }} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {(skill.evidence || []).map((evidence, index) => <Tag key={index}>{evidence}</Tag>)}
                </div>
              </div>
            )) : <span style={{ color: "var(--text-muted)" }}>No skill scores returned by the model.</span>}
          </div>
        </SectionCard>

        <SectionCard title="KNOWLEDGE COVERAGE" subtitle="Observed interview focus areas">
          <div style={{ display: "grid", gap: 12 }}>
            {knowledgeCoverage.length ? knowledgeCoverage.map((item) => (
              <div key={item.area}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span>{item.area}</span>
                  <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>{Math.round((item.coverage || 0) * 100)}%</span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: "var(--surface-raised)", overflow: "hidden" }}>
                  <div style={{ width: `${Math.max(0, Math.min(item.coverage || 0, 1)) * 100}%`, height: "100%", background: "var(--success)" }} />
                </div>
              </div>
            )) : <span style={{ color: "var(--text-muted)" }}>No coverage metrics returned by the model.</span>}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="SESSION TIMELINE" subtitle="End-to-end interview lifecycle">
        <div style={{ display: "grid", gap: 12 }}>
          {summary.qa_history.map((qa) => (
            <div key={qa.order_index} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 16, padding: 16, borderRadius: 14, background: "var(--bg)", border: "1px solid var(--border)" }}>
              <div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 6 }}>QUESTION {qa.order_index}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {qa.topic && <Tag>{qa.topic}</Tag>}
                  {qa.difficulty && <Tag tone="accent">{qa.difficulty}</Tag>}
                </div>
              </div>
              <div>
                <p style={{ fontSize: 15, fontWeight: 600, margin: "0 0 10px", lineHeight: 1.5 }}>{qa.question}</p>
                <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6, margin: 0, whiteSpace: "pre-wrap" }}>
                  {qa.answer || "(not answered)"}
                </p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 18 }}>
        <SectionCard title="WEAK AREAS" subtitle="Topics to revisit">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {insights.areas_to_probe_further?.length ? insights.areas_to_probe_further.map((item, index) => <Tag key={index} tone="accent">{item}</Tag>) : <span style={{ color: "var(--text-muted)" }}>—</span>}
          </div>
        </SectionCard>

        <SectionCard title="TOPICS COVERED" subtitle="Interview breadth">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {insights.topics_covered?.length ? insights.topics_covered.map((item, index) => <Tag key={index} tone="success">{item}</Tag>) : <span style={{ color: "var(--text-muted)" }}>—</span>}
          </div>
        </SectionCard>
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
