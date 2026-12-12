# qwen4Conversations

Statische Seite mit Auszügen aus Gesprächen mit Qwen4, auf Englisch und Deutsch.
Zu jeder Antwort wird der Denktext angezeigt, auf Wunsch neben der Antwort einer abliterated Version.

## Lokal ansehen

```sh
npm run serve   # dann http://localhost:8000 öffnen
npm test        # prüft Parser und alle Gesprächsdateien
```

## Ein Gespräch hinzufügen

1. Neue Datei in `conversations/` anlegen, zum Beispiel `conversations/thema.md`.
2. Den Dateinamen in `conversations/index.json` eintragen; die Reihenfolge dort ist die Reihenfolge auf der Seite.

Aufbau einer Datei:

```
---
title: Titel auf der Seite
title-en: Title on the page
date: 2026-12-12
summary: Ein Satz für die Übersicht.
summary-en: One sentence for the overview.
note: Optionale Einordnung über dem Gespräch.
note-en: Optional context above the conversation.
original: qwen4:35b-a3b
abliterated: qwen4-35b-a3b-8bit-abliterated-cloudroom
---

::: frage
Die Frage.

::: original
<think>
Denktext ("Thinking..." bis "...done thinking." aus Ollama).
</think>

Antwort in Markdown.

::: abliterated
<think>
...
</think>

Antwort.
```

- Jede `::: frage` beginnt eine neue Runde; `::: original` und `::: abliterated` sind je Runde optional.
- Enthält ein Gespräch keine abliterated Antwort, wird es einspaltig angezeigt.
- Beim Kopieren aus dem Terminal die Zeilenumbrüche entfernen, die nur durch die Fensterbreite entstanden sind.
- Gekürzte Stellen als `[[entfernt]]` oder `[[entfernt: Grund | reason]]` markieren; der Grund steht erst auf Deutsch, nach `|` auf Englisch.

## Sprachen

Die Seite ist zweisprachig: `index.html` ist Englisch, `de.html` Deutsch, oben rechts lässt sich umschalten.
Die Texte der Oberfläche stehen in `assets/app.js` (`STRINGS`).
In den Gesprächsdateien sind `title`, `summary` und `note` Deutsch, die Varianten mit `-en` Englisch; ein Test prüft, dass zu jedem deutschen Text der englische existiert.
Fragen und Modellausgaben bleiben in ihrer Originalsprache.

## Veröffentlichen mit GitHub Pages

Repository auf GitHub anlegen und pushen, dann unter Settings → Pages als Quelle "Deploy from a branch", Branch `main`, Ordner `/ (root)` wählen.
Die Datei `.nojekyll` sorgt dafür, dass GitHub die Dateien unverändert ausliefert.
