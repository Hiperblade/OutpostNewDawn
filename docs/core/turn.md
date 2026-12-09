# core/turn

Decisioni di progettazione sulla sequenza del turno; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## I passi del turno

L'elenco sta in un solo posto (`core/turn/steps.js`). Ogni passo è una funzione che riceve stato e contesto (dati di gioco, generatore casuale), modifica lo stato e aggiunge fatti al resoconto del turno.

1. **Eventi in corso**: i loro effetti per questo turno.
2. **Manodopera**: il censimento calcola i punti, con le persone di inizio turno.
3. **Lavoro**: il passaggio unico per edifici, cantieri, coda di produzione e coda di ricerca ([production.md](production.md)). Un cantiere che raggiunge i suoi punti si completa qui (dispiegamento, rivelazione delle caselle) e lavora dal turno dopo.
4. **Manutenzione**: riparazioni, danni, edifici scollegati, distruzioni.
5. **Orbite**: durata dei satelliti, lanci dai Silos.
6. **Robot**: usura, lavoro di Ruspa, Scavatrice, Esploratore, finché ci sono unità di controllo.
7. **Popolazione**: invecchiamento, istruzione, sussistenza, malattie, mortalità naturale; usa ciò che è stato prodotto in questo turno.
8. **Arrivi**.
9. **Nuovi eventi**: partono qui, con effetto dal turno dopo.

Gli avvisi (cibo in esaurimento, cloni a fine vita, eventi) sono fatti del resoconto che aggiunge il passo che li scopre; quale fatto è un pericolo, un avviso o un'informazione lo decide l'interfaccia ([ui.md](../ui/ui.md)).
Chiusura: l'eccedenza dei materiali si conserva fino alla capacità, il resto va perso (e finisce nel resoconto); il turno avanza di uno.

Dopo la chiusura, sullo stato già chiuso (scorte assestate, turno avanzato, `AFTER_CLOSE` in `core/turn/steps.js`):

11. **Esito**: obiettivi, tappe, vittoria, sconfitta ([mission.md](mission.md)). Si valuta a turno chiuso perché la misura `turn` conti i turni giocati e le scorte siano quelle che restano.

## Previsione

La previsione esegue gli stessi passi su una copia dello stato e del generatore casuale, poi la scarta. Turno vero e previsione sono lo stesso codice, tranne l'esito e i nuovi eventi: la previsione non completa tappe, non vince e non perde, e non fa partire eventi (gli imprevisti si scoprono giocando il turno). Gli eventi già in corso agiscono anche nella previsione.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

Ogni passo è `nameStep(state, context)` e lo esporta il modulo che lo possiede; `steps.js` li mette solo in fila. `context` è `{ data, random, mission, report, ledger }`; `ledger` è il registro delle scorte del turno (`createLedger`, [colony.md](colony.md)).

| Passo | Funzione |
|---|---|
| Eventi in corso | `activeEventsStep` ([events.md](events.md)) |
| Manodopera | `laborStep` ([population.md](population.md)) |
| Lavoro | `workStep` ([production.md](production.md)) |
| Manutenzione | `maintenanceStep` ([production.md](production.md)) |
| Orbite | `orbitStep` ([orbit.md](orbit.md)) |
| Robot | `robotsStep` ([map.md](map.md)) |
| Popolazione | `populationStep` ([population.md](population.md)) |
| Arrivi | `arrivalsStep` ([population.md](population.md)) |
| Nuovi eventi | `newEventsStep` ([events.md](events.md)) |
| Esito | `outcomeStep` ([mission.md](mission.md)) |

| Funzione | Restituisce |
|---|---|
| `runTurn(state, context, { outcome, newEvents })` | il resoconto; esegue i passi e la chiusura; `outcome` e `newEvents` falsi saltano l'esito e i nuovi eventi |
| `forecast(state, context)` | `{ state, report }`: lo stato previsto e il resoconto del turno previsto, su una copia di stato e generatore |
| `closeTurn(state, context)` | rende conosciuti i giacimenti di superficie vicini agli edifici (`learnSurfaceDeposits`), conserva l'eccedenza del turno fino alla capacità (`settleStock`, [colony.md](colony.md)), registra ciò che va perso (fatto `materialsLost`) e fa avanzare il turno |
