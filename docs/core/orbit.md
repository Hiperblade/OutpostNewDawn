# Mappa orbitale e lanci

Decisioni di progettazione su mappa orbitale, satelliti, lanci e navicella; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura; i numeri sono indicativi.

## La mappa orbitale

- È la seconda mappa della partita. La griglia la gestisce `core/map`; satelliti, lanci, Scalo orbitale e navicella sono di `core/orbit`. La disegna la stessa vista isometrica del sito.
- Un solo strato. Il terreno è tutto stellato e libero: niente spianatura, niente caselle nascoste.
- Al centro c'è il pianeta. L'immagine viene dal suo tipo in `planets.json` e la sceglie l'interfaccia. Sulle caselle del pianeta non si piazza niente.
- Tutti i posti sono risorse segnaposto (categoria `slot`). Satelliti e componenti le richiedono con il solito `requires`.

## `data/orbit.json`

```json
{
  "size": { "x": 24, "y": 24 },
  "planetRadius": 4,
  "orbits": {
    "orbitMicrowave":   { "ring": 6,  "slots": 3 },
    "orbitObservation": { "ring": 9,  "fixed": ["miningSlot", "thermalSlot"] }
  },
  "groups": {
    "orbitalDock": {
      "slots": [
        { "type": "shipHullSlot",   "x": 20, "y": 3 },
        { "type": "shipEngineSlot", "x": 21, "y": 3 },
        { "type": "shipFuelSlot",   "x": 22, "y": 3 }
      ]
    }
  }
}
```

- `orbits`: gli anelli intorno al pianeta, dal più vicino al più lontano. Il core distribuisce i posti di ogni anello alla creazione, ad angoli regolari, con il seme del sito. Un'orbita ha un numero di posti (`slots`), tutti del tipo dell'orbita, oppure i suoi posti fissi (`fixed`), ognuno del suo tipo: l'orbita a microonde ha un numero di posti, che una missione può cambiare (senza missione vale il tipo di pianeta, poi questo file); l'orbita di osservazione ha il posto minerario (`miningSlot`) e il posto termico (`thermalSlot`), che non si cambiano (`orbitSlots` li rifiuta).
- `groups`: posti in coordinate **assolute** della mappa orbitale, chiusi finché un edificio non li apre. Sono dati della mappa, non dell'edificio: così `deploys` resta relativo all'edificio e un edificio sul sito non ha bisogno di sapere dove sta qualcosa in orbita.

## Lo Scalo orbitale

Lo Spazioporto dichiara il gruppo che apre:

```json
"lifecycle": { "deploys": [], "revealsNearTiles": 0, "opensSlots": "orbitalDock" }
```

- I posti dei gruppi sono creati con la mappa ma restano chiusi e non si vedono finché il gruppo non entra in `openGroups`. All'apertura c'è il fatto `slotsOpened { group }`; un salvataggio della versione 2 ha già aperti i gruppi degli edifici completati.
- Al completamento del primo Spazioporto i posti del gruppo si aprono: compaiono sulla mappa e si possono usare. Gli altri Spazioporti non aggiungono niente.
- Se lo Spazioporto viene distrutto, i posti restano aperti e i componenti già in orbita restano dove sono.

## Lancio

- Ogni Silos di Lancio attivo produce un lancio a turno, un flusso come le unità di controllo. I lanci disponibili sono quelli del turno previsto meno quelli già usati (`launchesUsed`, che il passo Orbite rimette a 0).
- La mappa orbitale si apre quando si completa il primo edificio che produce lanci, e resta aperta anche se il Silos viene distrutto. Prima i lanci in orbita hanno il motivo `orbitClosed`.
- Lanciare vuol dire piazzare con `place(item, tile)`: satelliti e componenti hanno `placement.map: "orbit"`, quindi non serve lo strato. Il piazzamento consuma subito l'oggetto (i satelliti dalla Rimessa, i componenti dal Magazzino), il propellente e un lancio; il satellite lavora dal turno che si gioca. Non ha cantiere né manutenzione.
- Come per le unità di controllo dei robot, i lanci si contano sul turno previsto: un lancio già fatto resta anche se poi il Silos smette di lavorare. Annullare il cantiere del Modulo d'Atterraggio Automatizzato non restituisce né il lancio né i materiali.
- Un anello sta fra il pianeta e il bordo della mappa, con al massimo due posti per casella di raggio (`checkOrbitData`, `checkOrbitSlots`). Il selettore mostra sempre i satelliti, i componenti della navicella solo con lo Scalo orbitale aperto.
- I motivi, in ordine: quelli dell'oggetto (disponibilità, `missingMaterials`), poi la casella (`outsideSite`; `wrongTile` sul pianeta o dove non c'è un posto aperto; `occupied`; `missingResource` se il posto è di un'altra orbita), poi `noLaunch`.
- Il Modulo d'Atterraggio Automatizzato si piazza allo stesso modo, ma sul sito.
- Gli edifici che si piazzano così dichiarano `"launch": true` in `placement`.

## Satelliti

| Satellite | Orbita | Vita (turni) | Effetto |
|---|---|---|---|
| Microonde | `orbitMicrowave` | 100 | fornisce energia a un Impianto a Microonde attivo |
| Minerario, Minerario avanzato | `orbitObservation`, posto minerario (`miningSlot`): uno dei due alla volta | 80 | rileva metallo e minerale; l'avanzato i giacimenti radioattivi |
| Termico avanzato | `orbitObservation`, posto termico (`thermalSlot`) | 80 | rileva fumarole |

