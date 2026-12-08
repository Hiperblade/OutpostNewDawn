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
    "points": 56,
    "costPerPoint": { "researchAuto": 1 },
    "requires": { "studies": ["metallurgy", "mineralogy"], "discoveries": [] },
    "unlocks": { "buildings": ["chemicalFactory", "goodsFactory"], "recipes": [] }
  }
}
```

- I punti sono ricalcolati da OutpostTLH, dove c'era l'unità di ricerca generica: punti = turni che lo studio durava con un laboratorio base di ogni tipo richiesto × punti al turno che quel laboratorio dà con il costo per punto. Il costo per punto è quello delle vecchie strutture di ricerca. Fa eccezione Controllo sociale, portato a 20 turni (prima un solo HotLab non bastava). Le durate si aggiusteranno giocando.
- `data/discoveries.json` elenca gli id delle scoperte; i testi stanno in `data/texts/it/`.

## `data/recipes.json`

```json
{
  "goods": { "points": 4, "costPerPoint": { "labor": 1, "goodsUnit": 3 }, "result": { "goods": 10, "fusionWaste": 3 } }
}
```

Nessun requisito proprio: la sblocca uno studio.

## Studi di base

Ogni edificio e ogni ricetta li sblocca uno studio, anche quelli disponibili dall'atterraggio: li sbloccano gli **studi di base**, completati a inizio partita se la missione non dice altro. Il Modulo d'Atterraggio è l'unica eccezione (`"alwaysAvailable": true`): è sempre disponibile e non si può rimuovere. Prima dell'atterraggio si piazza solo lui.

`"startState"` è lo stato iniziale predefinito di uno studio: `completed`, `available` (se manca) o `removed`. Uno studio `removed` di base, come la Trivellazione profonda, sostituisce i vecchi edifici a inclusione: la missione lo rimette disponibile.

| Studio di base | Stato | Requisiti | Sblocca |
|---|---|---|---|
| Ingegneria civile | completato | | condotti e condotti verticali, Centro di manutenzione |
| Ingegneria elettrica | completato | | Condensatore, Impianto a Microonde |
| Ingegneria gestionale | completato | | Magazzino |
| Gestione scorie pericolose | completato | Ingegneria gestionale | Trattamento scarti |
| Gestione scorie radioattive | disponibile | Ingegneria gestionale, scoperta del radioattivo | Area di Stoccaggio |
| Robotica di base | completato | | Rimessa, Comando robotico, ricette dei 5 robot |
| Supporto vitale | completato | | Controllo ambientale, Agricupola, Residenze |
| Istruzione | completato | | Scuola, Università |
| Ricerca di base | completato | | AutoLab, HotLab, Lab, DeepLab |
| Industria di base | completato | | Fonderia, Industria |
| Trivellazione profonda | rimosso | | Trivella |

Satelliti e componenti della navicella (edifici della mappa orbitale) li sblocca lo stesso studio della loro ricetta.

Finché non c'è la coda di ricerca, `createGame` scrive in `state.studies.completed` gli studi con `startState: "completed"`, e il piazzamento accetta gli edifici che sbloccano.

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
| `studyStatus(state, study)` | `completed`, `available`, `locked` o `removed` | `locked`: requisiti mancanti |
| `isUnlocked(state, data, kind, id)` | sì/no | `kind` è `building` o `recipe`; uno studio completato la sblocca. Le rimozioni della missione arrivano con il loro ticket |
| `addDiscovery(state, id)` | se la scoperta è nuova | le scoperte stanno in `state.discoveries`, in ordine di arrivo |

L'avanzamento della coda sta in `workStep` ([production.md](production.md)).
