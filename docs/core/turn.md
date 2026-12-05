# core/turn

Decisioni di progettazione sulla sequenza del turno; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## I passi del turno

L'elenco sta in un solo posto (`core/turn/steps.js`). Ogni passo è una funzione che riceve stato e contesto (dati di gioco, generatore casuale), modifica lo stato e aggiunge fatti al resoconto del turno.

1. **Eventi in corso**: i loro effetti per questo turno.
2. **Manodopera**: il censimento calcola i punti, con le persone di inizio turno.
3. **Lavoro**: il passaggio unico per edifici, cantieri, coda di produzione e coda di ricerca ([production.md](production.md)). Un cantiere che raggiunge i suoi punti si completa qui (dispiegamento, rivelazione delle caselle) e lavora dal turno dopo.
4. **Manutenzione**: riparazioni, danni, edifici scollegati, distruzioni.
5. **Orbite**: durata dei satelliti, lanci dai Silos.
6. **Robot**: usura, lavoro di Ruspa, Scavatrice, Esploratore.
7. **Popolazione**: invecchiamento, istruzione, sussistenza, malattie, mortalità naturale; usa ciò che è stato prodotto in questo turno.
8. **Arrivi**.
9. **Nuovi eventi**: partono qui, con effetto dal turno dopo.
10. **Avvisi**.
11. **Esito**: obiettivi, tappe, vittoria, sconfitta.

Chiusura: l'eccedenza dei materiali si conserva fino alla capacità, il resto va perso (e finisce nel resoconto); il turno avanza di uno.

## Previsione

La previsione esegue gli stessi passi su una copia dello stato e del generatore casuale, poi la scarta. Turno vero e previsione sono lo stesso codice.
