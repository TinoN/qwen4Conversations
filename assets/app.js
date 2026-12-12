import { parseConversation, renderMarkdown, renderPlain, escapeHtml, wordCount } from "./parse.js";

const LABELS = { original: "Original", abliterated: "Abliterated" };
const main = document.querySelector("main");

async function loadConversations() {
  const response = await fetch("conversations/index.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("conversations/index.json konnte nicht geladen werden.");
  const files = await response.json();
  return Promise.all(
    files.map(async (file) => {
      const res = await fetch(`conversations/${file}`, { cache: "no-cache" });
      if (!res.ok) throw new Error(`conversations/${file} konnte nicht geladen werden.`);
      return { slug: file.replace(/\.md$/, ""), ...parseConversation(await res.text()) };
    }),
  );
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return escapeHtml(value || "");
  return date.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
}

function sideBadges(conversation) {
  return conversation.sides
    .map((side) => `<span class="badge badge-${side}">${LABELS[side]}</span>`)
    .join("");
}

function renderList(conversations) {
  document.title = "Gespräche mit Qwen4";
  const items = conversations
    .map(
      (c) => `
      <li>
        <a class="card" href="#${encodeURIComponent(c.slug)}">
          <span class="card-title">${escapeHtml(c.meta.title || c.slug)}</span>
          ${c.meta.summary ? `<span class="card-summary">${escapeHtml(c.meta.summary)}</span>` : ""}
          <span class="card-meta">
            <span>${formatDate(c.meta.date)}</span>
            <span>${c.turns.length} ${c.turns.length === 1 ? "Frage" : "Fragen"}</span>
            <span class="badges">${sideBadges(c)}</span>
          </span>
        </a>
      </li>`,
    )
    .join("");
  main.innerHTML = `
    <section class="intro">
      <p>Auszüge aus Gesprächen mit dem lokal betriebenen Sprachmodell Qwen4.
      Zu jeder Antwort steht der <strong>Denktext</strong>, also das, was das Modell vor der Antwort „überlegt“.
      Einige Fragen gingen zusätzlich an eine <em>abliterated</em> Version, bei der die Ablehnungsmechanismen entfernt wurden.</p>
    </section>
    <ul class="cards">${items}</ul>`;
}

function renderResponse(conversation, side, response) {
  const model = conversation.meta[side];
  const header = `
    <header class="response-head">
      <span class="badge badge-${side}">${LABELS[side]}</span>
      ${model ? `<code class="model">${escapeHtml(model)}</code>` : ""}
    </header>`;
  const thinking = response.thinking
    ? `<details class="thinking" open>
        <summary>Denktext <span class="count">${wordCount(response.thinking)} Wörter</span></summary>
        <div class="thinking-text">${renderPlain(response.thinking)}</div>
      </details>`
    : `<p class="no-thinking">Kein Denktext vorhanden.</p>`;
  return `<div class="response response-${side}">${header}${thinking}
    <div class="answer">
      <div class="answer-label">Antwort</div>
      <div class="answer-text">${renderMarkdown(response.answer)}</div>
    </div></div>`;
}

// A turn answered by only one version gets the full width instead of an empty column.
function renderResponses(conversation, turn) {
  const answered = conversation.sides.filter((side) => turn[side]);
  const skipped = conversation.sides.filter((side) => !turn[side]);
  const notes = skipped
    .map((side) => `<p class="skipped">Diese Frage wurde der ${LABELS[side].toLowerCase()} Version nicht gestellt.</p>`)
    .join("");
  return `${notes}<div class="responses cols-${answered.length}">
      ${answered.map((side) => renderResponse(conversation, side, turn[side])).join("")}
    </div>`;
}

function renderConversation(conversation) {
  const title = conversation.meta.title || conversation.slug;
  document.title = `${title} · Gespräche mit Qwen4`;
  const turns = conversation.turns
    .map(
      (turn, index) => `
      <section class="turn">
        <div class="prompt">
          <div class="prompt-label">Frage${conversation.turns.length > 1 ? ` ${index + 1}` : ""}</div>
          <div class="prompt-text">${renderPlain(turn.prompt)}</div>
        </div>
        ${renderResponses(conversation, turn)}
      </section>`,
    )
    .join("");
  main.innerHTML = `
    <nav class="back"><a href="#">← Alle Gespräche</a></nav>
    <article>
      <header class="article-head">
        <h2>${escapeHtml(title)}</h2>
        <div class="card-meta"><span>${formatDate(conversation.meta.date)}</span><span class="badges">${sideBadges(conversation)}</span></div>
        ${conversation.meta.note ? `<p class="note">${escapeHtml(conversation.meta.note)}</p>` : ""}
      </header>
      ${turns}
    </article>`;
  window.scrollTo(0, 0);
}

async function start() {
  let conversations;
  try {
    conversations = await loadConversations();
  } catch (error) {
    main.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
    return;
  }
  const route = () => {
    const slug = decodeURIComponent(location.hash.slice(1));
    const conversation = conversations.find((c) => c.slug === slug);
    if (conversation) renderConversation(conversation);
    else renderList(conversations);
  };
  window.addEventListener("hashchange", route);
  route();
}

start();
