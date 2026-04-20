"use strict";

const express = require("express");
const path = require("path");
const generatorModule = require("./generator");
console.log("generator exports:", generatorModule);
const { generateHtml } = generatorModule;

const app = express();
app.use(express.json({ limit: "2mb" }));

// Serve the UI
app.use(express.static(path.join(__dirname, "public")));

// Generation endpoint (your "secret sauce" lives server-side)
app.post("/api/generate", (req, res) => {
  try {
    console.log("POST /api/generate payload received");
    const html = generateHtml(req.body || {});
    console.log("HTML generated successfully");
    res.json({ html });
  } catch (err) {
    console.error("GENERATION ERROR:", err);
    res.status(500).json({
      error: "Generation failed",
      detail: String(err?.message || err)
    });
  }
});
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Rubriqo HFGG backend running at http://localhost:${PORT}`);
});
