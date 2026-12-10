# Dati di pianeti e siti

Schema di `data/planets.json` e dei file in `data/sites/`. I termini sono nel [glossario](../../GLOSSARY.md). È una prima stesura.

## `data/planets.json`

```json
{
  "planetTypes": {
    "volcanic": { "color": "#c0392b",
                  "abundance": { "metal": 50, "mineral": 30, "radioactive": 20, "fumarole": 20 },
                  "pointOfInterestAspect": "meteorite" }
  },
  "planets": [
    { "id": "ignis", "type": "volcanic", "image": "planet_volcanic.png",
      "sites": ["ignis-caldera", "ignis-lava-flows"] }
  ]
}
```

- `environment`: i modificatori ambientali predefiniti del tipo (0-100, 50 normale): `volcanicActivity`, `seismicActivity`, `ionosphere`, `troposphere`, `cryosphere`, `biosphere`. Pianeta, sito e missione possono cambiarli.
- `abundance`: quante risorse di ogni tipo si piazzano a caso nel sito. Vale per metallo, minerali e radioattivi. Fumarole e Nidi alieni hanno un'abbondanza di base unica (`linkedAbundance` in cima al file: fumarole 20, Nidi 4) moltiplicata per modificatore / 50: fumarole con l'attività vulcanica, Nidi con la biosfera.
- `pointOfInterestAspect`: l'aspetto predefinito dei punti di interesse su quel tipo di pianeta.
- `pointOfInterestContent`: il contenuto predefinito dei punti di interesse su quel tipo di pianeta, per ora `{ "materials": { … } }`: ciò che l'Esploratore porta al rientro.
- `orbitSlots` (facoltativo): posti per orbita su quel tipo di pianeta, per esempio `{ "orbitMicrowave": 3 }`, solo per le orbite senza posti fissi; se manca vale [`data/orbit.json`](../core/orbit.md).
- `image` del pianeta: la usa anche la mappa orbitale, al centro.
- Nomi di pianeti e siti stanno in `data/texts/it/`, sotto il loro id.

## `data/sites/<id>.json`

Un sito è solo terreno: un seme e i parametri del generatore. Non ci sono righe disegnate né risorse piazzate a mano.

```json
{
  "id": "arida-canyon",
  "photo": "site_desert_2.png",
  "size": { "x": 150, "y": 300 },
  "seed": 402,
  "terrain": {
    "surface":     { "rough": 30, "impervious": 25, "inaccessible": 10, "scale": 18, "shape": "ridges" },
    "underground": { "rough": 25, "impervious": 25, "inaccessible": 25, "scale": 8,  "shape": "patches" },
    "deep":        { "rough": 25, "impervious": 25, "inaccessible": 25, "scale": 8,  "shape": "patches" }
  }
}
```

- `size`: predefinita 150×300 (`siteSize` in `rules.json`).
- `terrain`: i parametri per ogni strato. Uno strato che manca usa quelli predefiniti di `rules.json` (`terrainDefaults`).
  - `rough`, `impervious`, `inaccessible`: percentuali di accidentata, impervia e inaccessibile; il resto è sgombro.
  - `scale`: la grandezza delle zone, in caselle.
  - `shape`: il disegno d'insieme, da un elenco chiuso:

    | Forma | Disegno |
    |---|---|
    | `patches` | macchie sparse |
    | `ridges` | creste lunghe, come un canyon |
    | `basin` | una conca piana al centro |
    | `islands` | isole piane fra zone inaccessibili |

- La foto la usa solo l'interfaccia.

## Il generatore

Una funzione pura del core, abbastanza veloce da girare anche per l'anteprima nella creazione della partita.

- Dal seme e dai parametri genera la morfologia dei tre strati: rumore a zone, piegato dalla forma, poi tagliato secondo le percentuali.
- Piazza le risorse con lo stesso seme, secondo l'abbondanza del tipo di pianeta (vedi sopra). Fumarole e Nidi seguono il loro modificatore ambientale. Una casella ha una sola risorsa su tutti gli strati.
- Una casella con una risorsa ha la morfologia generata come le altre: le miniere non chiedono terreno spianato (`levelGround: false`).
- Risorse speciali e punti di interesse con un testo non stanno nel sito: li piazza la missione.
- Il core tiene per ogni casella la spianatura, cioè i turni di Ruspa mancanti: spianata 0, sgombra 1, accidentata 2, impervia 4, inaccessibile 8.

