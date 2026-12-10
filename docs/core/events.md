# core/events

Decisioni di progettazione su eventi, inneschi e modificatori ambientali; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura; i numeri sono indicativi.

## Modificatori ambientali

Valori da 0 a 100, 50 normale: attività vulcanica, attività sismica, ionosfera, troposfera, criosfera, biosfera. Il tipo di pianeta dà i valori predefiniti; pianeta, sito e missione possono cambiarli con il loro campo `environment` (`{ <modificatore>: valore }`), uno sopra l'altro. I valori di partenza stanno nello stato (`state.environment`); quelli della missione cambiano anche l'abbondanza del sito. Agiscono con il fattore valore / 50 su:

- l'abbondanza delle risorse legate (fumarole ← attività vulcanica, Nidi alieni ← biosfera); le altre risorse usano i numeri di abbondanza del tipo di pianeta;
- la probabilità degli eventi che lo dichiarano;
- la produzione degli edifici che dichiarano `"environment": "<modificatore>"`, satelliti compresi (non gli scarti). È un fattore a parte dal rendimento, quindi può superare il normale; il risultato si arrotonda per difetto.

Un evento cambia un modificatore per la sua durata (`value` lo sostituisce, `change` gli somma; il risultato resta fra 0 e 100); non nomina mai un edificio. Con la ionosfera a 0 (Brillamento solare) i centri robot non danno unità di controllo.

## `data/events.json`

```json
{
  "earthquake": {
    "duration": [1, 3], "intensity": [1, 3],
    "trigger": { "probability": 0.01, "scaledBy": "seismicActivity",
                 "conditions": [{ "measure": "turn", "compare": "atLeast", "value": 30 }] },
    "effects": [{ "effect": "damageBuildings", "layers": ["surface", "underground", "deep"], "damage": 50, "destroyChance": 0.02 }]
  },
  "meltdown": {
    "duration": 0,
    "trigger": { "probability": 0.02,
                 "conditions": [{ "measure": "buildings", "params": { "consumes": "radioactiveBar", "state": "active" }, "compare": "atLeast", "value": 1 }] },
    "effects": [{ "effect": "destroyInRadius", "target": { "consumes": "radioactiveBar", "state": "active" }, "radius": 3 }]
  }
}
```

- `duration`: turni (o intervallo, estratto alla partenza), 0 = istantaneo. Un evento duraturo non riparte mentre è in corso. `intensity` (numero o intervallo, 1 se manca) moltiplica il danno e la probabilità di distruzione.
- `trigger`: probabilità per turno, eventualmente `scaledBy` un modificatore, valida finché tutte le `conditions` sono vere. Le condizioni usano le misure degli obiettivi e sono nascoste; `"visible": true` su una condizione `turn` `atLeast` la mostra come conto alla rovescia. `once`: al massimo una volta per partita.
- **Tempi**: un evento parte alla fine del turno (passo Nuovi eventi) e agisce dal turno dopo, all'inizio (passo Eventi in corso). Un evento duraturo di durata N agisce per N turni e finisce all'inizio del turno dopo; un istantaneo agisce una volta e finisce. Anche un evento avviato da `then`, all'inizio di un turno, agisce solo dal turno dopo. La previsione non fa partire eventi nuovi: gli imprevisti si scoprono solo giocando il turno. Il bersaglio di `destroyInRadius` si sceglie alla partenza fra quelli possibili adesso; se quando l'effetto arriva l'edificio bersaglio non c'è più (demolito, distrutto), non succede niente, e nemmeno il `changeTerrain` che segue. L'Epidemia aliena non parte se il Vaccino è già studiato.
- Misure nuove per le condizioni: `discovery`, `wellbeing`, `happiness`, `uncontainedNests`.

## Effetti

| Effetto | Parametri | Comportamento |
|---|---|---|
| `modifyEnvironment` | `modifier`, `value` oppure `change` | per tutta la durata |
| `damageBuildings` | `layers`, `damage`, `destroyChance` | a ogni turno, su tutti gli edifici e i cantieri degli strati: danno × intensità, distruzione con probabilità × intensità; gli indistruttibili no |
| `stopBuildings` | `target` (selettore, per esempio `{ "layer": "deep" }`, `{ "staffed": true }`), `share` | alla partenza si sceglie a caso la quota degli edifici del selettore, fermi per tutta la durata con il motivo `event` |
| `destroyInRadius` | `target` (selettore di edifici o `{ "resource": tipo }`), `radius` | alla partenza il bersaglio, a caso (gli edifici in proporzione al rischio); poi distrugge gli edifici dello stesso strato con una parte nel quadrato di raggio `radius` |
| `changeTerrain` | `terrain` | la stessa area prende la morfologia e perde le Macerie; vuole prima un `destroyInRadius` |
| `discover` | `discovery` | alla partenza la colonia fa la scoperta, se non l'ha già, con il fatto `discovery` (la Tempesta elettromagnetica dà Scariche Elettrostatiche) |
| `kill` | `people` (numero o intervallo) | persone a caso fra coloni e cloni |
| `disease` | `contagion`, `alien` | a ogni turno ogni colono sano si ammala con probabilità `contagion`, dimezzata da ogni edificio attivo con `slowsEpidemic`; i cloni sono immuni; con `alien` lo studio del Vaccino ferma il contagio. Alla fine, per altrettanti turni, la guarigione spontanea è doppia |
| `then` | `event` | alla fine avvia l'evento indicato |

