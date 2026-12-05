# Gli edifici sono dati dichiarativi, senza funzioni

Le tabelle degli edifici sono file JSON in `data/` e non contengono codice. Un edificio dichiara cosa è attraverso proprietà con un nome (le sue parti, la risorsa che richiede, `deploys`, `indestructible`, `revealsNearTiles`, il flag del condotto verticale, …) e ogni proprietà corrisponde a un comportamento scritto una volta sola nel core. Lo abbiamo deciso perché in OutpostTLH le funzioni `canPlace`, `onPlaced`, `onCompleted` e `onDestroyed` dentro `DataPrototype.js` nascondevano regole di gioco nei dati (la consegna del kit di atterraggio, il condotto "gemello" da distruggere, lo Spazioporto fatto di sette edifici fittizi), e le 13 funzioni esistenti si riducevano a pochi comportamenti ripetuti.

## Considered Options

- **Elenco di effetti generici nel JSON** (`"onCompleted": [{ "do": "spawn", … }]`): flessibile, ma diventa presto un linguaggio di programmazione dentro i dati, difficile da leggere e da validare.
- **Funzioni JS in un modulo del core legate all'id dell'edificio**: tiene il JSON puro, ma lascia le regole sparse per edificio invece che raccolte per comportamento.

## Consequences

- Un comportamento nuovo richiede una proprietà nuova e il suo codice nel core, con un test: non si aggiunge comportamento toccando solo i dati.
- Gli edifici estesi (più caselle, più strati) si descrivono con le loro parti invece che con edifici fittizi collegati.
- L'editor può mostrare e controllare le proprietà di un edificio, perché sono un elenco chiuso.
