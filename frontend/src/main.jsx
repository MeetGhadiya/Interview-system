import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import UploadPage from "./pages/UploadPage.jsx";
import InterviewPage from "./pages/InterviewPage.jsx";
import SummaryPage from "./pages/SummaryPage.jsx";
import Layout from "./components/Layout.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/interview/:sessionId" element={<InterviewPage />} />
          <Route path="/summary/:sessionId" element={<SummaryPage />} />
        </Routes>
      </Layout>
    </HashRouter>
  </React.StrictMode>
);
