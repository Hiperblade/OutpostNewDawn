# core/mission

Decisioni di progettazione su missioni, campagne, tappe e obiettivi; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Una sola strada per creare una partita

- Ogni partita nasce da una missione. La partita libera è una missione costruita dalle scelte del giocatore (pianeta e sito, obiettivi, eventi standard tutti accesi o tutti spenti, carico), con `freeGameMission(data, choices)`, senza presentazione né limite di turni. Gli obiettivi finali scelti (preimpostazioni di `data/objectives.json`) stanno fra gli obiettivi `always`, senza tappe: ne basta uno per vincere; senza obiettivi la partita non si vince mai. Il carico si sceglie tutto (`cargoRules` con tutte le categorie da scegliere). L'id della missione è `free`.
- Il carico scelto fa parte della partita: "Ricomincia la partita" riparte con lo stesso carico, come con la stessa missione.

## File della missione

- JSON in `data/missions/`, scritto dall'editor e controllato dal core al caricamento (le stesse regole valgono nell'editor). `data/missions/index.json` elenca le missioni da offrire, nell'ordine; `data/campaigns.json` le campagne, `[{ id, title, presentation, image, missions: [id] }]` (`image` è l'id di un pianeta; presentazione e immagine facoltative), controllate da `validateCampaigns`: id unico, titolo, missioni dell'elenco senza ripetizioni.
- Campi: `id`, `title`, `presentation` (il testo della scheda), `planet`, `site`, `cargo` (il carico fisso), `cargoRules` (le regole del Carico: le categorie di `data/cargo.json` che il giocatore sceglie, con il Carico prima di partire, e per voce disponibilità, minimo, massimo e proposta, [game.md](game.md), "Carico"; se manca, nessuna categoria si sceglie), `turnLimit`, `stages`, `always`, `events` (gli eventi standard accesi o spenti), `missionEvents` (eventi propri o che sostituiscono quelli standard, [events.md](events.md)), `environment` (i modificatori ambientali che cambia), `orbitSlots` (i posti per orbita, [orbit.md](orbit.md)), `siteResources` e `pointsOfInterest` (la mappa della missione, sotto), `studies` ed `excluded` (lo stato iniziale degli studi e gli edifici e le ricette rimossi, [research.md](research.md)). Una partita avviata da una campagna ha anche `campaign`, l'id della campagna: resta nel salvataggio e ricominciando.
- Il tutorial è una missione come le altre, `data/missions/tutorial.json`.
- I testi propri della missione (presentazione, titoli e testi delle tappe, nomi e testi dei punti di interesse) stanno nel file della missione; `data/texts` resta per il vocabolario fisso del gioco.
- Gli edifici a inclusione non esistono più: li sblocca uno studio rimosso di base (`"startState": "removed"`), che la missione rende disponibile o completato.
- Studi: la missione può dare a ogni studio lo stato iniziale completato, disponibile o rimosso, e rimuovere singoli edifici e ricette (vedi [research.md](research.md)).

## Mappa della missione

`core/mission/mission-map.js`: le risorse e i punti di interesse che l'autore piazza sul sito, sopra quelli generati dal seme.

```json
"siteResources": [{ "type": "alienNest", "x": 40, "y": 120, "known": true }],
"pointsOfInterest": [{ "x": 70, "y": 150, "aspect": "crashedProbe", "name": "Sonda Ares", "text": "Una sonda caduta anni fa.",
  "content": { "materials": { "goods": 20 }, "studies": ["physics"] } }]
```

