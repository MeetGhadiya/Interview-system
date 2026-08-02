const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function handle(res) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch (_) {}
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  listRoles: () => fetch(`${API_URL}/api/roles`).then(handle),

  uploadResume: (roleSlug, file) => {
    const form = new FormData();
    form.append("role_slug", roleSlug);
    form.append("file", file);
    return fetch(`${API_URL}/api/resume/upload`, { method: "POST", body: form }).then(handle);
  },

  nextQuestion: (sessionId) =>
    fetch(`${API_URL}/api/interview/${sessionId}/next-question`, { method: "POST" }).then(handle),

  previousQuestion: (sessionId, questionId) =>
    fetch(`${API_URL}/api/interview/${sessionId}/previous-question?current_question_id=${questionId}`).then(handle),

  submitAnswer: (sessionId, questionId, answerText) =>
    fetch(`${API_URL}/api/interview/${sessionId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question_id: questionId, answer_text: answerText }),
    }).then(handle),

  getSummary: (sessionId) =>
    fetch(`${API_URL}/api/interview/${sessionId}/summary`).then(handle),
};
