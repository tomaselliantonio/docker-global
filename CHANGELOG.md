# Cronologia delle versioni

Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/) e i numeri di versione il [versionamento semantico](https://semver.org/lang/it/).

## [2.0.0] - 2026-12-29

Dopo l'aggiornamento esegui `docker compose up -d --build --remove-orphans`. Se il tuo `docker-compose.override.yml` contiene un blocco `homepage:`, toglilo.

### Modificato
- I widget trascinabili non ci sono più. **Cose da fare** e **Nota rapida** sono nella scheda Agenda, con il loro contenuto; timer, conto alla rovescia, calendario, orario delle lezioni, link preferiti e orologi sono stati rimossi.
- La homepage di gethomepage è sostituita da una dashboard propria, con un unico stile in vetro. I temi Scrivania, Studio e Terminale e i file di configurazione in `homepage/` non esistono più.
- Cose da fare, nota, nome, sfondo, colore e codice di accesso già salvati nel browser restano.

### Aggiunto
- Schede dei progetti con preferiti, filtri e dettaglio dei servizi.
- Eventi: riquadro Oggi in Home.
- Sfondo Salotto e font Poppins.
- Pagina Agenda con il mese, gli eventi del giorno scelto e i prossimi appuntamenti. Ha una scheda in alto.

### Corretto
- I progetti appena aggiunti compaiono allineati con gli altri, senza configurare nulla.

## [1.1.0] - 2026-12-11

Dopo l'aggiornamento esegui `docker compose up -d`.

### Aggiunto
- Widget in homepage: Timer focus, Cose da fare, Nota rapida, Conto alla rovescia, I miei progetti, Calendario, Orario lezioni, Link preferiti e Orologi dal mondo.
- Pulsante **Modifica widget** (la penna): trascina i widget dove vuoi negli spazi liberi, cambiane la dimensione o toglili.

### Corretto
- Le icone di GitHub ed Excalidraw non risultano più rotte.
- Nel tema Studio, nelle finestre strette, i pulsanti in alto non coprono più l'orologio.
- Nel tema Studio un nome lungo non finisce più sotto l'orologio.
- Nel tema Scrivania, sugli schermi molto stretti, i pulsanti in alto non coprono le schede (la data in alto viene nascosta).

## [1.0.1] - 2026-11-30

Se avevi aggiunto un sito statico, PHP o Node, rilancia `onboard` sulla sua cartella per ricevere le correzioni.

### Sicurezza
- Siti statici e PHP senza cartella `public` non espongono più file nascosti o riservati, come `.env`, database, log e configurazioni.

### Corretto
- Un progetto con un lavoro che termina, come una migrazione, risulta acceso e non più acceso in parte.
- Un progetto acceso in parte si può spegnere dalla homepage.
- L'interruttore non riavvia i container creati con `docker compose run`.
- `onboard` non crea né riscrive i file di blocco delle dipendenze nei progetti Node.

## [1.0.0] - 2026-11-30

Prima versione pubblica.

### Aggiunto
- Homepage locale con IT-Tools in italiano, Excalidraw e Stirling PDF.
- Comando `onboard` per aggiungere progetti: compose, Dockerfile, Node, Django, PHP, siti statici, comando manuale o programma già avviato sul PC.
- Pulsante accendi/spegni per ogni progetto, rilevato automaticamente e con avvio in ordine di dipendenza.
- Guida web con generatore del comando e cronologia delle versioni, nello stesso stile della homepage.
- Nome nel benvenuto impostato al primo avvio e modificabile cliccando sul saluto.
- Quattro stili, Vetro, Scrivania, Studio e Terminale, con modalità chiara o scura, sei sfondi fotografici o un'immagine propria, colore, opacità, icone, descrizioni e link.
- Orologio in homepage, che si può nascondere.
- Pannello Impostazioni con le schede Generale e Aspetto.

### Sicurezza
- Accesso a Docker solo tramite proxy con permessi ridotti.
- Codice di accesso per accendere e spegnere i progetti.
- Rete dei progetti separata dai servizi interni.
- Dashboard di Traefik protetta da password e immagini fissate a una versione precisa.
- Font e sfondi serviti in locale.
