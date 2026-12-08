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
- A fine turno l'eccedenza si conserva fino alla capacità (dello spazio o della scorta interna); il resto va perso e finisce nel resoconto del turno.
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
| `capacity(state, data, material)` | la capacità di uno spazio o della scorta interna di un materiale | per ora la somma di `operation.capacity` degli edifici completati: serve solo per l'energia |
| `settleStock(state, data)` | i materiali persi, per il resoconto | a fine turno: conserva fino alla capacità, azzera i flussi. Per ora la capacità vale solo per l'energia; gli altri materiali restano tutti fino agli spazi |
| `addStock(state, materials)` / `removeStock(state, materials)` | | per ora le scorte sono solo `state.stock`, senza capacità: `core/colony/stock.js` |
| `missingMaterials(stock, cost)` | i materiali che mancano, con la quantità; vuoto se c'è tutto | |
