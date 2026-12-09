# Il core non dipende dalla pagina

Il codice in `core/` non importa mai da `ui/` o da `editor/` e non usa `window`, `document`, `localStorage` né altre API del browser. `ui/` ed `editor/` importano da `core/`. Ciò che il core deve ottenere dall'esterno (dove salvare, i numeri casuali, l'ora) gli viene passato come adapter. Lo abbiamo deciso perché in OutpostTLH le regole di gioco erano finite dentro `Main.js` e le viste, ripetute con piccole differenze e testabili solo aprendo pagine HTML; con il core indipendente le regole si scrivono una volta e si verificano con `node --test`.

## Considered Options

- **Core e interfaccia mescolati, come in OutpostTLH**: più veloce all'inizio, ma ogni regola nuova finiva in più posti e i test richiedevano il browser.

## Consequences

- L'editor usa le regole del core (valori predefiniti degli obiettivi, fattibilità di una missione) invece di copiarle; `editor/core` contiene solo ciò che riguarda l'editor. Come l'interfaccia entra nel core solo dalla Partita, l'editor entra solo da `core/editor.js` (e dal caricamento dei dati); lo strumento dei siti, per chi sviluppa, usa il generatore direttamente. Un test lo controlla.
- Il salvataggio usa uno storage passato dall'esterno: `localStorage` nel gioco, una versione in memoria nei test.
- I testi per il giocatore non si costruiscono nel core: il core restituisce dati strutturati e l'interfaccia li traduce con i testi in `data/texts/`.
