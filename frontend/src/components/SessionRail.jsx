import React from "react";

/**
 * Left-hand transcript log: shows each question slot as a terminal-style
 * line with a status indicator (pending / active / answered). This is the
 * "signature" visual element -  it makes session state and traceability
 * (how many questions, which are done) legible at a glance.
 */
export default function SessionRail({ total, current, answeredCount, roleLabel }) {
  const slots = Array.from({ length: total }, (_, i) => i + 1);

  return (
    <aside
      style={{
        width: 260,
        borderRight: "1px solid var(--border)",
        padding: "28px 20px",
        flexShrink: 0,
      }}
    >
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>
        ROLE
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 28 }}>{roleLabel}</div>

      <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginBottom: 12 }}>
        SESSION LOG
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {slots.map((n) => {
          const isAnswered = n <= answeredCount;
          const isActive = n === current;
          return (
            <div
              key={n}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "8px 10px",
                borderRadius: 6,
                background: isActive ? "var(--accent-soft)" : "transparent",
                fontFamily: "var(--font-mono)",
                fontSize: 12.5,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: isAnswered ? "var(--success)" : isActive ? "var(--accent)" : "var(--border)",
                  flexShrink: 0,
                }}
              />
              <span style={{ color: isActive ? "var(--text)" : "var(--text-muted)" }}>
                question_{String(n).padStart(2, "0")}
              </span>
              {isAnswered && <span style={{ marginLeft: "auto", color: "var(--success)" }}>done</span>}
              {isActive && !isAnswered && <span style={{ marginLeft: "auto", color: "var(--accent)" }}>active</span>}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
