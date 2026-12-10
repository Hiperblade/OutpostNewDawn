# core/game e core/save

Decisioni di progettazione sulla Partita, i suoi comandi e il salvataggio; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

Nel codice la Partita è `Game`; i nomi dei comandi sono in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)).

## La Partita

Il solo punto d'ingresso al core per l'interfaccia e per i test. L'interfaccia importa dal core solo `core/game/game.js` e il caricamento dei dati (`core/data/load.js`); un test lo controlla. Oltre a `createGame`, `game.js` esporta il vocabolario che anche l'interfaccia usa: `LAYERS`, `LEVELING`, `morphology`, l'esito `OK`, le precedenze `PRECEDENCES` e i motivi di chi vorrebbe lavorare ma non ha ciò che serve, `SHORTAGES`.

- `advanceTurn()` gioca il turno ([turn.md](turn.md)) e restituisce il resoconto.
- Comandi:

  | Comando | Cosa fa |
  |---|---|
  | `place(item, tile, layer)` | edifici, condotti, robot (il Robot Esploratore su un punto di interesse) sul sito, nello strato indicato. Per gli oggetti della mappa orbitale (`placement.map: "orbit"`) è `place(item, tile)`, senza strato: la mappa la sceglie l'oggetto. Con `launch` consuma un lancio e il propellente ([orbit.md](orbit.md)) |
  | `demolish(tile, layer)` / `canDemolish(tile, layer)` | su un edificio o sulle Macerie usa una Ruspa; su un cantiere lo annulla subito, senza Ruspa, e i materiali già pagati vanno persi. Motivi: `noBuilding`, `indestructible`, `alreadyDemolishing` e quelli della Ruspa ([map.md](map.md)) |
  | `enqueue(study)` / `dequeue(study)` / `reorder("research", order)` | coda di ricerca: in fondo uno studio disponibile, toglierlo (i punti restano), riordinarla con gli stessi studi. Motivi: `unknownStudy`, `studyNotAvailable`, `alreadyQueued`, `notQueued`, `unknownQueue`, `invalidOrder` |
  | `setQuantity(recipe, n)` / `reorder("production", order)` | lista di produzione: quanti pezzi produrre di una ricetta sbloccata (intero da 0 in su; 0 la ferma e la lascia nella lista), riordinarla con le stesse ricette. Motivi: `unknownRecipe`, `recipeLocked`, `invalidQuantity`, `unknownQueue`, `invalidOrder` |
  | `setPrecedence(target, value)` | la precedenza (`high`, `normal`, `low`) di un edificio, un cantiere o una coda; per ora `target` è l'id di un edificio o di un cantiere. Motivi: `invalidPrecedence`, `unknownBuilding` |
  | `turnOn(target)` / `turnOff(target)` | un edificio (le Strutture Mediche così decidono le cure) o un interruttore di colonia: `target` è l'id di un edificio oppure un tipo di arrivo (`awakened`, `clone`, `born`). Spento non lavora e non consuma. Motivi: `unknownBuilding`, `unknownArrival` |
  | `launchShip()` | lancia la navicella quando tutti i posti dello Scalo orbitale sono pieni: `dockClosed`, `shipIncomplete { missing }`; `canLaunchShip()` è lo stesso controllo ([orbit.md](orbit.md)) |
  | (tutti i comandi) | a partita finita (persa, o vinta e non proseguita) rifiutano con il motivo `gameOver` `{ outcome }`; `advanceTurn` lo restituisce al posto del resoconto |
  | `continueAfterVictory()` | dopo la vittoria la colonia prosegue senza obiettivi né limite di turni; le sconfitte della colonia (Quartier generale, estinzione) valgono ancora. Motivo: `notWon` |

  Ogni comando restituisce `ok` oppure `{ reason, data }` e aggiorna da solo la previsione.
- L'interfaccia legge stato, previsione, censimento e le domande sulla mappa (`canPlace`, zone di atterraggio…); lo cambia solo con i comandi. Nei test lo stato che riceve è congelato.
- Dopo ogni turno la Partita scrive il salvataggio automatico attraverso l'adapter di storage; a partita persa lo cancella. Non lo scrive alla creazione: una partita lasciata si riprende finché la nuova non gioca il primo turno. Se lo storage non scrive, il turno resta giocato e il resoconto ha il fatto `autosaveFailed`. I salvataggi manuali (5 slot numerati) sono comandi espliciti.

