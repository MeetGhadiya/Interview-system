import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import SessionRail from "../components/SessionRail.jsx";

function Chip({ children, tone = "muted" }) {
  const palette = {
    muted: { bg: "var(--surface-raised)", fg: "var(--text-muted)" },
    accent: { bg: "var(--accent-soft)", fg: "var(--accent)" },
    success: { bg: "var(--success-soft)", fg: "var(--success)" },
  }[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        padding: "4px 10px",
        borderRadius: 999,
        background: palette.bg,
        color: palette.fg,
      }}
    >
      {children}
    </span>
  );
}

function Panel({ title, subtitle, children, tone = "default" }) {
  const borderColor = tone === "accent" ? "var(--accent)" : "var(--border)";
  return (
    <section
      style={{
        border: `1px solid ${borderColor}`,
        borderRadius: 16,
        padding: 18,
        background: tone === "accent" ? "var(--accent-soft)" : "var(--surface)",
      }}
    >
      {title && <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>{title}</div>}
      {subtitle && <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>{subtitle}</div>}
      {children}
    </section>
  );
}

export default function InterviewPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [error, setError] = useState(null);
  const [showSources, setShowSources] = useState(false);

  const retrievalContext = useMemo(() => question?.retrieval_context || [], [question]);
  const expectedConcepts = question?.expected_concepts || [];
  const progressPercent = question ? Math.round((question.order_index / question.total_questions) * 100) : 0;

  const loadNext = useCallback(async () => {
    setLoading(true);
    setError(null);
    setShowSources(false);
    try {
      const q = await api.nextQuestion(sessionId);
      setQuestion(q);
      setAnswer("");
    } catch (err) {
      if (err.message?.includes("already completed")) {
        navigate(`/summary/${sessionId}`);
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [sessionId, navigate]);

  const loadPrevious = useCallback(async () => {
    if (!question?.question_id) return;
    setLoading(true);
    setError(null);
    setShowSources(false);
    try {
      const q = await api.previousQuestion(sessionId, question.question_id);
      setQuestion(q);
      setAnswer(q.answer_text || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [question?.question_id, sessionId]);

  useEffect(() => {
    loadNext();
  }, [loadNext]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!answer.trim() || !question) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.submitAnswer(sessionId, question.question_id, answer.trim());
      setAnsweredCount((c) => Math.max(c, question.order_index));
      if (question.is_last) {
        navigate(`/summary/${sessionId}`);
      } else {
        await loadNext();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {question && (
        <SessionRail
          total={question.total_questions}
          current={question.order_index}
          answeredCount={answeredCount}
          roleLabel={question.role_label}
        />
      )}
      <div style={{ flex: 1, maxWidth: 840, margin: "0 auto", padding: "48px 32px 56px", width: "100%" }}>
        {loading && !question && (
          <Panel title="SESSION STATUS" subtitle="Retrieving context and generating question">
            <div style={{ display: "grid", gap: 10 }}>
              {["Resume parsed", "Skills extracted", "Retrieval running", "Question generation"].map((label, index) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: index === 0 ? "var(--text)" : "var(--text-muted)" }}>{label}</span>
                  <Chip tone={index === 3 ? "accent" : index < 3 ? "success" : "muted"}>{index === 3 ? "active" : "done"}</Chip>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {error && (
          <div style={{ color: "var(--danger)", fontSize: 13, marginBottom: 20, fontFamily: "var(--font-mono)" }}>
            error: {error}
          </div>
        )}

        {question && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 16, marginBottom: 18 }}>
              <Panel title="QUESTION 03 / 06" subtitle={question.topic || "General"} tone="accent">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                  <Chip tone="accent">{question.difficulty || "applied"}</Chip>
                  <Chip tone="muted">{question.question_type || question.difficulty || "applied"}</Chip>
                  <Chip tone="success">{question.estimated_time_minutes || 2} min</Chip>
                </div>
                <div style={{ fontSize: 15, lineHeight: 1.55, color: "var(--text-muted)" }}>
                  Progress {question.order_index} of {question.total_questions} questions
                </div>
                <div style={{ marginTop: 12, height: 8, borderRadius: 999, background: "var(--surface-raised)", overflow: "hidden" }}>
                  <div style={{ width: `${progressPercent}%`, height: "100%", background: "var(--accent)" }} />
                </div>
              </Panel>

              <Panel title="AI STATUS" subtitle="Adaptive interview engine">
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "var(--text-muted)" }}>Resume skill</span>
                    <strong style={{ fontSize: 13 }}>{question.resume_skill || question.topic || "—"}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "var(--text-muted)" }}>Knowledge source</span>
                    <strong style={{ fontSize: 13, textAlign: "right" }}>{question.knowledge_source || "RAG corpus"}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "var(--text-muted)" }}>Adaptive note</span>
                    <strong style={{ fontSize: 13, textAlign: "right" }}>{question.adaptive_note || "Grounded in resume + retrieval"}</strong>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel title="INTERVIEW QUESTION" subtitle={question.text}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                {question.resume_skill && <Chip tone="accent">Resume skill: {question.resume_skill}</Chip>}
                {question.knowledge_source && <Chip tone="muted">Source: {question.knowledge_source}</Chip>}
                <Chip tone="success">Question type: {question.question_type || question.difficulty}</Chip>
              </div>

              {expectedConcepts.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>
                    EXPECTED CONCEPTS
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {expectedConcepts.map((concept) => (
                      <Chip key={concept}>{concept}</Chip>
                    ))}
                  </div>
                </div>
              )}

              {question.why_generated && (
                <div style={{ marginBottom: 16, padding: 16, borderRadius: 14, background: "var(--surface-raised)", border: "1px solid var(--border)" }}>
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)", marginBottom: 6 }}>
                    WHY THIS QUESTION WAS GENERATED
                  </div>
                  <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.65, color: "var(--text)" }}>{question.why_generated}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowSources((s) => !s)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 11.5,
                  cursor: "pointer",
                  padding: 0,
                  marginBottom: 12,
                }}
              >
                {showSources ? "hide" : "show"} retrieved context ({retrievalContext.length || question.sources.length})
              </button>

              {showSources && (
                <div style={{ display: "grid", gap: 10, marginBottom: 18 }}>
                  {(retrievalContext.length ? retrievalContext : question.sources).map((item, index) => (
                    <div
                      key={`${item.doc}-${index}`}
                      style={{
                        fontSize: 13,
                        color: "var(--text-muted)",
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: 12,
                        padding: "12px 14px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
                        <strong style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", fontSize: 11.5 }}>{item.doc}</strong>
                        {typeof item.score === "number" && (
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--success)" }}>
                            retrieval score {item.score.toFixed(2)}
                          </span>
                        )}
                      </div>
                      {item.preview}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                {question.answer_text && (
                  <div style={{ marginBottom: 12, fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--success)" }}>
                    Saved answer loaded - edit and resubmit to update this response.
                  </div>
                )}
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your answer…"
                  rows={8}
                  style={{
                    width: "100%",
                    padding: 16,
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    color: "var(--text)",
                    fontSize: 14.5,
                    lineHeight: 1.6,
                    resize: "vertical",
                    fontFamily: "inherit",
                    marginBottom: 16,
                  }}
                />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                  <button
                    type="submit"
                    disabled={!answer.trim() || submitting}
                    style={{
                      padding: "13px 26px",
                      background: !answer.trim() || submitting ? "var(--surface-raised)" : "var(--accent)",
                      color: !answer.trim() || submitting ? "var(--text-muted)" : "#161200",
                      border: "none",
                      borderRadius: "var(--radius)",
                      fontWeight: 700,
                      fontSize: 14,
                      cursor: !answer.trim() || submitting ? "not-allowed" : "pointer",
                    }}
                  >
                    {submitting ? "Submitting…" : question.is_last ? "Submit & finish" : "Submit & continue"}
                  </button>
                  {question.order_index > 1 && (
                    <button
                      type="button"
                      onClick={loadPrevious}
                      disabled={submitting || loading}
                      style={{
                        padding: "13px 26px",
                        background: "transparent",
                        color: loading ? "var(--text-muted)" : "var(--accent)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius)",
                        fontWeight: 700,
                        fontSize: 14,
                        cursor: submitting || loading ? "not-allowed" : "pointer",
                      }}
                    >
                      Previous question
                    </button>
                  )}
                </div>
              </form>
            </Panel>
          </>
        )}
      </div>
    </>
  );
}
