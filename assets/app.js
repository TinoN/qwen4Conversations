import { parseConversation, renderMarkdown, renderPlain, escapeHtml, wordCount } from "./parse.js";

const LABELS = { original: "Original", abliterated: "Abliterated" };

// The page language comes from <html lang>: index.html is English, de.html German.
const STRINGS = {
  en: {
    locale: "en-GB",
    title: "Conversations with Qwen4",
    tagline: "Question, thinking and answer compared",
    switchLabel: "Deutsch",
    switchPage: "de.html",
    switchLang: "de",
    intro: `Excerpts from conversations with the locally run language model Qwen4.
      Every answer comes with its <strong>thinking</strong>, the text the model writes before it answers.
      Some questions also went to an <em>abliterated</em> version, a copy of the model with its refusal behaviour removed.`,
    footer: `All text below the questions is unedited output of the named models; only the terminal's line wrapping was removed.
      Passages that were cut are marked as <span class="redacted">removed</span>.
      The models can be wrong, and their statements have not been checked.`,
    back: "← All conversations",
    question: "Question",
    questions: (n) => `${n} ${n === 1 ? "question" : "questions"}`,
    thinking: "Thinking",
    words: (n) => `${n} words`,
    noThinking: "No thinking text.",
    answer: "Answer",
    loading: "Loading conversations …",
    loadError: (file) => `Could not load ${file}.`,
  },
  de: {
    locale: "de-DE",
    title: "Gespräche mit Qwen4",
    tagline: "Frage, Denktext und Antwort im Vergleich",
    switchLabel: "English",
    switchPage: "./",
    switchLang: "en",
    intro: `Auszüge aus Gesprächen mit dem lokal betriebenen Sprachmodell Qwen4.
      Zu jeder Antwort steht der <strong>Denktext</strong>, also das, was das Modell vor der Antwort „überlegt“.
      Einige Fragen gingen zusätzlich an eine <em>abliterated</em> Version, bei der die Ablehnungsmechanismen entfernt wurden.`,
    footer: `Alle Texte unterhalb der Fragen sind unbearbeitete Ausgaben der genannten Modelle, nur der Zeilenumbruch des Terminals wurde entfernt.
      Falls Stellen gekürzt wurden, sind sie als <span class="redacted">entfernt</span> markiert.
      Die Modelle können sich irren, ihre Aussagen sind nicht geprüft.`,
    back: "← Alle Gespräche",
    question: "Frage",
    questions: (n) => `${n} ${n === 1 ? "Frage" : "Fragen"}`,
    thinking: "Denktext",
    words: (n) => `${n} Wörter`,
    noThinking: "Kein Denktext vorhanden.",
    answer: "Antwort",
    loading: "Lade Gespräche …",
    loadError: (file) => `${file} konnte nicht geladen werden.`,
  },
};

const lang = document.documentElement.lang === "de" ? "de" : "en";
const t = STRINGS[lang];
const main = document.querySelector("main");
const languageSwitch = document.querySelector(".lang-switch");

// German texts use plain keys ("title"), English ones the "-en" suffix ("title-en").
function meta(conversation, key) {
  const value = lang === "en" ? conversation.meta[`${key}-en`] ?? conversation.meta[key] : conversation.meta[key];
  return value || "";
}

