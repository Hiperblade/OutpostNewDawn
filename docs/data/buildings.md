# Dati degli edifici e delle risorse

Schema di `data/buildings.json` e `data/resources.json`. Le ragioni sono nella [ADR 0005](../adr/0005-edifici-come-dati-dichiarativi.md); i termini nel [glossario](../../GLOSSARY.md). Lo schema è una prima stesura e cambierà con la progettazione del core.

## Regole generali

- Solo dati, nessuna funzione. Ogni proprietà corrisponde a un comportamento del core.
- Il core controlla i dati quando li carica: proprietà sconosciute, parti sovrapposte e riferimenti a edifici, studi o risorse inesistenti sono errori. Un test verifica tutti i file in `data/`.
- Gli id sono in inglese camelCase (`commandCenter`). Nomi e descrizioni stanno in `data/texts/it/`, sotto lo stesso id.
- Le immagini sono nomi di file relativi alla cartella del loro tipo (`images/buildings/`, `images/resources/`).
- Lo sblocco di un edificio non sta qui: lo dichiara lo studio (`"unlocks": [...]`), perché un edificio può essere sbloccato in più modi.

## `data/buildings.json`

Un solo file con tutti gli edifici, condotti compresi.

```json
{
  "spacePort": {
    "category": "space",
    "priority": 340,
    "placement": {
      "layer": "surface",
      "parts": [
        { "dx": 0, "dy": 0,  "layer": 0, "image": "spaceport.png" },
        { "dx": 0, "dy": -1, "layer": 0, "image": "spaceport_w.png" },
        { "dx": 0, "dy": 0,  "layer": 1, "image": "spaceport_u.png" }
      ],
      "requires": null,
      "levelGround": true,
      "limit": 1,
      "cost": {},
      "launch": false
    },
    "construction": { "work": 16, "costPerTurn": { "ironBar": 2 }, "image": "site_surface.png" },
    "operation": { "staff": 5, "consumption": { "power": 200 }, "production": { "dockUnit": 4 } },
    "network": { "ports": "nesw", "headquarter": false },
    "lifecycle": { "deploys": [], "revealsNearTiles": 0 },
    "indestructible": false,
    "verticalPassage": false
  }
}
```

In cima:

| Campo | Significato |
|---|---|
| `category` | gruppo per il report e le schede |
| `priority` | numero, più basso viene prima; a intervalli di 10. Conta solo nei pari merito e nei casi circolari: l'ordine "chi produce prima di chi consuma" lo calcola il core |
| `indestructible` | edificio indistruttibile |
| `verticalPassage` | condotto verticale: cliccando una parte si passa allo strato dell'altra |
| `alwaysAvailable` | sempre disponibile, senza studio, e non si può rimuovere: solo il Modulo d'Atterraggio |
| `deployedOnly` | il giocatore non lo piazza: lo dispiega un altro edificio |
| `risk` | rischio per gli eventi con un bersaglio (1 se non indicato) |

`placement`: dove e come si piazza.

