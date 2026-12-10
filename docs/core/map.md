# core/map, core/buildings e core/robots

Decisioni di progettazione; i termini sono nel [glossario](../../GLOSSARY.md), i formati in [docs/data](../data). Prima stesura.

## core/map

Possiede il sito della partita: caselle dei tre strati, spianatura, caselle rivelate, risorse ed edifici piazzati. Il generatore del sito (seme più parametri, regole dei siti giocabili) è descritto in [sites.md](../data/sites.md).

- **Creazione**: dal file del sito (o dal seme) e dall'abbondanza del tipo di pianeta si decidono subito i tre strati e tutte le risorse. Nulla si estrae a caso durante la partita.
- **Piazzamento**: un solo controllo, usato sia per l'anteprima sia per il comando, che restituisce `ok` oppure `{ reason, data }`. Controlla:
  - punto di piazzamento: la risorsa richiesta (`requires`) è lì;
  - ogni parte: dentro il sito, casella rivelata, nessun edificio né risorsa nel suo strato. Le parti sotto lo strato più alto possono stare su caselle nascoste e non spianate;
  - parti nello strato più alto: casella spianata, se `levelGround` (vero se non indicato);
  - nessuna parte su una casella inaccessibile;
  - a cantiere finito tutte le caselle dell'edificio diventano spianate (anche quelle di chi ha `levelGround: false`, come il Modulo d'Atterraggio e le miniere), e quelle sotto lo strato più alto rivelate, con le loro scoperte; demolito, l'edificio lascia terreno spianato;
  - per chi ha `deploys`: le stesse regole sulle caselle degli edifici dispiegati, tranne la spianatura: al completamento il dispiegamento spiana le loro caselle;
  - limite per colonia, costo di piazzamento; il lancio da un Silos, quando serve, lo controlla `core/orbit` ([orbit.md](orbit.md)).
  I motivi sono `unknownItem`, `notAvailable`, `wrongLayer`, `limit`, `missingMaterials` (dell'edificio) e `outsideSite`, `notRevealed`, `occupied`, `resource`, `missingResource`, `inaccessible`, `notLevelled` (di una casella, con `{ x, y, layer }`). `missingResource` dice che sul punto di piazzamento manca la risorsa richiesta (`requires`), con il suo tipo in `resource`; il punto di piazzamento con la risorsa richiesta non ha il motivo `resource`. Dopo l'atterraggio un edificio è disponibile se uno studio completato lo sblocca; prima, ogni altro edificio ha il motivo `notLanded`. Anche un robot al lavoro occupa la sua casella. Quali mostrare al giocatore lo decide l'interfaccia.
  Non si piazza mai ciò che è `deployedOnly`; ciò che è `alwaysAvailable` si piazza sempre.
- **Ciclo di vita dell'edificio**: piazzamento, completamento (`deploys`, `revealsNearTiles`), distruzione di tutte le parti insieme.
- **Macerie** (`core/map/debris.js`): un edificio distrutto (integrità a 0, eventi) lascia le Macerie su ogni sua parte, in `state.site.debris` come `{ building, x, y, layer }`. Occupano la casella (motivo `occupied`), non lavorano e non si riparano; le toglie una Ruspa con il comando `demolish`, una casella alla volta, e la casella torna spianata (fatto `debrisCleared` `{ x, y, layer, item }`). Un `changeTerrain` cancella le Macerie della sua area: resta il cratere. I salvataggi della versione 4 o prima si caricano senza Macerie (migrazione 4 → 5).
- **Rivelazione**: al completamento, `revealsNearTiles: r` rivela il quadrato di raggio `r` intorno alla parte più bassa, nel suo strato (il Condotto verticale, con `r` = 1, il 3×3). I fatti sono `tilesRevealed { building, layer, tiles }` e, per ogni tipo di risorsa visto per la prima volta, `discovery { id }` con il `discovery` della risorsa.
- **Giacimenti rilevati e conosciuti**: i rilevati sono quelli dei tipi che i satelliti in orbita rilevano, in tutti gli strati. Nel sottosuolo e in profondità le risorse sulle caselle rivelate sono conosciute; quelle di superficie vicine agli edifici arrivano con le miniere.
- **Condotti**: un edificio per strato; il core conosce solo i collegamenti, la forma la sceglie l'interfaccia.
  - Due edifici vicini nello stesso strato sono collegati se le loro porte (`network.ports`) si fronteggiano. Lati: nord = x+1, est = y+1, sud = x−1, ovest = y−1, come in OutpostTLH.
  - Una rete è attiva se contiene un Headquarter (`network.headquarter`), anche ancora cantiere. I cantieri conducono come gli edifici finiti: una linea di condotti si costruisce dalla rete in fuori.
  - Gli edifici indistruttibili non risultano mai scollegati.
  - Il collegamento non si salva: si ricalcola dallo stato.
- **Zone di atterraggio consigliate**: calcolate dalle risorse visibili.

## core/buildings

Le proprietà degli edifici piazzati, lette dai dati ([buildings.md](../data/buildings.md)): parti, stato (cantiere, attivo, fermo, a riposo, scollegato), capacità, danni. Il ciclo di vita lo guida `core/map`.

I selettori ([events.md](events.md)) si risolvono qui, con una sola funzione usata dagli effetti degli eventi e dalla misura `buildings` degli obiettivi.

## core/robots

I robot di cantiere al lavoro: tipo, casella, strato, avanzamento. Non sono edifici. Una fase del turno li fa avanzare tutti.

| Robot | Si mette su | Ogni turno | Finisce |
|---|---|---|---|
| Ruspa | casella non spianata, oppure un edificio o le Macerie (demolizione) | spianatura −1; un edificio sparisce; le Macerie spariscono e la casella torna spianata | a spianatura 0, o demolito l'edificio, o tolte le Macerie; torna disponibile |
| Scavatrice | casella rivelata e libera del sottosuolo o della profondità, con una vicina nascosta | rivela la prima vicina nascosta (N, NE, E, SE, S, SO, O, NO; nord x+1, est y+1) | quando non ne restano; torna disponibile |
| RoboMiner | giacimento conosciuto, con la miniera sbloccata da uno studio | apre subito il cantiere della miniera | si consuma |
| Robot Esploratore | punto di interesse non esplorato | parte dall'Headquarter collegato più vicino, viaggia in linea retta 2 caselle a turno (1 su terreno impervio o inaccessibile), esplora 3 turni, torna | al rientro, col contenuto del punto; torna disponibile |

La demolizione è un comando della Partita (`demolish`, o la Ruspa su un edificio): un cantiere si annulla subito, anche senza Ruspe libere, un edificio lo demolisce una Ruspa e intanto non lavora (motivo `demolishing`, stato "in demolizione"). Gli indistruttibili e il Modulo d'Atterraggio non si demoliscono. Non restituisce materiali.

Ogni robot al lavoro usa un'unità di controllo a turno, in ordine di invio: se non bastano, gli ultimi stanno fermi (fatto `robotsWaiting`). Un nuovo robot si manda solo se le unità del turno previsto superano i robot al lavoro. Il RoboMiner non resta al lavoro e non ne usa. I robot restano nelle scorte mentre lavorano, quindi tengono il loro posto in Rimessa. L'usura (il deterioramento dei robot) arriva con un suo ticket.

Le miniere (`placement.robot: "miner"`) si piazzano solo col RoboMiner: non sono nel selettore e `place` le rifiuta col motivo `needsRobot`. La parte sulla risorsa richiesta va bene anche su terreno inaccessibile, il pozzo sotto anche su una casella nascosta, come ogni parte sotto lo strato più alto.

I giacimenti di superficie diventano conosciuti alla chiusura del turno, quando sono entro `rules.knownDepositDistance` caselle da un edificio o un cantiere, e restano tali (`state.site.known`); ogni tipo mai visto è una scoperta. I punti di interesse (`rules.playableSite.pointsOfInterest` per sito, in superficie, più quelli della missione) si vedono sempre; il contenuto è quello del punto, se la missione glielo dà, altrimenti quello del tipo di pianeta (`pointOfInterestContent`), e lo stato ricorda quali sono esplorati (`state.site.explored`). Le risorse della missione con `known` sono conosciute da subito ([mission.md](mission.md), "Mappa della missione").

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

### core/map

| Funzione | Restituisce | Note |
|---|---|---|
| `generateSite(site, data, options)` | `{ seed, size, layers, resources, landing }` | [sites.md](../data/sites.md) |
| `checkPlayable(site, rules)` | `{ landing, metalNear, noResourceOnBorder }` | |
| `checkPlacement(state, data, item, tile, layer)` | `ok` oppure `{ reason, data }` | l'unico controllo, per anteprima e comando: il primo problema dell'edificio o di `previewPlacement` |
| `previewPlacement(state, data, item, tile, layer)` | `[{ x, y, layer, problem }]` | ogni casella dell'edificio e di quelli che dispiega, con il suo problema o `null` |
| `placeItem(state, data, item, tile, layer)` | l'edificio, il cantiere o il robot piazzato | dopo `checkPlacement`; paga il costo di piazzamento. Con `deliversCargo` scendono anche i RoboWorker del carico |
| `completeBuilding(state, data, building, addFact)` | | `deploys` (cantieri sulle caselle spianate), `delivers`, il carico con `deliversCargo`, poi `revealsNearTiles`, `opensSlots` (apre i posti del gruppo, [orbit.md](orbit.md)) |
| `revealTiles(state, center, radius, layer)` | le caselle rivelate ora, `[{ x, y }]` | il quadrato intorno a `center`, dentro il sito |
| `discoverResources(state, data, tiles, layer, addFact)` | | le scoperte delle risorse sulle caselle appena rivelate |
| `isRevealed(state, x, y, layer)` | sì/no | la superficie sempre |
| `detectedResources(state, data)` | `[{ type, layer, x, y }]` | i giacimenti rilevati dai satelliti, in tutti gli strati |
| `revealedResources(state)` | `[{ type, layer, x, y }]` | le risorse sulle caselle rivelate del sottosuolo e della profondità |
| `tileIndex(size, x, y)` / `tileKey(layer, x, y)` | l'indice della casella negli array di uno strato / la chiave della casella in uno strato | `core/map/tiles.js`: l'unico posto che sa come si indirizza una casella |
| `freeTileProblem(state, occupied, part, { hidden, requires })` | il problema di una casella comune a edifici e robot (fuori dal sito, nascosta, occupata, risorsa, `missingResource`), o `null` | `hidden`: la casella può essere nascosta; `requires`: la casella deve avere quella risorsa (la parte di sopra di chi ha `placement.requires`) |
| `buildingAt(state, data, tile, layer)` | l'edificio che ha una parte nella casella dello strato, o `undefined` | |
| `occupiedTiles(state, data)` | le chiavi delle caselle occupate da edifici e robot | |
| `landingProblem(state, data, item)` | `{ reason: "notLanded" }` per ciò che non atterra, prima dell'atterraggio; o `null` | |
| `buildableItems(state, data, layer)` | `[{ item, problem }]` | gli edifici sbloccati (o sempre disponibili) dello strato, in ordine di priorità, mai quelli dispiegati né quelli della mappa orbitale; `problem` è quello che non dipende dalle caselle, o `null` |
| `deploymentsOf(data, item, tile)` | `[{ building, tile }]` | gli edifici dispiegati da `item` in `tile` |
| `networkOf(state, data)` | `{ [id]: { connected, sides } }` | per ogni edificio con condotti: se è collegato a un Headquarter e i lati collegati, nell'ordine n, e, s, w |
| `morphology(leveling)` | `levelled`, `clear`, `rough`, `impervious` o `inaccessible` | la fascia di una spianatura (GLOSSARY.md) |
| `landingItem(state, data)` | `{ item, layer }` oppure `null` | prima dell'atterraggio, l'edificio sempre disponibile con `deliversCargo` |
| `landingZones(state, data)` | le zone consigliate, `{ rank, x, y, distance, metal, mineral, radioactive, fumarole }` | dai giacimenti rilevati; i valori in `rules.json`, `landingZones` |

### core/buildings

Finché il modulo non esiste, `partsOf` sta in `core/map/placement.js` e `damageBuilding` in `core/map/lifecycle.js`.

| Funzione | Restituisce |
|---|---|
| `selectBuildings(state, data, selector, work)` | gli edifici completati che rispettano il selettore ([events.md](events.md), "Selettori"); `work` è il lavoro dell'ultimo turno, per `state`; `core/buildings/select.js` |
| `partsOf(data, item, tile, layer)` | le caselle occupate dalle parti, `[{ x, y, layer, top }]`; `layer` è lo strato della parte più alta |
| `buildingStatus(building, work)` | `construction`, `active`, `stopped`, `idle`, `off` o `disconnected`, dal lavoro previsto dell'edificio (`work[id]` del resoconto, [production.md](production.md)); `core/buildings/status.js` |
| `checkPrecedence(state, id, value)` / `setPrecedence(state, id, value)` | la precedenza di un edificio o di un cantiere: il controllo (`ok` oppure i motivi `invalidPrecedence`, `unknownBuilding`) e il cambiamento; `core/buildings/controls.js` |
| `checkSwitch(state, id)` / `setSwitch(state, id, on)` | l'interruttore di un edificio: il controllo (`ok` oppure `unknownBuilding`) e il cambiamento; `core/buildings/controls.js` |
| `capacityOf(data, building)` | la capacità per spazio o per materiale |
| `damageBuilding(state, data, building, amount, addFact)` | se l'edificio è stato distrutto: a integrità 0 sparisce, tutte le parti insieme, con il fatto `buildingDestroyed`; un edificio indistruttibile non si danneggia |

### core/robots

| Funzione | Restituisce |
|---|---|
| `robotsStep(state, context)` | passo del turno: il lavoro dei robot, in ordine di invio, finché ci sono unità di controllo. Il resoconto ha in `robots` `{ controlUnits: { available, used }, waiting }`. Fatti: `tileLevelled`, `buildingDemolished`, `debrisCleared`, `tilesRevealed`, `discovery`, `pointExplored` `{ x, y, name?, text?, materials, studies }`, `robotsWaiting` `{ count }` |
| `availableRobots(state, type)` | quanti robot di quel tipo sono liberi: le scorte meno quelli al lavoro |
| `checkRobot(state, data, item, tile, layer, { controlUnits })` / `previewRobot` (stessi argomenti) / `placeRobot(state, data, item, tile, layer)` | il controllo e il comando per mettere al lavoro un robot, chiamati da `canPlace` e `place`; `controlUnits` sono le unità del turno previsto. Ogni robot è un modulo (`dozer.js`, `digger.js`, `miner.js`, `explorer.js`) con `check`, `place` e `work` |
| `demolitionProblem(state, data, building)` / `removeBuilding(state, building)` | `core/buildings/demolition.js`: se l'edificio si può demolire (`indestructible`, `alreadyDemolishing`) e la sua rimozione |
| `knownResources(state)` / `learnSurfaceDeposits(state, data, addFact)` | `core/map/reveal.js`: i giacimenti conosciuti; quelli di superficie vicini agli edifici diventano conosciuti |

Motivi dei robot: `notLanded`, `noRobots`, `noControlUnits`, quelli comuni delle caselle (fuori dal sito, nascosta, occupata, risorsa, inaccessibile) e quelli di ogni robot: `alreadyLevelled`, `indestructible`, `alreadyDemolishing` (Ruspa); `wrongLayer`, `nothingToReveal` (Scavatrice); `noDeposit`, `noMine` e quelli del piazzamento della miniera (RoboMiner); `wrongLayer`, `noPointOfInterest`, `alreadyExplored`, `noHeadquarter` (Esploratore).
