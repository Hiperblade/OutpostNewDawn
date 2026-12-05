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
- Gli altri moduli chiedono solo "c'è / prendi / metti", senza sapere dove sta il materiale.

## Robot e Rimesse

- Un robot occupa il suo posto in Rimessa anche mentre lavora e lo libera solo quando va fuori uso o si consuma (RoboMiner). Mandarlo al lavoro non cambia lo spazio.
- Ogni robot al lavoro usa un'unità di controllo a ogni turno.
- Un satellite libera il posto quando viene lanciato.
