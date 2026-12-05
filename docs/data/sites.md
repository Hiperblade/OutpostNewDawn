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
      "sites": ["ignis-caldera", "ignis-colate"] }
  ]
}
```

- `environment`: i modificatori ambientali predefiniti del tipo (0-100, 50 normale): `volcanicActivity`, `seismicActivity`, `ionosphere`, `troposphere`, `cryosphere`, `biosphere`. Pianeta, sito e missione possono cambiarli.
- `abundance`: quante risorse di ogni tipo si piazzano a caso nel sito, oltre a quelle disegnate nel suo file. Vale per metallo, minerali e radioattivi. Fumarole e Nidi alieni hanno un'abbondanza di base unica (`linkedAbundance` in cima al file: fumarole 20, Nidi 4) moltiplicata per modificatore / 50: fumarole con l'attività vulcanica, Nidi con la biosfera.
- `pointOfInterestAspect`: l'aspetto predefinito dei punti di interesse su quel tipo di pianeta.
- `orbitSlots` (facoltativo): posti per orbita su quel tipo di pianeta, per esempio `{ "orbitMicrowave": 3 }`; se manca vale [`data/orbit.json`](../core/orbit.md).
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

- `size`: predefinita 150×300.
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

## Alla creazione della partita

Tutto il sito si decide quando si crea la partita, con il seme del sito: la morfologia dei tre strati e la posizione di tutte le risorse. Durante la partita rivelare una casella mostra soltanto ciò che c'era già; lo stato salvato ricorda quali caselle sono rivelate. "Ricomincia la partita" riparte dallo stesso sito.
