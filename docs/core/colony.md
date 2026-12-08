# core/colony

Decisioni di progettazione per i materiali e gli spazi in cui stanno; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## `data/materials.json`

```json
{
  "food":        { "category": "raw" },
  "ironBar":     { "category": "intermediate" },
  "mediKit":     { "category": "product",   "space": "storage" },
  "fusionWaste": { "category": "waste",     "space": "storage" },
  "dozer":       { "category": "robot",     "space": "garage" },
  "radioactiveBar": { "category": "product", "space": "radioactive" },
  "power":       { "category": "flow",      "flow": true },
  "controlUnit": { "category": "flow",      "flow": true }
}
```

- `space`: `storage` (Magazzino), `garage` (Rimesse), `radioactive` (Aree di Stoccaggio). Senza `space` il materiale usa la scorta interna degli edifici.
- `flow`: si produce e si consuma nello stesso turno, non si conserva mai.
- L'energia (`power`) non è un flusso: si conserva come gli altri materiali, ma solo nella capacità dei Condensatori.
- Satelliti e Moduli d'Atterraggio Automatizzati prodotti stanno nelle Rimesse fino al lancio.
- Nomi in `data/texts/it/`.

## Il conto del turno

- Durante il turno si registrano produzione e consumo; disponibile = conservato + prodotto − consumato.
- A fine turno l'eccedenza del turno (le scorte di fine turno meno quelle di inizio turno e meno ciò che è arrivato) si conserva fino alla capacità libera dello spazio o della scorta interna; il resto va perso e finisce nel resoconto del turno (fatto `materialsLost`). Ciò che era già conservato non si perde mai, anche oltre la capacità; ciò che arriva senza essere prodotto (il carico, `delivers`) non è eccedenza. È la regola di OutpostTLH: altrimenti il carico andrebbe perso all'atterraggio, quando il Modulo Cargo è ancora un cantiere.
- In uno spazio la capacità libera si divide fra i suoi materiali nell'ordine di `data/materials.json`.
- I minerali grezzi non hanno `space`: stanno nella scorta interna di miniere e trivelle, come cibo e semilavorati. Una capacità per un materiale che sta in uno spazio è un errore dei dati: va data allo spazio.
- I flussi ripartono da zero a ogni turno.
- La capacità viene dal campo `capacity` degli edifici (per spazio o per materiale) e conta da quando l'edificio è completato finché esiste, anche se è fermo o a riposo.
- Gli altri moduli chiedono solo "c'è / prendi / metti" (`available`, `take`, `put`), senza sapere dove sta il materiale.

## Robot e Rimesse

- Un robot occupa il suo posto in Rimessa anche mentre lavora e lo libera solo quando va fuori uso o si consuma (RoboMiner). Mandarlo al lavoro non cambia lo spazio.
- Ogni robot al lavoro usa un'unità di controllo a ogni turno.
- Un satellite libera il posto quando viene lanciato.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `available(state, material)` | conservato + prodotto − consumato | |
| `take(state, material, amount)` | quanto ha preso davvero | mai più del disponibile |
| `put(state, material, amount)` | | nel turno; il limite di capacità vale alla chiusura |
| `capacity(state, data, key)` | la capacità di uno spazio o della scorta interna di un materiale | la somma di `operation.capacity[key]` degli edifici completati, anche fermi o spenti |
| `spaceOf(data, material)` | lo spazio del materiale, o `null` se usa la scorta interna | |
| `createLedger(state)` | il registro del turno, `{ opening, deliveries, deliver(materials) }` | sta nel contesto del turno: le scorte a inizio turno e ciò che arriva senza essere prodotto (carico, `delivers`), che a fine turno non è eccedenza |
| `settleStock(state, data, ledger)` | i materiali persi, per il resoconto | a fine turno: conserva l'eccedenza del turno fino alla capacità libera, azzera i flussi |
| `materialBalance(state, data, report)` | una riga per materiale conservato: `{ material, space, production, consumption, stock, capacity, lost, producers, consumers }` | per la sezione Materiali del Report (`core/colony/balance.js`); senza energia, robot e satelliti |
| `spaceUsage(state, data, report)` | `{ spaces: [{ space, used, capacity, contents }], waste: { produced, disposed } }` | per la sezione Spazi del Report (`core/colony/balance.js`) |
| `movements(state, work, material)` | `{ production, consumption, producers, consumers }` del turno | usato dai bilanci di materiali ed energia |
| `addStock(state, materials)` / `removeStock(state, materials)` | | le scorte sono `state.stock`; il limite della capacità vale solo alla chiusura del turno (`core/colony/stock.js`) |
| `missingMaterials(stock, cost)` | i materiali che mancano, con la quantità; vuoto se c'è tutto | |