## Semi

- **Seme del sito**: tutto ciò che si fissa alla creazione (terreno, risorse, Nidi).
- **Seme della partita**: il generatore durante il gioco.
- "Ricomincia la partita" tiene missione, carico e seme del sito, con un nuovo seme della partita.

## Salvataggio

- Contiene l'intero stato più il numero di versione del formato: `{ version, summary, mission, cargo, lastReport, state }`. `summary` `{ turn, mission, planet, site, savedAt }` basta per l'elenco degli slot; la missione c'è per intera (le missioni non stanno nei dati e possono cambiare); `cargo` è il carico di partenza, per ricominciare; `lastReport` il resoconto dell'ultimo turno, così la partita caricata è uguale a quella salvata.
- Migrazioni in un elenco ordinato, ciascuna `dati vecchi → dati nuovi` con il suo test; al caricamento si applicano quelle mancanti. La prima (0 → 1) aggiunge `lastReport`.
- Se lo stato cita sito, pianeta, edifici, studi, ricette, materiali o voci del carico che i dati non hanno più, il caricamento fallisce con un motivo chiaro.
- Motivi di un caricamento fallito: `notFound` (slot vuoto), `corrupt`, `versionTooNew` `{ version }`, `missingData` `{ kind, ids }` (la raccolta dei dati e gli id che mancano), `invalidMission` `{ errors }`.
- Chiavi nello storage: `save.1` … `save.5` e `save.auto`. La data viene dall'adapter `clock` (millisecondi), come lo storage dato da fuori (ADR 0004).
- Storage come adapter: `read`, `write`, `remove`, `list` per chiave. `localStorage` nel gioco, in memoria nei test. Lo stesso adapter tiene l'avanzamento della campagna.
- Il salvataggio su file (scaricare e caricare il JSON) è compito dell'interfaccia, con la stessa trasformazione in testo.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

### core/game

