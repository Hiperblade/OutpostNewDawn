# core/game e core/save

Decisioni di progettazione sulla Partita, i suoi comandi e il salvataggio; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## La Partita

Il solo punto d'ingresso al core per l'interfaccia e per i test.

- `avanzaTurno()` gioca il turno ([turn.md](turn.md)) e restituisce il resoconto.
- Comandi:

  | Comando | Cosa fa |
  |---|---|
  | `piazza(cosa, casella, mappa)` | edifici, condotti, robot (il Robot Esploratore su un punto di interesse); con `launch` consuma un lancio e il propellente, sul sito o sulla mappa orbitale ([orbit.md](orbit.md)) |
  | `demolisci(casella, strato)` | usa una Ruspa |
  | `accoda` / `togli` / `riordina` | coda di ricerca |
| `impostaQuantità(ricetta, n)` / `riordina` | coda di produzione |
  | `impostaPrecedenza(edificio \| cantiere \| coda, valore)` | |
  | `accendi` / `spegni` | un edificio (le Strutture Mediche così decidono le cure) o un interruttore di colonia (arrivi per tipo) |
  | `lanciaNavicella()` | assembla e lancia la navicella quando tutti i posti dello Scalo orbitale sono pieni |
  | `continuaDopoVittoria()` | |

  Ogni comando restituisce `ok` oppure `{ motivo, dati }` e aggiorna da solo la previsione.
- L'interfaccia legge stato, previsione, censimento e le domande sulla mappa (`puòPiazzare`, zone di atterraggio…); lo cambia solo con i comandi. Nei test lo stato che riceve è congelato.
- Dopo ogni turno la Partita scrive il salvataggio automatico attraverso l'adapter di storage; a partita persa lo cancella. I salvataggi manuali (5 slot con nome) sono comandi espliciti.

## Semi

- **Seme del sito**: tutto ciò che si fissa alla creazione (terreno, risorse, Nidi).
- **Seme della partita**: il generatore durante il gioco.
- "Ricomincia la partita" tiene missione, carico e seme del sito, con un nuovo seme della partita.

## Salvataggio

- Contiene l'intero stato più il numero di versione del formato.
- Migrazioni in un elenco ordinato, ciascuna `dati vecchi → dati nuovi` con il suo test; al caricamento si applicano quelle mancanti.
- Se lo stato cita edifici, studi o materiali che i dati non hanno più, il caricamento fallisce con un motivo chiaro.
- Storage come adapter: leggi, scrivi, cancella, elenca per chiave. `localStorage` nel gioco, in memoria nei test. Lo stesso adapter tiene l'avanzamento della campagna.
- Il salvataggio su file (scaricare e caricare il JSON) è compito dell'interfaccia, con la stessa trasformazione in testo.
