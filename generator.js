"use strict";

/**
 * Server-side "generator generator" logic.
 */

const TEMPLATE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Rubriqo Feedback Report</title>

<style>
  :root { --accent: #3F5AF0; }

  body{
    font-family:system-ui,-apple-system,sans-serif;
    margin:40px;
    background:#F7F6F3;
    color:#16181D;
    line-height:1.6;
  }

  .card{
    background:#fff;
    padding:32px;
    border-radius:12px;
    border:1px solid #E6E3DC;
    box-shadow:0 4px 12px rgba(0,0,0,0.03);
    max-width:800px;
    margin:auto;
  }

  h1{
    font-size:1.5rem;
    border-bottom:2px solid var(--accent);
    padding-bottom:12px;
    margin-bottom:24px;
  }

  h3{
    color:var(--accent);
    font-size:1rem;
    text-transform:uppercase;
    letter-spacing:0.05em;
    margin-top:24px;
  }

  .mlo-list{
    font-size:0.9rem;
    color:#6B7280;
    margin-bottom:20px;
  }

  input[type="range"]{
    width:100%;
    accent-color:var(--accent);
  }

  .control-row{
    margin:15px 0;
    display:grid;
    grid-template-columns: 1fr 150px 30px;
    gap:15px;
    align-items:center;
  }

  button{
    background:var(--accent);
    color:white;
    border:none;
    padding:12px 24px;
    border-radius:6px;
    cursor:pointer;
    font-weight:600;
  }

  #notice{
    font-size:0.9rem;
    background:#f9f9f9;
    padding:20px;
    border-radius:12px;
    margin:20px 0;
    border:1px solid #E6E3DC;
  }

  .notice-title{
    font-weight:700;
    margin-bottom:8px;
    color:var(--accent);
  }
</style>

<script>
// DATA_PLACEHOLDER

