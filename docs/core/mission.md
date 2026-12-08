# core/mission

Decisioni di progettazione su missioni, campagne, tappe e obiettivi; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Una sola strada per creare una partita

- Ogni partita nasce da una missione. La partita libera è una missione costruita dalle scelte del giocatore (pianeta e sito, obiettivi, eventi standard tutti accesi o tutti spenti, carico), con `freeGameMission(choices)`, senza presentazione né limite di turni.
- Il carico scelto fa parte della partita: "Ricomincia la partita" riparte con lo stesso carico, come con la stessa missione.

## File della missione

- JSON in `data/missions/`, scritto dall'editor e controllato dal core al caricamento (le stesse regole valgono nell'editor).
- I testi propri della missione (presentazione, titoli e testi delle tappe, nomi e testi dei punti di interesse) stanno nel file della missione; `data/texts` resta per il vocabolario fisso del gioco.
- Gli edifici a inclusione non esistono più: li sblocca uno studio rimosso di base (`"startState": "removed"`), che la missione rende disponibile o completato.
- Studi: la missione può dare a ogni studio lo stato iniziale completato, disponibile o rimosso, e rimuovere singoli edifici e ricette (vedi [research.md](research.md)).

## Regole della missione

Un modulo risponde alle domande sulla missione (è escluso?, turni rimasti, tappa in corso), così nessun altro modulo legge il file della missione campo per campo.

- **Limite di turni N**: la partita può durare N turni; se alla fine del turno N non è vinta, è persa. Nel file resta la scorciatoia `turnLimit`, che il core traduce in una condizione di sconfitta sempre attiva (`turn`, almeno N+1). Turni rimasti = N − turni giocati.

## Obiettivi

Un obiettivo è **misura + confronto + durata + esito**:

```json
{ "measure": "buildings", "params": { "building": "agridome", "state": "active" },
  "compare": "atLeast", "value": 3, "forTurns": 5, "outcome": "none", "showSteps": false }
```

| Misura | Parametri |
|---|---|
| `buildings` | `building` (facoltativo), `state`: `built` / `active` / `stopped` |
| `study` | `study` |
| `material` | `material` |
| `population` | `who`: `all` / `colonists` / `born` / `clones` |
| `happyColonists` | `happiness` |
| `pointsOfInterest` | |
| `turn` | |
| `shipsLaunched` | |
| `terraformPoints` | |

- `compare`: `atLeast` / `atMost`. `forTurns`: turni consecutivi, predefinito 1.
- `outcome`: `none` (conta per completare la tappa), `victory`, `defeat` (immediati, non contano per la tappa).
- Un obiettivo sta in una tappa (vale mentre la tappa è in corso) oppure fra gli obiettivi `always` della missione (vale per tutta la partita).
- "Attivare il prossimo obiettivo" si fa con le tappe.
- `showSteps`: mostra i requisiti ricavati dalla misura e dai dati (catena di studi, edifici che producono ciò che serve, produzioni, condizioni dei coloni contenti).
- Ogni misura è un modulo in `core/mission/measures/` con i suoi valori predefiniti; l'editor li legge da lì.

### Obiettivi finali

Preimpostazioni in `data/objectives.json`, offerte dalla partita libera:

```json
{
  "happyPopulation":   { "measure": "happyColonists", "params": { "happiness": 0.75 }, "compare": "atLeast", "value": 200, "forTurns": 20, "outcome": "victory", "showSteps": true },
  "shipLaunch":        { "measure": "shipsLaunched",  "compare": "atLeast", "value": 1,   "outcome": "victory", "showSteps": true },
  "superintelligence": { "measure": "study", "params": { "study": "superintelligence" }, "compare": "atLeast", "value": 1, "outcome": "victory", "showSteps": true },
  "terraforming":      { "measure": "terraformPoints", "compare": "atLeast", "value": 300, "outcome": "victory", "showSteps": true }
}
```

Le parti della navicella e le loro quantità stanno nei dati dello Spazioporto.

## Stato degli obiettivi

- Si memorizzano solo la tappa in corso, gli obiettivi già raggiunti (restano raggiunti, Popolazione felice compresa) e i contatori che non si possono ricavare (turni consecutivi di ogni obiettivo con `forTurns`, navicelle lanciate, punti di terraformazione).
- L'avanzamento (i requisiti) si calcola sempre dallo stato.

## Avanzamento della campagna

Si salva a parte, con lo stesso adapter di storage, non dentro la partita. In futuro potrà far parte di un profilo del giocatore.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `freeGameMission(choices)` | una missione | |
| `validateMission(mission, data)` | elenco di errori | lo usa anche l'editor |
| `isExcluded(mission, kind, id)` | sì/no | edifici, ricette, studi rimossi |
| `turnsLeft(mission, state)` | turni oppure nessun limite | il limite superato è già una condizione di sconfitta |
| `currentStage(mission, state)` | la tappa in corso con i suoi obiettivi | |
| `objectiveSteps(objective, state, data)` | i requisiti da mostrare | per `showSteps` |
| `outcomeStep(state, context)` | | passo del turno: obiettivi, tappe, vittoria, sconfitta |

Ogni misura in `core/mission/measures/` esporta `{ defaults, measure(state, params, data) }`; `measure` restituisce un numero.