- A ogni turno, nel passo Orbite, la vita residua (`turnsLeft`) scende di 1. Quando arriva a `rules.warnings.satelliteExpiryTurns` (5) c'è il fatto `satelliteExpiring { building, turns }`; a 0 il satellite sparisce con il fatto `satelliteExpired { building }`. Il posto si riusa con un nuovo lancio.
- Un Impianto a Microonde prende un satellite solo se lavora: ogni satellite produce un `microwaveBeam`, un flusso, e ogni Impianto che lavora ne consuma uno.
- I giacimenti rilevati si calcolano dai satelliti in orbita: quando un satellite scade, i suoi rilevamenti spariscono.
- Un satellite con una vita più corta dell'avviso lo riceve al primo turno. Nel Report un satellite è in scadenza (`expiring`) dall'avviso in poi.
- Un salvataggio della versione 2 mette i suoi satelliti su un posto della loro orbita con la vita piena: prima la vita non c'era. La mappa è aperta se c'è già un Silos completato.
- I satelliti del carico iniziale sono in orbita dall'inizio della partita (turno 0, prima dell'atterraggio), su un posto libero a caso della loro orbita; se i posti non bastano restano nel carico e arrivano in Rimessa. Un Satellite Minerario fa già vedere metallo e minerali, da cui si calcolano le zone di atterraggio consigliate.

## Lo stato

`state.orbit` = `{ slots, satellites, components, opened, openGroups, launchesUsed, nextId }`: i posti generati alla creazione (`{ type, x, y, orbit }` sugli anelli, con `type` l'orbita o il posto fisso, `{ type, x, y, group }` nei gruppi), i satelliti `{ id, building, x, y, turnsLeft }`, i componenti della navicella, se la mappa è aperta, i gruppi aperti, i lanci usati prima del turno. Dimensione, raggio del pianeta e anelli restano in `data/orbit.json`. I posti di un anello sono ad angoli regolari, con una rotazione presa dal seme del sito, arrotondati alla casella; le caselle a distanza `planetRadius` o meno dal centro sono del pianeta.

## La navicella

- **Componenti:** lo Spazioporto produce scafo e motori. Il carburante è una ricetta che usa il propellente, e anche lui le unità dello Spazioporto (`dockUnit`). Ogni componente si lancia sul suo posto dello Scalo orbitale.
- **In orbita:** i componenti lanciati stanno in `state.orbit.components` `{ id, building, x, y }`, senza vita né produzione. Un posto è occupato da un satellite o da un componente.
- **`launchShip()`:** è valido solo se un gruppo aperto ha tutti i posti pieni; altrimenti `dockClosed` (nessun gruppo aperto) o `shipIncomplete { missing }` (i tipi dei posti vuoti). È istantaneo: i posti si svuotano e la misura `shipsLaunched` sale di uno. Non usa un lancio. L'obiettivo Lancio della navicella si valuta come gli altri, alla fine del turno che segue.
- Con `showSteps` l'obiettivo mostra gli studi che portano allo Spazioporto (la misura dichiara `needs: { building: "spacePort" }`).

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `createOrbit(data, mission, seed)` | `state.orbit` senza satelliti | i posti delle orbite (missione, poi tipo di pianeta, poi `orbit.json`; i posti fissi sempre) e dei gruppi |
| `defaultOrbitSlots(data, planet)` | `{ <orbita>: numero }` | per l'editor: i posti delle orbite senza posti fissi, senza la missione |
| `putInOrbit(state, data, items, seed)` | gli oggetti senza posto | i satelliti del carico, o di un salvataggio vecchio |
| `checkLaunch(state, data, item, tile, launches)` | `ok` oppure `{ reason, data }` | `launches`: i lanci del turno previsto |
| `previewLaunch(state, data, item, tile, launches)` | la casella con il suo problema | |
| `launch(state, data, item, tile)` | | dopo checkLaunch |
| `launchProblem(state, launches)`, `useLaunch(state)` | | per gli edifici del sito con `launch` (il Modulo d'Atterraggio Automatizzato) |
| `orbitStep(state, context)` | | passo del turno: i lanci prodotti (`report.orbit.launches`), l'apertura della mappa, la vita dei satelliti |
| `orbitStatus(state, data, launches)` | la vista di `getOrbit()` | |
| `freeSlots(state, orbit)` | i posti liberi di un'orbita | |
| `ORBIT`, `isOrbital(data, item)`, `placementLayer(data, item)` | | in `core/orbit/orbital.js`: la mappa orbitale e dove si piazza un oggetto |
| `checkOrbitSlots(where, orbitSlots, data, report)` | | in `core/orbit/validate.js`, per missioni e tipi di pianeta |
| `openSlots(state, group, addFact)` | | da `completeBuilding`, per `opensSlots`; il fatto `slotsOpened` solo la prima volta |
| `groupsOpenedBy(state, data)` | i gruppi aperti dagli edifici completati | per la migrazione |
| `checkLaunchShip(state)` | `ok` oppure `{ reason, data }` | `dockClosed`, `shipIncomplete { missing }` |
| `launchShip(state)` | | il comando `launchShip()` della Partita, dopo checkLaunchShip |
| `checkOrbitalBuildings(data, report)` | | in `core/orbit/validate.js`: `opensSlots` e `requires` degli oggetti orbitali |

## Salvataggi

La versione 4 ha i posti fissi: la migrazione 3 → 4 toglie i posti vecchi dell'orbita di osservazione, mette il posto minerario e il posto termico e ci sposta i satelliti con la vita che gli resta; quelli che non entrano (per esempio il secondo minerario) vanno in Rimessa, e la missione non cambia più il numero di quei posti.
