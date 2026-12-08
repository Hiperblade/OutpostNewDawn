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
    "orbitObservation": { "ring": 9,  "slots": 3 }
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

- `orbits`: gli anelli intorno al pianeta, dal più vicino al più lontano. Il core distribuisce i posti di ogni anello alla creazione, con il seme del sito. Una missione può cambiare il numero di posti; senza missione vale il tipo di pianeta, poi questo file. Chi crea una missione può anche disegnare i posti a mano.
- `groups`: posti in coordinate **assolute** della mappa orbitale, chiusi finché un edificio non li apre. Sono dati della mappa, non dell'edificio: così `deploys` resta relativo all'edificio e un edificio sul sito non ha bisogno di sapere dove sta qualcosa in orbita.

## Lo Scalo orbitale

Lo Spazioporto dichiara il gruppo che apre:

```json
"lifecycle": { "deploys": [], "revealsNearTiles": 0, "opensSlots": "orbitalDock" }
```

- Al completamento del primo Spazioporto i posti del gruppo si aprono: compaiono sulla mappa e si possono usare. Gli altri Spazioporti non aggiungono niente.
- Se lo Spazioporto viene distrutto, i posti restano aperti e i componenti già in orbita restano dove sono.

## Lancio

- Ogni Silos di Lancio attivo produce un lancio a turno, un flusso come le unità di controllo.
- Lanciare vuol dire piazzare con `place(item, tile)`: satelliti e componenti hanno `placement.map: "orbit"`, quindi non serve lo strato. Il piazzamento consuma l'oggetto dalla Rimessa, il propellente e un lancio.
- Il Modulo d'Atterraggio Automatizzato si piazza allo stesso modo, ma sul sito.
- Gli edifici che si piazzano così dichiarano `"launch": true` in `placement`.

## Satelliti

| Satellite | Orbita | Vita (turni) | Effetto |
|---|---|---|---|
| Microonde | `orbitMicrowave` | 100 | fornisce energia a un Impianto a Microonde attivo |
| Minerario, Minerario avanzato | `orbitObservation` | 80 | rileva giacimenti |
| Termico avanzato | `orbitObservation` | 80 | rileva fumarole |

- Cinque turni prima della fine compare un avviso nel resoconto.
- A fine vita il satellite sparisce. La risorsa segnaposto resta, quindi il posto si riusa con un nuovo lancio.
- Un Impianto a Microonde prende un satellite solo se lavora.
- I satelliti del carico iniziale sono in orbita dall'inizio della partita (turno 0, prima dell'atterraggio): un Satellite Minerario fa già vedere metallo e minerali, da cui si calcolano le zone di atterraggio consigliate.

## La navicella

- **Componenti:** lo Spazioporto produce scafo e motori. Il carburante è una ricetta che usa il propellente. Ogni componente si lancia sul suo posto dello Scalo orbitale.
- **`launchShip()`:** è valido solo se tutti i posti del gruppo sono pieni. È istantaneo: i posti si svuotano e la misura `shipsLaunched` sale di uno.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `orbitStep(state, context)` | | passo del turno: vita dei satelliti, avvisi di scadenza, lanci dei Silos |
| `freeSlots(state, orbit)` | i posti liberi di un'orbita o di un gruppo | |
| `openSlots(state, group)` | | al completamento del primo Spazioporto |
| `launchShip(state)` | `ok` oppure `{ reason, data }` | il comando `launchShip()` della Partita |