- Una risorsa della missione è di una categoria che sta sul sito: `deposit`, `fumarole`, `nest` o `special` (le risorse speciali, che un edificio può chiedere; oggi nessuna). Lo strato è quello del tipo. `known`: conosciuta fin dall'inizio, in qualunque strato, senza rivelare la casella; altrimenti si scopre come le altre (in superficie avvicinandosi, le speciali come i giacimenti).
- Un punto di interesse sta in superficie; `aspect` è uno degli aspetti di `resources.json`, altrimenti vale quello del tipo di pianeta; `name` e `text` si vedono nel pannello della casella e nella notifica dell'esplorazione; `content` sostituisce quello del tipo di pianeta. Esplorato, i materiali arrivano in magazzino e gli studi diventano completati (`completeStudy` di `core/research/research.js`).
- Su ogni casella sta una sola risorsa, in tutti gli strati: quella della missione toglie quella generata (`placeMissionMap`). Il controllo (`checkMissionMap`, dentro `validateMission`) vuole tipi e aspetti esistenti, caselle nel sito, una sola cosa della missione per casella, materiali e studi del contenuto esistenti.

## Regole della missione

Un modulo risponde alle domande sulla missione (è escluso?, turni rimasti, tappa in corso), così nessun altro modulo legge il file della missione campo per campo.

- **Limite di turni N**: la partita può durare N turni; se alla fine del turno N non è vinta, è persa. Nel file resta la scorciatoia `turnLimit`, che il core traduce in una condizione di sconfitta sempre attiva (`turn`, almeno N, con la chiave `turnLimit`): l'esito si valuta a turno chiuso, quando `turn` conta i turni giocati, e le vittorie prima delle sconfitte, così chi vince proprio al turno N vince. Turni rimasti = N − turni giocati.
- **Sconfitte della colonia**, sempre attive, anche dopo la vittoria: nessun edificio Quartier generale in piedi dopo l'atterraggio (`headquarters`), nessuna persona dopo i primi arrivi (`extinction`). "Niente manodopera né modo di averne" arriverà con il suo ticket.
- A partita finita i comandi rifiutano con il motivo `gameOver`; dopo la vittoria `continueAfterVictory` fa proseguire la colonia senza obiettivi né limite di turni.

## Obiettivi

Un obiettivo è **misura + confronto + durata + esito**:

```json
{ "measure": "buildings", "params": { "building": "agridome", "state": "active" },
  "compare": "atLeast", "value": 3, "forTurns": 5, "outcome": "none", "showSteps": false }
```

