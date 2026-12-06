# core/game e core/save

Decisioni di progettazione sulla Partita, i suoi comandi e il salvataggio; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

Nel codice la Partita è `Game`; i nomi dei comandi sono in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)).

## La Partita

Il solo punto d'ingresso al core per l'interfaccia e per i test.

- `advanceTurn()` gioca il turno ([turn.md](turn.md)) e restituisce il resoconto.
- Comandi:

  | Comando | Cosa fa |
  |---|---|
  | `place(item, tile, layer)` | edifici, condotti, robot (il Robot Esploratore su un punto di interesse) sul sito, nello strato indicato. Per gli oggetti della mappa orbitale (`placement.map: "orbit"`) è `place(item, tile)`, senza strato: la mappa la sceglie l'oggetto. Con `launch` consuma un lancio e il propellente ([orbit.md](orbit.md)) |
  | `demolish(tile, layer)` | usa una Ruspa |
  | `enqueue(study)` / `dequeue(study)` / `reorder(queue, order)` | coda di ricerca |
  | `setQuantity(recipe, n)` / `reorder(queue, order)` | coda di produzione |
  | `setPriority(target, value)` | `target` è un edificio, un cantiere o una coda |
  | `turnOn(target)` / `turnOff(target)` | un edificio (le Strutture Mediche così decidono le cure) o un interruttore di colonia (arrivi per tipo) |
  | `launchShip()` | assembla e lancia la navicella quando tutti i posti dello Scalo orbitale sono pieni |
  | `continueAfterVictory()` | |

  Ogni comando restituisce `ok` oppure `{ reason, data }` e aggiorna da solo la previsione.
- L'interfaccia legge stato, previsione, censimento e le domande sulla mappa (`canPlace`, zone di atterraggio…); lo cambia solo con i comandi. Nei test lo stato che riceve è congelato.
- Dopo ogni turno la Partita scrive il salvataggio automatico attraverso l'adapter di storage; a partita persa lo cancella. I salvataggi manuali (5 slot con nome) sono comandi espliciti.

## Semi

- **Seme del sito**: tutto ciò che si fissa alla creazione (terreno, risorse, Nidi).
- **Seme della partita**: il generatore durante il gioco.
- "Ricomincia la partita" tiene missione, carico e seme del sito, con un nuovo seme della partita.

## Salvataggio

- Contiene l'intero stato più il numero di versione del formato.
- Migrazioni in un elenco ordinato, ciascuna `dati vecchi → dati nuovi` con il suo test; al caricamento si applicano quelle mancanti.
- Se lo stato cita edifici, studi o materiali che i dati non hanno più, il caricamento fallisce con un motivo chiaro.
- Storage come adapter: `read`, `write`, `remove`, `list` per chiave. `localStorage` nel gioco, in memoria nei test. Lo stesso adapter tiene l'avanzamento della campagna.
- Il salvataggio su file (scaricare e caricare il JSON) è compito dell'interfaccia, con la stessa trasformazione in testo.