function renderTemplate(tpl, ctx){
  tpl = tpl.replace(/{{#list\\s+([\\w.]+)\\s+(bullets|numbers)}}([\\s\\S]*?){{\\/list}}/g, (_, path, style, inner)=>{
    const arr = path.split('.').reduce((o,k)=>o?.[k], ctx);
    if (!Array.isArray(arr) || arr.length === 0) return "";
    return arr.map((v,i)=> (style === "numbers" ? \`\${i+1}. \` : "• ") + inner.replace(/{{\\s*item\\s*}}/g, v).trim()).join("\\n");
  });

  tpl = tpl.replace(/{{\\s*([\\w.]+)\\s*\\|\\s*(newline)\\s*}}/g, (_, path)=>{
    const arr = path.split('.').reduce((o,k)=>o?.[k], ctx);
    return Array.isArray(arr) ? arr.join("<br>") : "";
  });

  tpl = tpl.replace(/{{\\s*([\\w.]+)\\s*}}/g, (_, path)=>{
    const val = path.split('.').reduce((o,k)=>o?.[k], ctx);
    return val || "";
  });

  return tpl;
}

function normaliseComment(raw, mlo){
  let s = raw.trim();
  if(!s) return "";
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if(!/[.!?]$/.test(s)) s += ".";
  if(!mlo || mlo === "NONE") return s;
  return s.replace(/([.!?])$/, \` (\${mlo})$1\`);
}

function buildContextFromAnswers(answers, meta){
  const strengths = [];
  const improvements = [];
  const seenMlos = new Set();

  QUESTIONS.forEach(q => {
    const val = answers[q.id];

    q.rules.forEach(r => {
      if (r.when(val)){
        const txt = Array.isArray(r.texts)
          ? r.texts[Math.floor(Math.random() * r.texts.length)]
          : "";

        if (txt) {
          const sentence = normaliseComment(txt, q.mlo);

          if(r.bucket === "strengths") strengths.push(sentence);

          if(r.bucket === "improvements"){
            improvements.push(sentence);
            if(q.mlo !== "NONE") seenMlos.add(q.mlo);
          }

          if(r.bucket === "strengths" && q.mlo !== "NONE"){
            seenMlos.add(q.mlo);
          }
        }
      }
    });
  });

  (MLO_IDS || []).forEach((mloId) => {
    if(!seenMlos.has(mloId)){
      improvements.push(
        normaliseComment(
          "Consider providing clearer evidence for this learning outcome in future work",
          mloId
        )
      );
    }
  });

  return {
    marker: meta.marker,
    services: meta.services,
    strengths: [...new Set(strengths)],
    improvements: [...new Set(improvements)],
    mlos: MLO_LINES
  };
}

document.addEventListener("DOMContentLoaded", ()=>{

  const qContainer = document.getElementById("questions");

  // Render questions
  QUESTIONS.forEach(q => {
    const div = document.createElement("div");
    div.className = "control-row";

    div.innerHTML =
      \`<span>\${q.label}</span>
       <input type="range" id="\${q.id}" min="1" max="5" value="3">
       <strong id="\${q.id}_v">3</strong>\`;

    qContainer.appendChild(div);

    const slider = div.querySelector("input");
    slider.oninput = () =>
      document.getElementById(q.id+"_v").textContent = slider.value;
  });

  // ✅ Render support checkboxes (FIXED)
  const supportContainer = document.getElementById("supportList");

  SUPPORT_ITEMS.forEach((s, i) => {
    const label = document.createElement("label");
    label.style.display = "block";
    label.style.margin = "4px 0";

    label.innerHTML =
      \`<input type="checkbox" id="s\${i}"> \${s.label}\`;

    supportContainer.appendChild(label);
  });

  // Generate button
  document.getElementById("btnGen").onclick = () => {

    const answers = {};
    QUESTIONS.forEach(q =>
      answers[q.id] = Number(document.getElementById(q.id).value)
    );

    const services = SUPPORT_ITEMS
      .filter((_,i) => document.getElementById("s"+i)?.checked)
      .map(s => s.text);

    const ctx = buildContextFromAnswers(answers, {
      marker: document.getElementById("marker").value,
      services
    });

    const tpl = \`<h1>Feedback Report</h1>

<h3>MLOs assessed</h3>
<p>{{mlos | newline}}</p>

<h3>What you have done well</h3>
<p>{{strengths | newline}}</p>

<h3>What you could improve</h3>
<p>{{improvements | newline}}</p>

<h3>Support services</h3>
<p>{{#list services bullets}}{{item}}{{/list}}</p>

<p><strong>First marker:</strong> {{marker}}</p>\`;

    document.getElementById("output").innerHTML =
      renderTemplate(tpl, ctx);
  };

});
</script>
</head>

<body>
  <div class="card">

<div style="text-align:right; font-weight:700; color:#3F5AF0; font-size:2.5rem;">
rubriqo.
</div>

<h1>Feedback Generator</h1>

<div id="notice">
  <div class="notice-title">Important</div>
  <p>
    The Rubriqo feedback generator is designed to suggest feedback comments that are relevant to the skills and criteria of the assessment, mapped to your module learning outcomes (MLOs), and formatted to the required academic standard.
  </p>
  <p>
    The generator does not review student work or calculate grades against the assessment rubric.
  </p>
  <div>
    <strong>5-point scale:</strong> 5 = Excellent, 4 = Good, 3 = Adequate, 2 = Weak, 1 = Very limited.
  </div>
</div>
<div style="margin-bottom:20px;">
  Marker Initials: <input id="marker" style="padding:4px; width:60px;">
</div>

<div id="questions"></div>

<div id="support" style="margin:20px 0;">
  <strong>Recommended Support:</strong><br>
  <div id="supportList"></div>
</div>

<button id="btnGen">Generate Final Text</button>

<div id="output" style="margin-top:30px; white-space:pre-wrap;"></div>

  </div>
</body>
</html>`;
function buildDataInject(payload) {
  const mlos = Array.isArray(payload.mlos) ? payload.mlos : [];
  const mloIds = mlos.map((m, i) => (m?.id || `MLO${i + 1}`).trim() || `MLO${i + 1}`);
  const mloLines = mlos.map((m, i) => {
    const id = (m?.id || `MLO${i + 1}`).trim() || `MLO${i + 1}`;
    const text = (m?.text || "").trim();
    return `<strong>${escapeHtml(id)}:</strong> ${escapeHtml(text)}`;
  });

  const mid3 = payload.mid3 && typeof payload.mid3 === "object" ? payload.mid3 : {};
  const mid3Map = {};
  for (const id of mloIds) {
    const v = (mid3[id] || "").trim();
    mid3Map[id] = v || "To strengthen your work further, apply this learning outcome more consistently.";
  }

  const supports = Array.isArray(payload.supports) ? payload.supports : [];
  const supportItems = supports
    .filter(s => (s?.label || s?.text))
    .map(s => ({
      label: String(s.label || ""),
      text: String(s.text || "")
    }));

  const inQuestions = Array.isArray(payload.questions) ? payload.questions : [];
  const questions = [];

  for (const q of inQuestions) {
    const id = String(q?.id || "").trim();
    const label = String(q?.label || "").trim();
    const mlo = String(q?.mlo || "NONE");
    if (!id || !label) continue;

    const bank = (q?.comments && typeof q.comments === "object") ? q.comments : {};

    const rules = [];
    for (const v of [5, 4, 3, 2, 1]) {
      const bucket = v >= 4 ? "strengths" : (v === 3 ? "strengths" : "improvements");
      const texts = Array.isArray(bank[String(v)]) && bank[String(v)].length
        ? bank[String(v)].map(String)
        : [`Comment for level ${v}`];
      rules.push({ when: `v=>v===${v}`, bucket, texts });
    }

    if (mlo !== "NONE" && mid3Map[mlo]) {
      rules.push({
        when: "v=>v===3",
        bucket: "improvements",
        texts: [mid3Map[mlo]]
      });
    }

    questions.push({
      id,
      label,
      mlo,
      rules
    });
  }

  const qJs = questions.map(q => {
    const rulesJs = q.rules.map(r => {
      return `{ when: ${r.when}, bucket: ${JSON.stringify(r.bucket)}, texts: ${JSON.stringify(r.texts)} }`;
    }).join(",");

    return `{id: ${JSON.stringify(q.id)}, label: ${JSON.stringify(q.label)}, mlo: ${JSON.stringify(q.mlo)}, rules: [${rulesJs}]}`;
  }).join(",");

  return `
const MLO_IDS = ${JSON.stringify(mloIds)};
const MLO_LINES = ${JSON.stringify(mloLines)};
const SUPPORT_ITEMS = ${JSON.stringify(supportItems)};
const QUESTIONS = [${qJs}];
`.trim();
}

function generateHtml(payload) {
  const assessmentName = String(payload?.assessmentName || "").trim() || "Rubriqo Generator";
  const dataInject = buildDataInject(payload);

  let html = TEMPLATE_HTML.replace("// DATA_PLACEHOLDER", dataInject);

  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(assessmentName)}</title>`)
    .replace(/<h1>[\s\S]*?<\/h1>/i, `<h1>${escapeHtml(assessmentName)}</h1>`);

  return html;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

module.exports = { generateHtml };