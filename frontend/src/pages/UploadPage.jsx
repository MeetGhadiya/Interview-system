import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function UploadPage() {
  const [roles, setRoles] = useState([]);
  const [roleSlug, setRoleSlug] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [extracted, setExtracted] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.listRoles().then((data) => {
      setRoles(data);
      if (data.length) setRoleSlug(data[0].slug);
    }).catch((e) => setError(e.message));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !roleSlug) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.uploadResume(roleSlug, file);
      setExtracted(result);
      setTimeout(() => navigate(`/interview/${result.session_id}`), 900);
    } catch (err) {
      setError(err.message);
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

        {extracted ? (
          <div style={{ background: "var(--success-soft)", border: "1px solid var(--success)", borderRadius: "var(--radius)", padding: 16, fontSize: 13.5 }}>
            Resume parsed — {extracted.extracted.skills.length} skills, {extracted.extracted.technologies.length} technologies detected.
            Starting interview…
          </div>
        ) : (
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