| Campo | Significato |
|---|---|
| `layer` | strato del punto di piazzamento |
| `parts` | almeno una. `dx`, `dy`: posizione rispetto al punto di piazzamento; `layer`: strati sotto quello del punto di piazzamento (0, 1, 2); `image`: vedi sotto |
| `requires` | tipo di risorsa che deve stare sul punto di piazzamento, anche per un edificio esteso; quella casella va bene anche su terreno inaccessibile |
| `robot` | il robot che piazza l'edificio, e solo lui: `"miner"` per le miniere, che il RoboMiner apre sul giacimento. Non è nel selettore degli edifici |
| `levelGround` | le parti nello strato più alto dell'edificio richiedono terreno spianato. Vale `true` se non indicato; `false` per i Moduli d'Atterraggio e le miniere, che si piazzano anche su terreno grezzo. A cantiere finito tutte le caselle dell'edificio diventano spianate, e quelle sotto lo strato più alto rivelate |
| `limit` | numero massimo nella colonia, costruiti o in cantiere (0 = nessun limite) |
| `cost` | materiali consumati una volta, al piazzamento |
| `launch` | si piazza consumando un lancio e il propellente (satelliti, componenti della navicella, Modulo d'Atterraggio Automatizzato) |
| `map` | `site` (predefinita) o `orbit`: la mappa dove si piazza |

Tutte le parti devono essere libere da ostacoli (altri edifici, risorse) nel proprio strato. Per un edificio con `deploys` il controllo copre anche le caselle degli edifici dispiegati.

`construction`: `work` in punti lavoro, `costPerTurn` (costo per turno di cantiere), `image` del cantiere.

`operation`: `production`, `consumption`, `waste`, `capacity` (per spazio, `storage`, `garage`, `radioactive`, o per un materiale senza `space`: la sua scorta interna), `disposal` (scarti smaltiti a turno), `staff`, `habitat` (l'habitat che serve a riempire d'aria l'edificio completato e collegato: 1 per i condotti, di solito 2 per un edificio con personale; vedi [population.md](../core/population.md)), `cures`, `environment` (modificatore ambientale che moltiplica la produzione), `slowsEpidemic`, `detects` (tipi di risorsa che diventano conosciuti finché lavora: satelliti di osservazione).

`arrivals`: `kind`, `size`, `work`, `workPerTurn` (punti accumulati a turno a pieno rendimento), `perPerson`; vedi [population.md](../core/population.md).

`network`: `ports` (lati collegati ai condotti: n, e, s, w; nord = x+1, est = y+1, sud = x−1, ovest = y−1), `headquarter`.

`lifecycle`: `deploys` (`[{ "building": "commandCenter", "dx": -1, "dy": -1 }]`), `revealsNearTiles` (raggio in caselle intorno alla parte più bassa, rivelate al completamento; 0 = nessuna, 1 = le 8 vicine), `delivers` (materiali consegnati al completamento), `deliversCargo` (consegna il carico iniziale: solo il Modulo d'Atterraggio), `lifetime` (turni di vita dopo il completamento: satelliti), `opensSlots` (gruppo di posti della mappa orbitale aperto al completamento, vedi [orbit.md](../core/orbit.md)). Le coordinate di `deploys` sono sempre relative all'edificio e sulla sua stessa mappa.

### Immagine di una parte

`image` è un nome di file oppure una tabella di varianti. La chiave sono i lati collegati, nell'ordine n, e, s, w; `default` è obbligatorio. Si usa la chiave esatta se esiste, altrimenti `default`. Il core ignora le immagini: la variante la sceglie l'interfaccia.

```json
"parts": [{ "dx": 0, "dy": 0, "layer": 0,
            "image": { "ns": "pipe_s_ns.png", "ew": "pipe_s_ew.png", "default": "pipe_s_nesw.png" } }]
```

Un condotto orizzontale è un solo edificio per strato; la sua forma dipende dai vicini collegati.

## `data/resources.json`

```json
{
  "metal":        { "category": "deposit",  "layer": "surface", "image": "metal.png", "color": "#22BBFF" },
  "fumarole":     { "category": "fumarole", "layer": "deep",    "image": "fumarole.png", "color": "#FF7722" },
  "pointOfInterest": { "category": "pointOfInterest", "layer": "surface",
                       "aspects": { "meteorite": "crater.png", "wreck": "wreck.png" } },
  "alienNest":    { "category": "nest",     "layer": "underground", "image": "nest.png" },
  "ancientReactor": { "category": "special", "layer": "underground", "image": "ancient_reactor.png" }
}
```

- `category`: `deposit`, `fumarole`, `pointOfInterest`, `nest`, `special`, `slot` (risorse segnaposto della mappa orbitale: `orbitMicrowave`, `miningSlot`, `thermalSlot`, `shipHullSlot`, `shipEngineSlot`, `shipFuelSlot`).
- `color`: il segnalatore sulla minimappa.
- I giacimenti sono inesauribili.
- L'abbondanza di ogni tipo su ogni tipo di pianeta sta nei dati dei pianeti, non qui.
- Le risorse speciali le piazza solo chi crea una missione, che sceglie per ciascuna se è visibile fin dall'inizio.
- Si memorizza solo ciò che non si può ricavare (punto di interesse esplorato, giacimento conosciuto); un Nido alieno è contenuto se sul suo punto c'è un edificio (la Struttura di contenimento lo richiede come risorsa).

## Interfaccia di core/data

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `loadData(read)` | i dati controllati | `read(path)` è l'adapter che legge un file JSON |
| `validateData(data)` | elenco di errori | |
| `unlockedBy(data, kind, id)` | gli studi che sbloccano un edificio (`building`) o una ricetta (`recipe`) | in `core/research/research.js`: indice inverso, per `showSteps` |
| `isAvailable(state, data, kind, id)` | se un edificio o una ricetta si può usare: sempre disponibile o sbloccato | in `core/research/research.js` |
| `producersOf(data, material)` | gli edifici e le ricette che lo producono, `{ kind, id }` | in `core/research/research.js`, per `showSteps` |
