# core/events

Decisioni di progettazione su eventi, inneschi e modificatori ambientali; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura; i numeri sono indicativi.

## Modificatori ambientali

Valori da 0 a 100, 50 normale: attività vulcanica, attività sismica, ionosfera, troposfera, criosfera, biosfera. Il tipo di pianeta dà i valori predefiniti; pianeta, sito e missione possono cambiarli. Agiscono con il fattore valore / 50 su:

- l'abbondanza delle risorse legate (fumarole ← attività vulcanica, Nidi alieni ← biosfera); le altre risorse usano i numeri di abbondanza del tipo di pianeta;
- la probabilità degli eventi che lo dichiarano;
- la produzione degli edifici che dichiarano `"environment": "<modificatore>"`. È un fattore a parte dal rendimento, quindi può superare il normale.

Un evento cambia un modificatore per la sua durata; non nomina mai un edificio.

## `data/events.json`

```json
{
  "solarFlare": {
    "duration": 5,
    "trigger": { "probability": 1, "once": true,
                 "conditions": [{ "measure": "turn", "compare": "atLeast", "value": 250, "visible": true }] },
    "effects": [{ "effect": "modifyEnvironment", "modifier": "ionosphere", "value": 0 }]
  },
  "earthquake": {
    "duration": [1, 3], "intensity": [1, 3],
    "trigger": { "probability": 0.01, "scaledBy": "seismicActivity",
                 "conditions": [{ "measure": "turn", "compare": "atLeast", "value": 30 }] },
    "effects": [{ "effect": "damageBuildings", "layers": ["surface", "underground", "deep"], "damage": 50, "destroyChance": 0.02 }]
  },
  "meltdown": {
    "duration": 0,
    "trigger": { "probability": 0.02,
                 "conditions": [{ "measure": "buildings", "params": { "consumes": "radioactiveBar" }, "compare": "atLeast", "value": 1 }] },
    "effects": [{ "effect": "destroyInRadius", "target": { "consumes": "radioactiveBar" }, "radius": 3 }]
  }
}
```

- `duration`: turni (o intervallo), 0 = istantaneo. Un evento duraturo non riparte mentre è in corso.
- `trigger`: probabilità per turno, eventualmente `scaledBy` un modificatore, valida finché tutte le `conditions` sono vere. Le condizioni usano le misure degli obiettivi; `visible` le mostra come conto alla rovescia. `once`: al massimo una volta per partita.
- Misure nuove per le condizioni: `discovery`, `wellbeing`, `happiness`, `uncontainedNests`.

## Effetti

| Effetto | Parametri |
|---|---|
| `modifyEnvironment` | modificatore, nuovo valore o variazione |
| `damageBuildings` | strati, danno per turno, probabilità di distruzione |
| `stopBuildings` | selettore (per esempio `{ "layer": "deep" }`, `{ "staffed": true }`), quota |
| `destroyInRadius` | bersaglio (selettore di edifici o risorse, scelto a caso), raggio |
| `changeTerrain` | stessa area, nuova morfologia |
| `kill` | numero di persone |
| `disease` | contagio; gli edifici con `slowsEpidemic` lo rallentano |
| `then` | evento da avviare alla fine |

## Selettori

Campi facoltativi, validi tutti insieme: `building` (solo negli obiettivi delle missioni), `layer`, `staffed`, `consumes`, `produces`, `category`; per le risorse `resource`. La stessa forma vale per la misura `buildings` degli obiettivi.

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

Gli eventi standard valgono dove la loro probabilità non è 0. Una missione può spegnerli, cambiarne i parametri o aggiungerne di propri; nella partita libera il giocatore accende o spegne tutti gli eventi standard insieme. Un Nido alieno è contenuto se sulla sua casella c'è un edificio.

## Resoconto

Inizio, effetti di ogni turno e fine di un evento sono fatti del resoconto del turno; musica del pericolo e avvisi li leggono da lì.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `activeEventsStep(state, context)` | | passo del turno: gli effetti degli eventi in corso |
| `newEventsStep(state, context)` | | passo del turno: gli eventi che partono, con effetto dal turno dopo |
| `environment(state, modifier)` | il valore attuale, 0-100 | tipo di pianeta, pianeta, sito, missione ed eventi insieme |

Gli effetti sono una tabella interna, nome → funzione. I selettori li risolve `selectBuildings` ([map.md](map.md)).
