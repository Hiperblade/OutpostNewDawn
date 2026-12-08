# Outpost New Dawn

Gestionale a turni di una colonia spaziale, ricostruito da zero a partire da OutpostTLH. Il linguaggio del gioco è in [GLOSSARY.md](GLOSSARY.md), le decisioni in [docs/adr](docs/adr).

JavaScript puro con moduli ES, senza compilazione e senza librerie esterne. Il core si testa con `node --test`.

## Struttura

```
index.html            il gioco
core/                 le regole del gioco, senza browser (ADR 0004); progetto in docs/core/
  data/               caricamento e controllo dei dati di data/
  game/               la Partita (`Game`): advanceTurn e comandi
  turn/               i passi del turno
  map/                sito e mappa orbitale, caselle, risorse, piazzamento
  buildings/          proprietà degli edifici, selettori
  robots/             robot di cantiere al lavoro
  orbit/              satelliti, lanci, Scalo orbitale, navicella
  colony/             materiali e spazi
  population/         persone, arrivi, censimento
  production/         il passaggio unico del lavoro, rendimento
  research/           studi, conoscenza, coda di ricerca
  mission/            missioni, tappe, obiettivi, misure
  events/             eventi, inneschi, modificatori ambientali
  save/               salvataggio e migrazioni
  random.js           il generatore casuale con seme
ui/                   l'interfaccia del gioco; progetto in docs/ui/
  app.js              ingresso e passaggio fra schermate
  start/              menù iniziale, missioni, campagne, partita libera
  cargo/              il Carico iniziale prima della partita
  game/               la schermata di gioco: tiene la Partita, collega le viste
  isometric/          la mappa isometrica (sito e mappa orbitale), minimappa
  reports/            report, pannello degli studi, pannello della produzione
  shared/             dialoghi, Barra della colonia, avvisi, testi, immagini, suoni, albero degli studi
editor/               progetto in docs/editor/
  editor.html         l'editor di missioni e campagne
  sites.html          lo strumento dei siti: seme e parametri del generatore (sviluppo)
  core/               la logica propria dell'editor (le regole stanno in core/)
  ui/
data/                 solo dati, in JSON: buildings, resources, materials, studies, recipes, discoveries,
                      planets, orbit, population, cargo, events, objectives, rules (costanti generali)
  missions/
  campaigns/
  texts/it/
images/
  buildings/
  illustrations/
  interface/
  resources/
  planets/
    sites/
    terrains/
sound/
  music/
  effects/
tests/                stessa struttura di core/ e ui/; helpers/ per leggere i file nei test
```

## Convenzioni

- **Codice in inglese** ([ADR 0006](docs/adr/0006-codice-in-inglese.md)): identificatori, nomi di file e cartelle (minuscoli, con trattini), chiavi e id nei dati, segnaposto dei testi.
- **In italiano**: documenti, glossario, commenti, nomi dei test, messaggi d'errore e testi per il giocatore.