### Siti giocabili

Il risultato deve rispettare alcune regole, ognuna con il suo test (i valori stanno in `rules.json`, `playableSite`):

- almeno una zona 3×3 senza risorse e non inaccessibile, dove atterrare;
- almeno un giacimento di metallo entro una distanza fissata da quella zona;
- nessuna risorsa sul bordo della mappa.

Se un seme non le rispetta, il generatore prova il seme successivo (seme + 1, poi + 2…). Il risultato è sempre lo stesso per lo stesso sito.

### Scelte del generatore

- L'abbondanza è il numero di giacimenti di quel tipo nel sito, qualunque sia la sua grandezza.
- Il generatore non crea caselle spianate: il terreno più facile è sgombro.
- La zona d'atterraggio è un quadrato di lato `landingArea` senza risorse e senza caselle inaccessibili in superficie. Fra quelle buone si sceglie la più vicina al centro della mappa.
- "Metallo vicino" vuol dire un giacimento di metallo a distanza in linea d'aria non oltre `metalWithin`, contata dal centro della zona.
- Si provano al massimo 50 semi; se nessuno va bene, il generatore lo dice con un errore.
- Dopo i giacimenti, il generatore piazza `pointsOfInterest` punti di interesse in superficie, lo stesso numero su ogni sito; quelli con un nome e un testo li piazza la missione.
- Fumarole e Nidi seguono i modificatori del tipo di pianeta, cambiati da quelli passati al generatore (per ora dalla missione; il file del sito non ne ha).
- Il risultato contiene il seme usato, la spianatura delle caselle dei tre strati, le risorse (tipo, strato, posizione) e la zona d'atterraggio.
- Le forme:
  - `ridges` stira il rumore nel verso della y, il lato lungo della mappa;
  - `basin` sale dal centro verso i bordi;
  - `islands` mette i centri delle isole lontani fra loro e fa salire il valore lungo i confini fra un'isola e l'altra; il bordo è sempre mare. Così il mare resta un'unica zona, purché la scala sia almeno 3 e l'inaccessibile almeno il 20% circa: sotto, le linee di mare sono troppo sottili per restare unite.
- Controllo dei dati:
  - si caricano i file di tutti i siti elencati dai pianeti;
  - l'id dentro il file è quello del file;
  - la forma è una di quelle note;
  - le tre quote di uno strato non superano insieme il 100%.

### I siti del gioco

Ogni sito ha i parametri di tutti e tre gli strati, scelti guardando nome e foto; lo strumento dei siti li mostra e li cambia:

- **Superficie:** forma e quote seguono il carattere del sito (le creste per canyon, faglie e colate, la conca per crateri e caldere, le isole per banchisa, delta, palude e mesa).
- **Sottosuolo e profondità:** partono da valori comuni al tipo di pianeta:
  - roccia dura e pietrame più impervi;
  - suolo della giungla più accidentato;
  - profondità dei vulcani e del ghiaccio più inaccessibile, per il magma e le sacche d'acqua.
- **Sottosuolo sotto la superficie:** sotto creste e conche il sottosuolo ripete la forma, a zone più piccole; sotto le isole ha più caselle inaccessibili, perché il suolo è impregnato d'acqua.
- **Ritocchi dei singoli siti:** sottosuolo più facile sotto pianure e altopiani; profondità più chiusa sotto fumarole, geyser e oasi.

## Alla creazione della partita

Tutto il sito si decide quando si crea la partita, con il seme del sito: la morfologia dei tre strati e la posizione di tutte le risorse. Durante la partita rivelare una casella mostra soltanto ciò che c'era già; lo stato salvato ricorda quali caselle sono rivelate. "Ricomincia la partita" riparte dallo stesso sito.
