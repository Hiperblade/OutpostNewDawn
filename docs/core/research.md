# core/research

Decisioni di progettazione per studi, conoscenza e coda di ricerca; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Conoscenza

La conoscenza della colonia sono due elenchi: **studi completati** e **scoperte**. Non esistono più teorie e tecnologie.

- Uno studio completato sblocca edifici e produzioni ed è requisito di altri studi.
- Le scoperte si memorizzano quando accadono (risorsa vista per la prima volta, Nido alieno trovato, voce del carico, conoscenze date all'atterraggio).

## `data/studies.json`

I valori numerici degli esempi sono indicativi.

```json
{
  "chemistry": {
    "image": "Chemistry.png",
    "points": 56,
    "costPerPoint": { "researchAuto": 1 },
    "requires": { "studies": ["metallurgy", "mineralogy"], "discoveries": [] },
    "unlocks": { "buildings": ["chemicalFactory", "goodsFactory"], "recipes": [] }
  }
}
```

- I punti sono ricalcolati da OutpostTLH, dove c'era l'unità di ricerca generica: punti = turni che lo studio durava con un laboratorio base di ogni tipo richiesto × punti al turno che quel laboratorio dà con il costo per punto. Il costo per punto è quello delle vecchie strutture di ricerca. Fa eccezione Controllo sociale, portato a 20 turni (prima un solo HotLab non bastava). Le durate si aggiusteranno giocando.
- `costPerPoint` è obbligatorio e non vuoto: uno studio senza costo si completerebbe gratis.
- `image`, facoltativo, è l'illustrazione dello studio in `images/illustrations/`, presa da OutpostTLH; gli studi che lì non l'avevano (quelli di base, Contenimento della biomassa aliena, Terraformazione avanzata) non ne hanno.
- `data/discoveries.json` elenca gli id delle scoperte; i testi stanno in `data/texts/it/`. Ogni scoperta deve arrivare da qualche parte: la `discovery` di una risorsa, una voce del carico (`data/cargo.json`) o l'effetto `discover` di un evento; altrimenti il caricamento si ferma.

## `data/recipes.json`

```json
{
  "goods": { "image": "Goods.png", "points": 1, "costPerPoint": { "labor": 1, "standardUnit": 1, "goodsUnit": 10 }, "result": { "goods": 10, "fusionWaste": 3 } }
}
```

Nessun requisito proprio: la sblocca uno studio. `costPerPoint` è obbligatorio e non vuoto, come per gli studi: una ricetta senza costo produrrebbe pezzi senza fine. `image` è facoltativa, un'illustrazione di `images/illustrations/`. Il primo materiale di `result` è il prodotto: il pannello ne mostra la quantità posseduta.

## Studi di base

Ogni edificio e ogni ricetta li sblocca uno studio, anche quelli disponibili dall'atterraggio: li sbloccano gli **studi di base**, completati a inizio partita se la missione non dice altro. Il Modulo d'Atterraggio è l'unica eccezione (`"alwaysAvailable": true`): è sempre disponibile e non si può rimuovere. Prima dell'atterraggio si piazza solo lui.

`"startState"` è lo stato iniziale predefinito di uno studio: `completed`, `available` (se manca) o `removed`. Uno studio `removed` di base, come la Trivellazione profonda, sostituisce i vecchi edifici a inclusione: la missione lo rimette disponibile.

| Studio di base | Stato | Requisiti | Sblocca |
|---|---|---|---|
| Ingegneria | completato | | niente: raccoglie gli studi di ingegneria nell'albero |
| Ingegneria civile | completato | Ingegneria | condotti e condotti verticali, Centro di manutenzione |
| Ingegneria elettrica | completato | Ingegneria | Condensatore, Impianto a Microonde |
| Ingegneria gestionale | completato | Ingegneria | Magazzino |
| Gestione scorie pericolose | completato | Ingegneria gestionale | Trattamento scarti |
| Gestione scorie radioattive | disponibile | Ingegneria gestionale, scoperta del radioattivo | Area di Stoccaggio |
| Robotica di base | completato | Ingegneria | Rimessa, Comando robotico, ricette dei 5 robot |
| Supporto vitale | completato | | Controllo ambientale, Agricupola, Residenze |
| Istruzione | completato | | Scuola, Università |
| Ricerca di base | completato | | AutoLab, HotLab, Lab, DeepLab |
| Industria di base | completato | Ingegneria | Fonderia, Industria |
| Trivellazione profonda | rimosso | Ingegneria | Trivella |

Gli studi senza altri requisiti stanno sotto uno studio di base affine, per tenere ordinato l'albero; poiché questi sono completati a inizio partita il gioco non cambia, ma se una missione rimuove uno studio di base anche i suoi figli diventano irraggiungibili: Elettricità statica ed Energia geotermica sotto Ingegneria elettrica, Metallurgia e Mineralogia sotto Industria di base, Fisica e Informatica sotto Ricerca di base, Idroponica e Medicina sotto Supporto vitale, Scienze umane sotto Istruzione.

Satelliti e componenti della navicella (edifici della mappa orbitale) li sblocca lo stesso studio della loro ricetta.

`createGame` scrive in `state.studies.completed` gli studi con `startState: "completed"`, e il piazzamento accetta gli edifici che sbloccano. Le voci del carico che hanno l'id di una scoperta (Capsule Criogeniche, Unità genetiche) diventano scoperte all'atterraggio, quando il carico arriva (fatto `discovery`).

## Unità di ricerca

Ogni laboratorio produce unità di ricerca del suo tipo (superficie, sottosuolo, profondità, automatica, medica, avanzate). Il tipo richiesto da uno studio decide quali laboratori lo fanno avanzare.

| Laboratorio | Unità a turno |
|---|---|
| base (HotLab, Lab, DeepLab) | 4 del suo strato |
| avanzato (HotLabAdv, LabAdv, DeepLabAdv) | 8 del suo strato + 2 avanzate del suo strato |
| AutoLab | 2 automatiche |
| Centro di ricerca medico | 4 mediche + 2 di superficie |
| Centro di comando | 4 di elaborazione (studi delle scoperte all'atterraggio) |
| Mainframe | 4 di calcolo |

## Stato iniziale nella missione

Per ogni studio la missione può scegliere lo stato iniziale: completato, disponibile (il valore normale se lo studio non ha `startState`) o rimosso. Uno studio rimosso non si può studiare e rende irraggiungibili quelli che lo richiedono. La missione può anche rimuovere singoli edifici e ricette, qualunque sia lo stato del loro studio.

Nel file: `studies: { <studio>: "completed" | "available" | "removed" }` e `excluded: { buildings: [...], recipes: [...] }`. `createGame` li scrive nello stato (`completed`, `removed`, `excluded`), così il gioco non rilegge la missione: una voce rimossa non è mai disponibile, nemmeno se è sempre disponibile o se la sblocca uno studio completato. I salvataggi della versione 2 li prendono dalla loro missione.

## Coda di ricerca

Lo stato è `state.studies` = `{ completed, removed, excluded, queue, progress }`: gli studi completati e rimossi, gli edifici e le ricette rimossi dalla missione, la coda in ordine e i punti fatti di ogni studio cominciato. I punti restano anche se lo studio esce dalla coda: rimesso in coda, riparte da lì.

- Si mette in coda (in fondo) solo uno studio disponibile: requisiti completati e scoperte fatte, non completato né rimosso.
- La coda si riordina con un nuovo ordine degli stessi studi.
- Un laboratorio sta a riposo se nessuno studio in coda chiede, nel costo per punto, un'unità che produce.
- Per ora la coda non ha precedenza: avanza alla fine del passaggio del lavoro, dopo tutti gli edifici, con le unità prodotte nel turno. La precedenza delle code arriverà con il suo ticket.
- Uno studio finito diventa completato, esce dalla coda (fatto `studyCompleted`) e i suoi sblocchi valgono dal turno dopo; le unità avanzate passano agli studi successivi nello stesso turno.

## Avanzamento

A ogni turno gli studi in coda avanzano in ordine, ciascuno di tanti punti quante volte riesce a pagare il costo per punto con le unità rimaste, senza limite per turno. La coda di produzione funziona allo stesso modo, con la manodopera dentro il costo per punto.

Esempio: laboratori che producono 3 unità di superficie e 5 di sottosuolo.

| Studio | Costo per punto | Avanza | Restano S / U |
|---|---|---|---|
| 1 | 1 S + 2 U | 2 | 1 / 1 |
| 2 | 1 U | 1 | 1 / 0 |
| 3 | 1 S | 1 | 0 / 0 |

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `initialStudies(data, mission)` | `{ completed, removed, excluded, queue, progress }` | gli studi di inizio partita, con lo stato iniziale della missione prima di quello dei dati |
| `startStatuses(data, mission)` | `{ <studio>: completed / available / removed / unreachable }` | per l'editor: `unreachable` se richiede, anche attraverso altri studi, uno studio rimosso |
| `isAvailable(state, data, kind, id)` | sì/no | sempre disponibile o sbloccata, e non rimossa dalla missione |
| `studyStatus(state, data, study)` | `completed`, `available`, `locked` o `removed` | `locked`: requisiti mancanti; uno studio in coda è `available` |
| `checkEnqueue` / `enqueue`, `checkDequeue` / `dequeue` | | i comandi della coda; motivi `unknownStudy`, `studyNotAvailable`, `alreadyQueued`, `notQueued`. Il riordino è comune alle due code, in `core/production/queues.js` |
| `studiesProgress(state, data, report)` | `[{ id, status, progress, points, costPerPoint, advance, turnsLeft, missing }]` | gli studi come li vede il giocatore: `status` "queued" per quelli in coda; `advance` e `turnsLeft` dal turno di `report`; `missing` ciò che manca per un punto (`missingFor` di `core/production/facilities.js`), solo per gli studi disponibili o in coda |
| `researchDemand(state, data)` | insieme di unità | le unità chieste dagli studi in coda: chi le produce non sta a riposo |
| `advanceResearch(state, data, addFact)` | `{ advanced, used }` | l'avanzamento del turno: i punti di ogni studio in coda e le unità usate; il resoconto lo ha in `research` |
| `completeStudy(state, study)` | | completa uno studio, fuori dalla coda e senza avanzamento: lo usano la coda e i punti di interesse esplorati |
| `facilitiesSummary(state, data, report, "research", used)` | `{ units, buildings }` | in `core/production/facilities.js`: il riepilogo dei laboratori per unità di ricerca (prodotte e usate) e per tipo di edificio (attivi, fermi, a riposo) |
| `isUnlocked(state, data, kind, id)` | sì/no | `kind` è `building` o `recipe`; uno studio completato la sblocca. Le rimozioni della missione arrivano con il loro ticket |
| `addDiscovery(state, id)` | se la scoperta è nuova | le scoperte stanno in `state.discoveries`, in ordine di arrivo |

L'avanzamento della coda sta in `workStep` ([production.md](production.md)), dopo gli edifici.
