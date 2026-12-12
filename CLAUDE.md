# qwen4Conversations

## Arbeitsregeln
- Ziel, Meilensteine und Abnahmekriterien stehen in PLAN.md. Erledigte Schritte dort abhaken.
- Tests entstehen vor der Umsetzung aus den Abnahmekriterien. Ich lese sie, bevor umgesetzt wird.
- Beim Umsetzen keine Tests ändern oder löschen. Scheint ein Test falsch, anhalten und melden.
- Ein Schritt ist erst fertig, wenn `make check` grün ist.
- Test- und Lint-Befehle stehen im Makefile (`make test`, `make lint`). Neue Werkzeuge dort eintragen.
