# core/map e core/robots

Decisioni di progettazione; i termini sono nel [glossario](../../GLOSSARY.md), i formati in [docs/data](../data). Prima stesura.

## core/map

Possiede il sito della partita: caselle dei tre strati, spianatura, caselle rivelate, risorse ed edifici piazzati. Il generatore del sito (seme più parametri, regole dei siti giocabili) è descritto in [sites.md](../data/sites.md).

- **Creazione**: dal file del sito (o dal seme) e dall'abbondanza del tipo di pianeta si decidono subito i tre strati e tutte le risorse. Nulla si estrae a caso durante la partita.
- **Piazzamento**: un solo controllo, usato sia per l'anteprima sia per il comando, che restituisce `ok` oppure `{ motivo, dati }`. Controlla:
  - punto di piazzamento: la risorsa richiesta (`requires`) è lì;
  - ogni parte: dentro il sito, casella rivelata, nessun edificio né risorsa nel suo strato;
  - parti nello strato più alto: casella spianata, se `levelGround` (vero se non indicato);
  - per chi ha `deploys`: le stesse regole sulle caselle degli edifici dispiegati;
  - limite per colonia, costo di piazzamento, lancio da un Silos quando serve.
  Quali motivi mostrare al giocatore lo decide l'interfaccia.
- **Ciclo di vita dell'edificio**: piazzamento, completamento (`deploys`, `revealsNearTiles`), distruzione di tutte le parti insieme.
- **Condotti**: un edificio per strato; il core conosce solo i collegamenti, la forma la sceglie l'interfaccia.
- **Zone di atterraggio consigliate**: calcolate dalle risorse visibili.

## core/robots

I robot di cantiere al lavoro: tipo, casella, strato, avanzamento. Non sono edifici. Una fase del turno li fa avanzare tutti.

| Robot | Si mette su | Ogni turno | Finisce |
|---|---|---|---|
| Ruspa | casella non spianata, oppure un edificio (demolizione) | spianatura −1 | a spianatura 0; torna disponibile |
| Scavatrice | casella rivelata del sottosuolo o della profondità | rivela una casella nascosta vicina | quando non ne restano; torna disponibile |
| RoboMiner | giacimento, con lo studio di estrazione | piazza subito la miniera | si consuma |
| Robot Esploratore | punto di interesse non esplorato | viaggia, esplora 3 turni, torna | al rientro; torna disponibile |

La demolizione è un comando della Partita (`demolisci`) che usa una Ruspa. Quanti robot sono disponibili lo dicono le Rimesse; l'usura il deterioramento dei robot.
