# Il codice è in inglese, i documenti in italiano

Tutti i nomi che vivono nel codice sono in inglese:
- identificatori (funzioni, metodi, variabili, classi);
- nomi di file e cartelle;
- chiavi e id nei dati;
- segnaposto dei testi.

Restano in italiano i documenti, il glossario, i commenti, i nomi dei test, i messaggi d'errore e i testi per il giocatore.

Lo abbiamo deciso perché:
- i dati, i formati e le API del browser sono già in inglese;
- nomi misti (`impostaQuantità`, `canPlace`) costringono a ricordare ogni volta in che lingua è un nome;
- le lettere accentate negli identificatori sono scomode da scrivere e da cercare.

La progettazione resta in italiano: i documenti e il glossario si scrivono e si discutono nella lingua del progetto.

## Considered Options

- **Tutto in italiano**: coerente con i documenti, ma gli identificatori finivano mescolati all'inglese dei dati e delle API.
- **Tutto in inglese, documenti compresi**: una lingua sola, ma la progettazione si fa in italiano e il glossario è italiano.

## Consequences

- Dove il codice nomina un concetto del glossario, il nome inglese compare nei documenti in `docs/` accanto al concetto (per esempio la Partita è `Game`). Il glossario resta senza nomi del codice.
- Gli id dei dati sono inglesi; i nomi che vede il giocatore stanno in `data/texts/it/`. I nomi propri, come i pianeti, restano come sono.