async function loadConversations() {
  const response = await fetch("conversations/index.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(t.loadError("conversations/index.json"));
  const files = await response.json();
  return Promise.all(
    files.map(async (file) => {
      const res = await fetch(`conversations/${file}`, { cache: "no-cache" });
      if (!res.ok) throw new Error(t.loadError(`conversations/${file}`));
      return { slug: file.replace(/\.md$/, ""), ...parseConversation(await res.text()) };
    }),
  );
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return escapeHtml(value || "");
  return date.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
}

function sideBadges(conversation) {
  return conversation.sides
    .map((side) => `<span class="badge badge-${side}">${LABELS[side]}</span>`)
    .join("");
}

function renderList(conversations) {
  document.title = t.title;
  const items = conversations
    .map((c) => {
      const summary = meta(c, "summary");
      return `
      <li>
        <a class="card" href="#${encodeURIComponent(c.slug)}">
          <span class="card-title">${escapeHtml(meta(c, "title") || c.slug)}</span>
          ${summary ? `<span class="card-summary">${escapeHtml(summary)}</span>` : ""}
          <span class="card-meta">
            <span>${formatDate(c.meta.date)}</span>
            <span>${t.questions(c.turns.length)}</span>
            <span class="badges">${sideBadges(c)}</span>
          </span>
        </a>
      </li>`;
    })
    .join("");
  main.innerHTML = `
    <section class="intro"><p>${t.intro}</p></section>
    <ul class="cards">${items}</ul>`;
}

function renderMessage(turn, response, number) {
  const thinking = response.thinking
    ? `<details class="thinking" open>
        <summary>${t.thinking} <span class="count">${t.words(wordCount(response.thinking))}</span></summary>
        <div class="thinking-text">${renderPlain(response.thinking, lang)}</div>
      </details>`
    : `<p class="no-thinking">${t.noThinking}</p>`;
  return `
    <section class="exchange">
      <div class="prompt">
        <div class="prompt-label">${t.question}${number ? ` ${number}` : ""}</div>
        <div class="prompt-text">${renderPlain(turn.prompt, lang)}</div>
      </div>
      ${thinking}
      <div class="answer">
        <div class="answer-label">${t.answer}</div>
        <div class="answer-text">${renderMarkdown(response.answer, lang)}</div>
      </div>
    </section>`;
}

// One continuous thread per model: each question followed by its thinking and answer.
function renderThread(conversation, side) {
  const model = conversation.meta[side];
  const numbered = conversation.turns.length > 1;
  return `
    <div class="thread thread-${side}">
      <header class="thread-head">
        <span class="badge badge-${side}">${LABELS[side]}</span>
        ${model ? `<code class="model">${escapeHtml(model)}</code>` : ""}
      </header>
      ${conversation.turns
        .map((turn, index) => (turn[side] ? renderMessage(turn, turn[side], numbered && index + 1) : ""))
        .join("")}
    </div>`;
}

function renderConversation(conversation) {
  const title = meta(conversation, "title") || conversation.slug;
  const note = meta(conversation, "note");
  document.title = `${title} · ${t.title}`;
  main.innerHTML = `
    <nav class="back"><a href="#">${t.back}</a></nav>
    <article>
      <header class="article-head">
        <h2>${escapeHtml(title)}</h2>
        <div class="card-meta"><span>${formatDate(conversation.meta.date)}</span><span class="badges">${sideBadges(conversation)}</span></div>
        ${note ? `<p class="note">${escapeHtml(note)}</p>` : ""}
      </header>
      <div class="threads cols-${conversation.sides.length}">
        ${conversation.sides.map((side) => renderThread(conversation, side)).join("")}
      </div>
    </article>`;
  window.scrollTo(0, 0);
}

function renderChrome() {
  document.querySelector(".site-head h1 a").textContent = t.title;
  document.querySelector(".site-head .tagline").textContent = t.tagline;
  document.querySelector(".site-foot p").innerHTML = t.footer;
  languageSwitch.textContent = t.switchLabel;
  languageSwitch.hreflang = t.switchLang;
  main.innerHTML = `<p class="loading">${t.loading}</p>`;
}

async function start() {
  renderChrome();
  let conversations;
  try {
    conversations = await loadConversations();
  } catch (error) {
    main.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
    return;
  }
  const route = () => {
    // The language switch keeps the reader on the same conversation.
    languageSwitch.href = t.switchPage + location.hash;
    const slug = decodeURIComponent(location.hash.slice(1));
    const conversation = conversations.find((c) => c.slug === slug);
    if (conversation) renderConversation(conversation);
    else renderList(conversations);
  };
  window.addEventListener("hashchange", route);
  route();
}

start();
