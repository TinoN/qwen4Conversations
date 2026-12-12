# qwen4Conversations

Statische Seite mit Auszügen aus Gesprächen mit Qwen4.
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
date: 2026-12-12
summary: Ein Satz für die Übersicht.
note: Optionale Einordnung über dem Gespräch.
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
- Gekürzte Stellen als `[[entfernt]]` oder `[[entfernt: Grund]]` markieren.

## Veröffentlichen mit GitHub Pages

Repository auf GitHub anlegen und pushen, dann unter Settings → Pages als Quelle "Deploy from a branch", Branch `main`, Ordner `/ (root)` wählen.
Die Datei `.nojekyll` sorgt dafür, dass GitHub die Dateien unverändert ausliefert.
