import React from "react";
import { Link } from "react-router-dom";

export default function Layout({ children }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          borderBottom: "1px solid var(--border)",
          padding: "18px 32px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Link to="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              background: "var(--accent)",
              boxShadow: "0 0 0 4px var(--accent-soft)",
            }}
          />
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 14, letterSpacing: "0.06em", color: "var(--text)" }}>
            SCREENING<span style={{ color: "var(--accent)" }}>::</span>SESSION
          </span>
        </Link>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)" }}>
          RAG-driven interview engine
        </span>
      </header>
      <main style={{ flex: 1, display: "flex" }}>{children}</main>
    </div>
  );
}