Un evento con un bersaglio (`destroyInRadius`) parte solo se ce n'è uno possibile.

## Selettori

Campi facoltativi, validi tutti insieme: `building`, `layer`, `staffed`, `consumes`, `produces`, `category`, `state` (`built`, `active`, `stopped`: dal lavoro dell'ultimo turno); per le risorse `resource`. Si scelgono solo edifici completati. La stessa forma vale per la misura `buildings` degli obiettivi.

## Rischio

Gli edifici possono dichiarare `"risk"` (1 se non indicato). Per gli eventi istantanei con un bersaglio scelto fra gli edifici:

- probabilità per turno = probabilità dell'evento × somma del rischio degli edifici selezionati (al massimo 100%);
- il bersaglio si sceglie in proporzione al rischio.

| Reattori (Fusione al 2%) | Rischio totale | Probabilità |
|---|---|---|
| 1 Tokamak (1) | 1 | 2% |
| 2 Tokamak | 2 | 4% |
| 1 Tokamak avanzato (0.3) | 0.3 | 0.6% |

Un edificio ha un solo rischio, che vale per tutti gli eventi che lo prendono di mira. Negli eventi che colpiscono tutti gli edifici di un selettore il rischio non conta.

## Chi abilita gli eventi

Gli eventi standard valgono dove la loro probabilità non è 0. Una missione li spegne tutti con `"events": false`; con `missionEvents` (`{ <id>: evento }`) ne aggiunge di propri, o sostituisce uno standard con lo stesso id (con probabilità 0 lo spegne). Nella partita libera il giocatore accende o spegne tutti gli eventi standard insieme. Un Nido alieno conosciuto è contenuto se sulla sua casella c'è un edificio.

Gli eventi di `data/events.json` e quelli delle missioni si controllano al caricamento (`core/events/validate.js`): forma, elenco chiuso degli effetti con i loro campi, selettori, modificatori, condizioni come gli obiettivi.

## Resoconto

Inizio, effetti di ogni turno e fine di un evento sono fatti del resoconto del turno; musica del pericolo e avvisi li leggono da lì:

| Fatto | Campi |
|---|---|
| `eventStarted` | `event`, `turns` |
| `eventHappened` | `event` (un istantaneo, al posto di `eventStarted`) |
| `eventEnded` | `event` (solo i duraturi) |
| `buildingsStopped` | `event`, `count` |
| `eventDamage` | `event`, `count` (edifici colpiti) |
| `buildingDestroyed` | `building`, `item` |
| `peopleInfected` | `event`, `count` |
| `peopleKilled` | `event`, `count` |
| `terrainChanged` | `event`, `layer`, `area` |

Lo stato sta in `state.events` = `{ active, happened, recovery }`: gli eventi in corso con turni rimasti, intensità e ciò che hanno scelto alla partenza; gli id di quelli già partiti (per `once`); i turni di guarigione facile dopo un'epidemia.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `activeEventsStep(state, context)` | | passo del turno: gli effetti degli eventi in corso |
| `newEventsStep(state, context)` | | passo del turno: gli eventi che partono, con effetto dal turno dopo |
| `environment(state, modifier)` | il valore attuale, 0-100 | tipo di pianeta, pianeta, sito, missione ed eventi insieme; `core/events/environment.js` |
| `baseEnvironment(data, mission)` | i modificatori di partenza | |
| `productionFactor(state, data, item)` | il fattore della produzione dell'edificio | 1 senza `environment` |
| `eventsOf(data, mission)` | gli eventi della missione | standard (se accesi) e `missionEvents` |
| `eventsStatus(state, data, mission)` | `{ active: [{ event, turnsLeft }], countdowns: [{ event, turns }] }` | per l'interfaccia (`Game.getEvents`) |
| `stoppedByEvents(state)` | gli id degli edifici fermati | lo legge il Lavoro |
| `recoveryFactor(state)` | 2 dopo un'epidemia, altrimenti 1 | lo legge la Popolazione |
| `checkEvent(where, event, data, events, report)` | | `core/events/validate.js` |

Gli effetti sono una tabella interna (`core/events/effects.js`), nome → `{ start, apply, end }`. I selettori li risolve `selectBuildings` ([map.md](map.md)).
