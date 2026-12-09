# editor

Decisioni di progettazione sugli editor; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Due pagine

- **`editor/editor.html`**: l'editor di missioni e campagne, per chi crea contenuti. Si apre dal menù del gioco.
- **`editor/sites.html`**: lo strumento dei siti, per lo sviluppo. Non si apre né dal gioco né dall'editor delle missioni, perché i siti nuovi li aggiunge solo chi sviluppa il gioco.

Le due pagine condividono `editor/core` e `editor/ui`, in particolare la vista della griglia del sito dall'alto.

## File

- "Apri cartella" sceglie la cartella `data/` del progetto; l'editor legge e salva lì (Chrome, Edge).
- Negli altri browser l'editor è in sola lettura, con Esporta e Importa per i singoli file.
- Gli indici (`missions/index.json` e simili) li aggiorna l'editor.

## Editor delle missioni

| Scheda | Contenuto |
|---|---|
| Generale | titolo, presentazione, pianeta, sito, limite di turni |
| Tappe | tappe con titolo, testo e obiettivi; obiettivi "sempre" |
| Studi | l'albero degli studi (vedi [ui.md](../ui/ui.md)): stato iniziale di ogni studio (completato, disponibile, rimosso), edifici e ricette rimossi |
| Eventi | eventi standard accesi o spenti, parametri cambiati, eventi propri |
| Ambiente | modificatori ambientali della missione rispetto al pianeta |
| Mappa | sulla griglia del sito, in sola lettura sul terreno: risorse speciali, punti di interesse (posizione, aspetto, nome, testo, contenuto); posti delle orbite |
| Carico | la vista condivisa del Carico, in modalità editor |

- **Obiettivi:** misure e parametri vengono dalle misure del core (`core/mission/measures/`), con i loro valori predefiniti. L'editor non ha un elenco scritto a mano.
- **Controllo:** l'editor usa lo stesso controllo del core mentre si scrive e mostra l'elenco degli errori, ognuno cliccabile per arrivare al campo. Una missione con errori non si salva né si prova.
- **Prova missione:** apre il gioco in un'altra scheda con la missione in modifica, passata attraverso l'archivio del browser. La partita di prova non si salva e non tocca l'avanzamento delle campagne.

## Editor delle campagne

Titolo, presentazione, immagine e l'elenco ordinato delle missioni, che si riordina trascinando. Le missioni si sbloccano una dopo l'altra.

## Strumento dei siti

Un sito è un seme più i parametri del generatore (vedi [sites.md](../data/sites.md)). Lo strumento non ha pennelli:

- mostra la mappa del sito dall'alto, strato per strato, con risorse e zona d'atterraggio;
- permette di cambiare seme e parametri e vedere subito il risultato, con le statistiche (terreno per tipo, risorse per tipo, regole dei siti giocabili rispettate);
- salva i parametri nel file del sito.

Se un giorno servisse un ritocco a mano, si aggiungerà al file un campo `overrides` con le poche caselle cambiate.

## Codice

- **`editor/core`:** la logica propria dell'editor, pura e testata: la bozza con le sue modifiche, annulla e ripeti, gli indici.
- **`editor/ui`:** le viste, con le stesse regole del gioco (`mount` e `update`).
- Le regole del gioco restano in `core/`.
- **Annulla e ripeti:** Ctrl+Z e Ctrl+Y, per missioni e campagne. Ogni modifica salva una copia della bozza.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Modulo | Funzione | Restituisce |
|---|---|---|
| `editor/core` | `createDraft(file)` | una bozza |
| `editor/core` | `applyChange(draft, change)` | la nuova bozza, con la copia per annulla |
| `editor/core` | `undo(draft)` / `redo(draft)` | la bozza |
| `core/map/site-stats.js` | `siteStats(site, playableSite)` | `{ seed, terrain, resources, playable }` |
| `editor/ui` | `toScreen(x, y, size)` | la cella della griglia del sito, sdraiata come la minimappa |
| `editor/ui` | `mount` / `update` / `unmount` | come le viste del gioco |

Il controllo di missioni e dati è quello del core (`validateMission`, `validateData`).
