import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import SessionRail from "../components/SessionRail.jsx";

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
      <div style={{ flex: 1, maxWidth: 720, margin: "0 auto", padding: "56px 32px", width: "100%" }}>
        {loading && !question && (
          <div style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: 13 }}>
            retrieving context and generating question…
          </div>
        )}

        {error && (
          <div style={{ color: "var(--danger)", fontSize: 13, marginBottom: 20, fontFamily: "var(--font-mono)" }}>
            error: {error}
          </div>
        )}

        {question && (
          <>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 18 }}>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                }}
              >
                {question.topic || "general"}
              </span>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "var(--surface-raised)",
                  color: "var(--text-muted)",
                }}
              >
                {question.difficulty || "applied"}
              </span>
            </div>

            <h2 style={{ fontSize: 24, lineHeight: 1.4, fontWeight: 600, margin: "0 0 24px" }}>
              {question.text}
            </h2>

            {question.sources?.length > 0 && (
              <div style={{ marginBottom: 28 }}>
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
                  }}
                >
                  {showSources ? "hide" : "show"} grounding sources ({question.sources.length})
                </button>
                {showSources && (
                  <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                    {question.sources.map((s, i) => (
                      <div
                        key={i}
                        style={{
                          fontSize: 12.5,
                          color: "var(--text-muted)",
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                          padding: "10px 12px",
                        }}
                      >
                        <div style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", marginBottom: 4 }}>{s.doc}</div>
                        {s.preview}…
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Type your answer…"
                rows={7}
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
                    marginLeft: 12,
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
            </form>
          </>
        )}
      </div>
    </>
  );
}
