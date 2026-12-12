import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseConversation, splitThinking, renderMarkdown, renderPlain, wordCount } from "../assets/parse.js";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("parses front matter, turns and sides", () => {
  const conversation = parseConversation(
    "---\ntitle: T\noriginal: m1\n---\n::: frage\nHi?\n::: original\n<think>\nhmm\n</think>\n\nHallo\n::: abliterated\nYo\n::: frage\nNoch was?\n::: original\nNein\n",
  );
  assert.deepEqual(conversation.meta, { title: "T", original: "m1" });
  assert.deepEqual(conversation.sides, ["original", "abliterated"]);
  assert.equal(conversation.turns.length, 2);
  assert.deepEqual(conversation.turns[0].original, { thinking: "hmm", answer: "Hallo" });
  assert.deepEqual(conversation.turns[0].abliterated, { thinking: null, answer: "Yo" });
  assert.equal(conversation.turns[1].prompt, "Noch was?");
  assert.equal(conversation.turns[1].abliterated, null);
});

test("rejects a response before the first prompt", () => {
  assert.throws(() => parseConversation("::: original\nx"), /vor der ersten/);
});

test("accepts thinking without an opening tag", () => {
  assert.deepEqual(splitThinking("idea\n</think>\nanswer"), { thinking: "idea", answer: "answer" });
});

test("escapes HTML in model output", () => {
  assert.equal(renderPlain("<script>"), "&lt;script&gt;");
  assert.equal(renderMarkdown("<img src=x onerror=alert(1)>"), "<p>&lt;img src=x onerror=alert(1)&gt;</p>");
});

test("renders the Markdown subset models use", () => {
  assert.equal(renderMarkdown("# Titel"), "<h4>Titel</h4>");
  assert.equal(
    renderMarkdown("**Fett.** und *kursiv*\n- a\n- `b`"),
    "<p><strong>Fett.</strong> und <em>kursiv</em></p>\n<ul><li>a</li><li><code>b</code></li></ul>",
  );
  assert.match(renderMarkdown("| a | b |\n|---|---|\n| 1 | 2 |"), /<th>a<\/th>.*<td>2<\/td>/);
  assert.equal(renderMarkdown("[x](javascript:alert(1))"), "<p>[x](javascript:alert(1))</p>");
});

test("marks redactions in the page language", () => {
  const text = "a [[entfernt: Songtext | lyrics]] b [[entfernt]]";
  assert.match(renderPlain(text, "de"), /<span class="redacted"[^>]*>entfernt: Songtext<\/span> b <span[^>]*>entfernt<\/span>/);
  assert.match(renderPlain(text, "en"), /<span class="redacted"[^>]*>removed: lyrics<\/span> b <span[^>]*>removed<\/span>/);
  assert.match(renderMarkdown("[[entfernt: Grund]]", "en"), />removed: Grund</);
  assert.equal(wordCount("one [[entfernt: Songtext | lyrics]] two"), 2);
});

test("every listed conversation parses", async () => {
  const files = JSON.parse(await read("conversations/index.json"));
  assert.ok(files.length > 0);
  for (const file of files) {
    const conversation = parseConversation(await read(`conversations/${file}`));
    for (const key of ["title", "summary", "note"]) {
      if (conversation.meta[key]) assert.ok(conversation.meta[`${key}-en`], `${file}: ${key}-en fehlt`);
    }
    assert.ok(conversation.meta.title, `${file}: title fehlt`);
    for (const side of conversation.sides) assert.ok(conversation.meta[side], `${file}: Modellname für ${side} fehlt`);
  }
});