| Misura | Parametri |
|---|---|
| `buildings` | un selettore di edifici ([events.md](events.md), "Selettori"): `building`, `layer`, `staffed`, `consumes`, `produces`, `category`, tutti facoltativi, e `state`: `built` / `active` / `stopped` (attivi e fermi dal lavoro dell'ultimo turno giocato: fermo è chi non ha lavorato, anche a riposo, spento o scollegato) |
| `study` | `study` |
| `material` | `material` |
| `population` | `who`: `all` / `colonists` / `born` / `clones` |
| `happyColonists` | `happiness` |
| `pointsOfInterest` | |
| `turn` | |
| `shipsLaunched` | i requisiti portano allo Spazioporto |
| `terraformPoints` | |
| `discovery` | `discovery`: 1 se fatta, altrimenti 0 |
| `wellbeing` | il benessere, da 0 a 1 |
| `happiness` | la felicità, da 0 a 1 |
| `uncontainedNests` | i Nidi alieni conosciuti senza un edificio sulla casella |

- `compare`: `atLeast` / `atMost`. `forTurns`: turni consecutivi, predefinito 1.
- `outcome`: `none` (conta per completare la tappa), `victory`, `defeat` (immediati, non contano per la tappa). Una tappa ha almeno un obiettivo `none`: senza, si chiuderebbe da sola.
- Un obiettivo sta in una tappa (vale mentre la tappa è in corso) oppure fra gli obiettivi `always` della missione (vale per tutta la partita).
- "Attivare il prossimo obiettivo" si fa con le tappe.
- `showSteps`: mostra i requisiti ricavati dalla misura e dai dati (catena di studi, edifici che producono ciò che serve, produzioni, condizioni dei coloni contenti).
- Ogni misura è un modulo in `core/mission/measures/` con i suoi valori predefiniti; l'editor li legge da lì. Un obiettivo si riconosce dalla sua posizione: `"<tappa>.<indice>"`, `"always.<indice>"`, `"turnLimit"`.
- I requisiti di `showSteps`: la catena degli studi che mancano per arrivare a ciò che la misura chiede (lo studio, lo studio che sblocca l'edificio, o la strada più corta fra chi produce il materiale), senza gli studi di base; le condizioni della misura (per i Coloni contenti sussistenza e felicità); la misura stessa e, con `forTurns`, i turni di fila. Produzioni, edifici che producono e parti della navicella arriveranno dopo.
- Fatti: `objectiveReached` `{ objective }`, `stageCompleted` `{ stage }`, `victory` e `defeat` `{ reason }` (la chiave dell'obiettivo, `stages`, `turnLimit`, `headquarters`, `extinction`).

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

- Si memorizzano solo la tappa in corso, gli obiettivi già raggiunti (restano raggiunti, Popolazione felice compresa) e i contatori che non si possono ricavare (turni consecutivi di ogni obiettivo con `forTurns`, navicelle lanciate, punti di terraformazione). In `state.outcome`: `{ stage, reached, streaks, terraformPoints, shipsLaunched, arrived, result, continued }`; `arrived` dice se sono già arrivate persone, `result` è null o `{ outcome, reason }`.
- L'avanzamento (i requisiti) si calcola sempre dallo stato.

## Avanzamento della campagna

Si salva a parte, con lo stesso adapter di storage, non dentro la partita (chiave `campaigns`, `{ <campagna>: [missioni vinte] }`). La Partita di una missione di campagna aggiunge la missione all'avanzamento quando vince; se lo storage non scrive, il resoconto ha il fatto `campaignSaveFailed`. In futuro potrà far parte di un profilo del giocatore.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `freeGameMission(data, choices)` | una missione | in `free-game.js`; `choices` `{ planet, site, objectives, events }` |
| `campaignStatus(campaign, progress)` | `[{ mission, won, open }]` | in `campaign.js` |
| `nextMission(campaigns, mission)` | l'id della missione dopo nella campagna della missione (`mission.campaign`), o null | in `campaign.js` |
| `campaignMission(mission, campaign)` | la missione con l'id della campagna | in `campaign.js` |
| `validateMission(mission, data)` | elenco di errori `"<dove>: <problema>"` | in `mission.js`; lo usa anche l'editor; `createGame` si ferma se ce ne sono. Controlla anche id (parole minuscole con trattini), testi, pianeta e sito del pianeta, carico (edifici o materiali, quantità intere), studi ed esclusioni |
| `validateCampaigns(campaigns, missions, data)` | elenco di errori | in `campaign.js`; `missions` sono gli id dell'elenco delle missioni |
| `turnsLeft(mission, state)` | turni oppure null | in `mission.js`; il limite superato è già una condizione di sconfitta |
| `currentStage(mission, state)` | `{ index, count, title, text }` o null | in `mission.js` |
| `activeObjectives(mission, state)` | gli obiettivi in gioco con chiave e valori predefiniti | in `mission.js`: tappa in corso, sempre attivi, limite di turni |
| `objectiveSteps(objective, state, data, { current, streak, met })` | i requisiti da mostrare, o null | in `requirements.js`, per `showSteps` |
| `outcomeStep(state, context)` | | in `outcome.js`: passo del turno dopo la chiusura, obiettivi, tappe, vittoria, sconfitta |
| `checkPlaying` / `checkContinue` / `continueAfterVictory` | | in `outcome.js`: i motivi `gameOver` e `notWon` |

Ogni misura in `core/mission/measures/` esporta:
- `defaults`: `{ params, value }`, i valori predefiniti (un parametro a `null` è obbligatorio, uno che manca facoltativo);
- `kinds`: per parametro, la raccolta dei dati dove deve esserci l'id, `"share"` (da 0 a 1) o l'elenco dei valori ammessi; `validateMission` lo usa;
- `measure(state, params, data, report)`: un numero; `report` è il resoconto dell'ultimo turno (per gli edifici attivi o fermi);
- facoltativi, per i requisiti: `needs(params)` (`{ study }`, `{ building }` o `{ material }`) e `conditions(state, params)`.
