# core/population

Decisioni di progettazione per persone, arrivi e censimento; i termini sono nel [glossario](../../GLOSSARY.md). Prima stesura.

## Persone

- Nel dominio ogni persona ha il proprio stato: turno di arrivo, tipo (nata, risvegliata, clone), istruzione, sana o malata. Come il modulo le conserva (una per una o come conteggi per generazione) è un dettaglio interno, nascosto dall'interfaccia.
- La fase di vita non si memorizza: si calcola da età e istruzione con una sola funzione.
- Quando l'istruzione non basta per tutti gli studenti, imparano prima i più avanti.
- Morti e malati si scelgono con il generatore casuale della partita; l'ordine di chi muore di fame o di inospitalità (prima i Pensionati, per ultimi i Bambini) è una regola del modulo.

## `data/population.json`

Età e durate in turni (un turno è un anno), livelli di istruzione, punti lavoro per fase e per tipo, cibo per persona e per clone, adulti per bambino e le costanti di beni, felicità e mortalità. Il valore vero è nel file; questo è un estratto:

```json
{
  "infantsUntil": 6,
  "educationLevels": { "students": 13, "university": 5 },
  "retireAfter": 80,
  "work": { "worker": 4, "retiree": 2, "clone": 1 },
  "food": { "colonist": 1, "clone": 0.5 },
  "adultsPerBirth": 2,
  "goods": { "peoplePerGood": 10, "happinessBonus": 0.25 },
  "happyThreshold": 0.75,
  "retireeDeathRate": 0.05,
  "medicalDeathReduction": 0.5
}
```

## Arrivi

Una sezione `arrivals` negli edifici che fanno arrivare persone:

```json
"arrivals": { "kind": "awakened", "size": 5, "work": 8, "perPerson": { "cryoCapsule": 1 } }
```

- Il personale accumula `work`; con meno personale si accumula meno, quindi serve più tempo.
- A preparazione finita arrivano quante più persone possibile fino a `size`, limitate da ciò che consumano, alloggi, habitat, cibo prodotto e, per le nascite, un bambino ogni `adultsPerBirth` adulti nel turno, contando tutti gli Asili. Ne basta una; poi la preparazione riparte.
- Se più edifici sono pronti nello stesso turno: prima i coloni dalle capsule, poi i cloni, per ultimi i bambini.

## Censimento

Un solo modulo conta le persone; gli altri moduli non le contano mai da soli. Ogni conteggio ha un nome nel glossario:

| Conteggio | Chi |
|---|---|
| Manodopera | Lavoratori e Pensionati sani, cloni, in punti lavoro; ridotta dalla felicità per i coloni |
| Adulti | Lavoratori e cloni, anche malati |
| Lavoratori potenziali | Lavoratori, Pensionati e cloni anche malati, e i giovani |
| Lavoratori attivi | Lavoratori sani, senza cloni |
| Coloni contenti | coloni vivi di ogni età, con piena sussistenza e felicità alta |

Il censimento dà anche il fabbisogno di cibo, usato dal turno, dagli arrivi e dalla Barra della colonia.

## Interfaccia

Firme in inglese ([ADR 0006](../adr/0006-codice-in-inglese.md)); i tipi sono indicativi. Le funzioni che non sono qui restano interne al modulo.

| Funzione | Restituisce | Note |
|---|---|---|
| `lifePhase(age, education)` | `infant`, `student`, `universityStudent`, `worker` o `retiree` (Bambini, Studenti, Universitari, Lavoratori, Pensionati) | l'unica funzione che calcola la fase di vita |
| `census(state)` | i conteggi della tabella sopra e il fabbisogno di cibo | |
| `laborStep(state, context)` | | passo del turno: la manodopera del turno, dalle persone di inizio turno |
| `populationStep(state, context)` | | passo del turno: invecchiamento, istruzione, sussistenza, malattie, mortalità |
| `arrivalsStep(state, context)` | | passo del turno: preparazione e arrivi |