| Funzione | Restituisce | Note |
|---|---|---|
| `createGame({ mission, cargo, data, storage, clock, seed })` | `Game` | `storage` e `clock` sono gli adapter dei salvataggi; senza `storage` la Partita non salva. `seed` è il seme della partita; quello del sito sta nel file del sito scelto dalla missione. Senza `cargo` vale quello della missione. La partita parte dal turno 0, prima dell'atterraggio |
| `loadGame(slot, { data, storage, clock })` | `Game` oppure `{ reason, data }` | uno slot (1-5) o `AUTOSAVE`; dal menù o dalla finestra dei salvataggi |
| `loadGameText(text, { data, storage, clock })` | `Game` oppure `{ reason, data }` | il salvataggio su file |
| `listSaves(storage)` | elenco di `{ slot, summary }` | prima il salvataggio automatico, poi i 5 slot; `summary` null se lo slot è vuoto |
| `deleteSave(storage, slot)` | `ok` oppure `badSlot` | solo gli slot manuali |
| `SAVE_SLOTS`, `AUTOSAVE` | | gli slot |
| `sitePreview(data, siteId)` | `{ size, leveling, resources, terrain, resourceCounts }` | l'anteprima della superficie di un sito, per la partita libera (`surfacePreview` in `core/map/site-stats.js`) |
| `cargoOptions`, `defaultCargo`, `cargoWeights`, `checkCargo`, `stepCargo`, `canStepCargo`, `choosesCargo` | | il carico iniziale ([core/cargo](#corecargo)) |
| `freeGameMission`, `FREE_GAME`, `campaignStatus`, `nextMission`, `campaignMission`, `readCampaignProgress` | | partita libera e campagne ([mission.md](mission.md)) |

Metodi di `Game`, oltre ai comandi della tabella sopra:

| Metodo | Restituisce |
|---|---|
| `advanceTurn()` | il resoconto del turno |
| `getState()` | lo stato (congelato nei test) |
| `getForecast()` | lo stato previsto alla fine del turno |
| `getForecastReport()` | il resoconto del turno previsto: in `work[id]` il lavoro di ogni edificio e cantiere ([production.md](production.md)) |
| `getEnergyBalance()` | il bilancio dell'energia del turno previsto: `{ production, demand, reserve, capacity, producers, consumers }` ([production.md](production.md)) |
| `getFullNeeds(id)` | ciò che l'edificio consuma e produce a pieno rendimento, `{ consumption, production }`: la produzione comprende gli scarti, il consumo ciò che smaltisce, come nel resoconto |
| `getMaterialBalance()` | il bilancio dei materiali del turno previsto, una riga per materiale ([colony.md](colony.md)) |
| `getPopulation()` | la popolazione: il censimento alla fine del turno previsto, con in `start` quello di adesso; `airQuality`, `habitat` `{ needed, available }`, `subsistence`, `wellness`, `happiness`, `happy` (felicità almeno `happyThreshold`), `needs`, `cured`, `illness` `{ recovered, died, newlySick }` e `deaths` `{ starvation, suffocation, retirees, clones }` del turno previsto; `switches` gli interruttori di colonia; `preparing` `[{ id, item, points, work }]` gli arrivi in preparazione ([population.md](population.md)) |
| `getStudies()` | gli studi nell'ordine dei dati, `{ id, status, progress, points, costPerPoint, advance, turnsLeft, missing }`: `status` è completed, queued, available, locked o removed; `advance` i punti del turno previsto, `turnsLeft` i turni stimati a quel ritmo (null se non avanza); `missing` ciò che manca per un punto come per le ricette (con i costi di oggi solo unità che nessun laboratorio completato produce, `facility`), solo per gli studi disponibili o in coda |
| `getResearchQueue()` | gli studi della coda di ricerca, in ordine, come `getStudies` |
| `getLabs()` | i laboratori del turno previsto, `{ units, buildings }`: per unità di ricerca `{ unit, produced, used }`, per tipo di edificio `{ building, active, stopped, idle }` |
| `getProduction()` | la lista di produzione in ordine, `{ recipe, quantity, progress, points, owned, advance, turnsLeft, blocked, costPerPoint, result }`: `owned` quanti se ne hanno del primo risultato; `advance`, `turnsLeft` (null se non avanza) e `blocked` (lo spazio che manca) dal turno previsto; `missing` ciò che manca per un punto: unità che nessuna industria completata produce (`facility`) e materiali che non bastano in magazzino (`stock`) |
| `getIndustries()` | le industrie del turno previsto per unità di produzione, come `getLabs()` |
| `getLivingConditions()` | le condizioni di vita del turno previsto: un bisogno per riga (habitat, alloggi, cure, istruzione, università, svago, beni), `{ need, material, needed, available, met, producers }` |
| `getColonySwitch(id)` | l'interruttore di colonia di un edificio completato che fa arrivare persone, `{ target, on }` (il tipo di arrivo per `turnOn`/`turnOff`); `null` per gli altri |
| `getFood()` | il cibo del turno previsto: `{ production, consumption, colonists, clones, need, eaten, stock, capacity, net, turnsLeft, producers, consumers }`; `turnsLeft` è null se il cibo non cala; `short` se le scorte bastano per meno di `rules.warnings.foodTurns` turni |
| `getMaintenance()` | la manutenzione del turno previsto: `{ needed, available, coverage, percent, damaging, damage, teams, damaged }`, con in `damaged` gli edifici e i cantieri sotto l'integrità massima alla fine del turno, `{ id, item, integrity, maxIntegrity }` ([production.md](production.md)) |
| `getSpaces()` | gli spazi alla fine del turno previsto e gli scarti prodotti e smaltiti ([colony.md](colony.md)) |
| `getCensus()` | i conteggi del censimento ([population.md](population.md)) |
| `getLastReport()` | il resoconto dell'ultimo turno |
| `canPlace(item, tile, layer)` | `ok` oppure `{ reason, data }`: lo stesso `checkPlacement` di `place` ([map.md](map.md)) |
| `previewPlacement(item, tile, layer)` | le caselle dell'anteprima, ciascuna con il suo problema ([map.md](map.md)) |
| `getLandingItem()` | prima dell'atterraggio `{ item, layer }`, ciò che si piazza (il Modulo d'Atterraggio); dopo `null` |
| `getNetwork()` | per ogni edificio con condotti `{ connected, sides }` ([map.md](map.md), "Condotti") |
| `getAvailableRobots(type)` | quanti robot di quel tipo sono liberi |
| `getBuildableItems(layer)` | gli edifici del selettore per lo strato, `[{ item, problem }]` ([map.md](map.md)) |
| `getBuildingAt(tile, layer)` | l'edificio che ha una parte nella casella dello strato, com'è nello stato, o `undefined` |
| `getDebrisAt(tile, layer)` | le Macerie della casella, `{ building, x, y, layer }`, o undefined ([map.md](map.md)) |
| `isRevealed(tile, layer)` | se la casella dello strato è rivelata; in superficie lo sono tutte |
| `getBuildingStatus(id)` | lo stato dell'edificio nel turno previsto: `construction`, `active`, `stopped`, `idle`, `off` o `disconnected` |
| `getParts(item, tile, layer)` | le caselle di `item` messo in `tile`, `[{ x, y, layer, top }]` |
| `getDeployments(item, tile)` | gli edifici che `item` dispiega se sta in `tile`, `[{ building, tile }]` |
| `isRobot(item)` | se `item` è un robot di cantiere e non un edificio |
| `getDetectedResources()` | i giacimenti rilevati dai satelliti, in tutti gli strati: `[{ type, layer, x, y }]` ([map.md](map.md)) |
| `getKnownResources()` | i giacimenti conosciuti: in superficie quelli vicini alla colonia, sotto quelli rivelati |
| `getPointsOfInterest()` | i punti di interesse, `[{ type, layer, x, y, explored }]` |
| `getRobots()` | i robot del turno previsto: `{ labor, controlUnits, total, types, working }`; `total` conta tutti i robot, RoboWorker compresi; `labor` è `{ people, robots, staff, available, used }`, `controlUnits` `{ available, used }`, `types` `[{ type, total, working, free }]`, `working` `[{ type, x, y, layer, at, task, waiting }]` con `at` la casella dove si trova e `task` `level`, `demolish`, `reveal` o `explore` |
| `getRevealedResources()` | le risorse sulle caselle rivelate del sottosuolo e della profondità: `[{ type, layer, x, y }]` |
| `getLandingZones()` | le zone di atterraggio consigliate |
| `save(slot)` | `ok` oppure `{ reason, data }`: `noStorage`, `badSlot` (non è 1-5), `gameOver` (partita persa), `storageFailed` |
| `getMission()` | la missione della partita |
| `getOrbit()` | `{ open, size, center, planetRadius, launches: { available, used }, orbits: [{ orbit, used, total, fixedSlots }], slots: [{ type, x, y, orbit | group, object }], satellites: [{ id, building, x, y, turnsLeft, orbit, expiring }], components: [{ id, building, x, y }], dock }`: la mappa orbitale (`expiring` dall'avviso della fine); i posti aperti con l'id del satellite o del componente che c'è (o null); `fixedSlots` è null per un'orbita senza posti fissi, altrimenti `[{ type, item, turnsLeft }]` (oggetto e vita null se il posto è vuoto); `dock` è null con lo Scalo orbitale chiuso, altrimenti `{ group, slots: [{ type, item }], used, total }`; i lanci disponibili sono quelli del turno previsto meno quelli usati ([orbit.md](orbit.md)) |
| `getEvents()` | `{ active: [{ event, turnsLeft }], countdowns: [{ event, turns }], environment }`: gli eventi duraturi in corso (0 turni: finisce al prossimo turno), i conti alla rovescia visibili e i modificatori ambientali adesso ([events.md](events.md)) |
| `saveText()` | il testo del salvataggio, lo stesso degli slot: per il salvataggio su file |
| `getSaves()` | `{ slots, canSave }`: gli slot del suo storage come `listSaves`, e se ora si può salvare |
| `restart(seed)` | un nuovo `Game`: stessa missione, carico e sito, con il seme della partita `seed` |
| `getObjectives()` | `{ stage, objectives, turnsLeft, result, continued }`: la tappa in corso `{ index, count, title, text }` o null; gli obiettivi della tappa e quelli sempre attivi con i valori predefiniti, ciascuno `{ key, stage, measure, params, compare, value, forTurns, outcome, showSteps, current, streak, reached, steps }` (`current` dallo stato con il resoconto dell'ultimo turno, `steps` i requisiti se `showSteps`); i turni rimasti (null senza limite); il risultato `{ outcome, reason }` o null |

### core/save

| Funzione | Restituisce | Note |
|---|---|---|
| `serialize({ state, mission, cargo, lastReport, savedAt })` | testo | con `FORMAT_VERSION` e il riepilogo per l'elenco |
| `deserialize(text, data)` | `{ mission, cargo, lastReport, state }` oppure `{ reason, data }` | applica le migrazioni mancanti (ognuna riceve il salvataggio e i dati), poi controlla che gli id citati esistano nei dati |
| `MIGRATIONS` | elenco ordinato di `(oldData) → newData` | uno per versione, ciascuno con il suo test |
| `FORMAT_VERSION` | numero | 6: la versione 1 non aveva ambiente ed eventi nello stato, la 2 aveva l'orbita con il solo elenco dei satelliti, la 3 l'orbita di osservazione senza posti fissi ([orbit.md](orbit.md)), la 4 non aveva le Macerie ([map.md](map.md)), la 5 aveva nella missione le categorie da scegliere al posto delle regole del Carico |
| `SAVE_SLOTS`, `AUTOSAVE`, `isManualSlot(slot)` | gli slot | |
| `writeSave(storage, slot, text)`, `readSave(storage, slot)`, `removeSave(storage, slot)` | | il testo di uno slot nello storage |
| `listSaves(storage)` | `[{ slot, summary }]` | la Partita lo riesporta |
| `readCampaignProgress(storage)` | l'avanzamento delle campagne, `{ <campagna>: [missioni vinte] }` | vuoto se non c'è |
| `writeCampaignProgress(storage, progress)` | | lo scrive la Partita alla vittoria |

L'adapter di storage ha `read(key)`, `write(key, text)`, `remove(key)`, `list()`.

### core/cargo

Le categorie di `data/cargo.json`, ciascuna con il peso massimo e le voci (peso, passo, minimo, massimo, quantità proposta). La missione dà il carico fisso (`cargo`) e le regole del Carico (`cargoRules`, per categoria): se il giocatore la sceglie (`choosable`) e, per voce, `available`, `min`, `max` e `amount` al posto di quelli dei dati; ciò che manca vale come nei dati.

```json
"cargoRules": { "robots": { "choosable": true, "items": { "roboWorker": { "max": 15, "amount": 15 }, "digger": { "available": false } } } }
```

Una voce non disponibile non c'è nel Carico. Una voce del carico fisso in una categoria scelta fa da minimo: il giocatore può aggiungerne, non toglierla. Le regole si controllano con la missione (`checkCargoRules`): categorie e voci esistenti, quantità intere, minimo e massimo a passi e in ordine, la proposta fra i due, nessuna voce del carico fisso non disponibile; `withCargoRules` converte le missioni scritte prima, con `choosableCargo` (l'elenco delle categorie da scegliere).

| Funzione | Restituisce |
|---|---|
| `cargoOptions(data, mission)` | `[{ category, maxWeight, choosable, items: [{ item, weight, step, min, max, amount }] }]`, solo le voci disponibili, con le regole della missione |
| `defaultCargo(data, mission)` | le quantità proposte nelle categorie da scegliere, con sopra il carico fisso |
| `cargoWeights(data, cargo)` | `[{ category, used, max }]` |
| `cargoRulesOf(data, mission)` | per l'editor: `[{ category, choosable, items: [{ item, own, base }] }]`, le regole proprie della missione e quelle dei dati |
| `stepCargo(data, cargo, item, direction)` | il carico con la voce cambiata di un passo (1 aggiunge, −1 toglie) |
| `choosesCargo(mission)` | se la missione lascia scegliere almeno una categoria (allora si passa dal Carico) |
| `canStepCargo(data, mission, cargo, item, direction)` | se il passo si può fare: voce disponibile di una categoria da scegliere, dentro minimo, massimo e peso massimo |
| `checkCargo(data, mission, cargo)` | `ok` oppure `notChoosable` `{ item }` (anche una voce non disponibile), `outOfRange` `{ item }` (fuori da minimo e massimo o non a passi), `tooHeavy` `{ category }` |

`createGame` non controlla il carico: lo controllano la schermata del Carico e chi avvia una missione; i test e gli scenari passano carichi qualsiasi.

### core/random.js

| Funzione | Restituisce |
|---|---|
| `createRandom(seed, state?)` | `{ next(), getState() }`: `next()` dà un numero in [0, 1); con `state` riprende da uno stato salvato |

Lo stato del generatore della partita fa parte del salvataggio; la previsione ne usa una copia (`createRandom(seed, random.getState())`).
