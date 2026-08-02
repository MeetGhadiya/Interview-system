import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import UploadPage from "./pages/UploadPage.jsx";
import InterviewPage from "./pages/InterviewPage.jsx";
import SummaryPage from "./pages/SummaryPage.jsx";
import Layout from "./components/Layout.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/interview/:sessionId" element={<InterviewPage />} />
          <Route path="/summary/:sessionId" element={<SummaryPage />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  </React.StrictMode>
);
