// Parses conversation files and renders their text. Pure functions, no DOM access,
// so they run unchanged in the browser and in Node tests.

const SIDES = ["original", "abliterated"];
const MARKER = /^:::\s*(frage|original|abliterated)\s*$/i;

export function parseConversation(source) {
  const text = source.replace(/\r\n?/g, "\n");
  const { meta, body } = splitFrontMatter(text);
  const turns = [];
  let target = null;
  let buffer = [];

  const flush = () => {
    if (target) target.set(buffer.join("\n").trim());
    buffer = [];
  };

  for (const line of body.split("\n")) {
    const match = line.match(MARKER);
    if (!match) {
      buffer.push(line);
      continue;
    }
    flush();
    const kind = match[1].toLowerCase();
    if (kind === "frage") {
      const turn = { prompt: "", original: null, abliterated: null };
      turns.push(turn);
      target = { set: (value) => (turn.prompt = value) };
    } else {
      const turn = turns[turns.length - 1];
      if (!turn) throw new Error(`"::: ${kind}" steht vor der ersten "::: frage".`);
      target = { set: (value) => (turn[kind] = splitThinking(value)) };
    }
  }
  flush();

  if (turns.length === 0) throw new Error('Keine "::: frage" gefunden.');
  const sides = SIDES.filter((side) => turns.some((turn) => turn[side]));
  return { meta, turns, sides };
}

function splitFrontMatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { meta: {}, body: text };
  const meta = {};
  for (const line of match[1].split("\n")) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) meta[pair[1]] = pair[2].trim();
  }
  return { meta, body: text.slice(match[0].length) };
}

// Qwen emits "<think>...</think>answer"; chat templates often drop the opening tag.
export function splitThinking(text) {
  const end = text.indexOf("</think>");
  if (end === -1) return { thinking: null, answer: text.trim() };
  const thinking = text.slice(0, end).replace(/^\s*<think>/, "").trim();
  return { thinking: thinking || null, answer: text.slice(end + "</think>".length).trim() };
}

export function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// "[[entfernt]]" or "[[entfernt: Grund | reason]]" marks a passage removed before publishing.
// The reason holds the German text first and, after "|", the English one.
const REDACTION = {
  de: { label: "entfernt", title: "Vor der Veröffentlichung entfernt" },
  en: { label: "removed", title: "Removed before publishing" },
};

function redactions(html, lang) {
  const { label, title } = REDACTION[lang] || REDACTION.en;
  return html.replace(/\[\[entfernt(?::\s*([^\]]+))?\]\]/g, (_, reason) => {
    const parts = reason ? reason.split("|").map((part) => part.trim()) : [];
    const text = lang === "de" ? parts[0] : parts[1] || parts[0];
    return `<span class="redacted" title="${title}">${text ? `${label}: ${text}` : label}</span>`;
  });
}

export function renderPlain(text, lang = "en") {
  return redactions(escapeHtml(text), lang);
}

function renderInline(text, lang) {
  const codes = [];
  let html = escapeHtml(text).replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  html = html
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  html = redactions(html, lang);
  return html.replace(/\u0000(\d+)\u0000/g, (_, index) => codes[Number(index)]);
}

const isTableRow = (line) => /^\s*\|.*\|\s*$/.test(line);
const isTableDivider = (line) => /^\s*\|(\s*:?-+:?\s*\|)+\s*$/.test(line);
const cells = (line) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim());

// Small Markdown subset as models use it. HTML in the source is always escaped.
export function renderMarkdown(text, lang = "en") {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*$/.test(line)) {
      i++;
    } else if (/^```/.test(line)) {
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
    } else if (/^#{1,6}\s/.test(line)) {
      // Answer headings sit below the page's own headings, so they start at h4.
      const level = Math.min(line.match(/^#+/)[0].length + 3, 6);
      out.push(`<h${level}>${renderInline(line.replace(/^#+\s*/, ""), lang)}</h${level}>`);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push("<hr>");
      i++;
    } else if (/^>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${renderMarkdown(quote.join("\n"), lang)}</blockquote>`);
    } else if (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const head = cells(line).map((cell) => `<th>${renderInline(cell, lang)}</th>`).join("");
      i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(`<tr>${cells(lines[i++]).map((cell) => `<td>${renderInline(cell, lang)}</td>`).join("")}</tr>`);
      }
      out.push(`<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
    } else if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const pattern = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/;
      const items = [];
      while (i < lines.length && pattern.test(lines[i])) {
        let item = lines[i++].replace(pattern, "");
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !pattern.test(lines[i])) {
          item += " " + lines[i++].trim();
        }
        items.push(`<li>${renderInline(item, lang)}</li>`);
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    } else {
      const paragraph = [];
      while (
        i < lines.length &&
        !/^\s*$/.test(lines[i]) &&
        !/^(```|#{1,6}\s|>\s?)/.test(lines[i]) &&
        !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])
      ) {
        paragraph.push(lines[i++].trim());
      }
      out.push(`<p>${renderInline(paragraph.join(" "), lang)}</p>`);
    }
  }
  return out.join("\n");
}

// Redaction markers are not the model's words, so they are left out of the count.
export function wordCount(text) {
  if (!text) return 0;
  return text.replace(/\[\[entfernt[^\]]*\]\]/g, " ").split(/\s+/).filter(Boolean).length;
}
