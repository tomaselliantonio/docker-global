# Cronologia delle versioni

Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/) e i numeri di versione il [versionamento semantico](https://semver.org/lang/it/).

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
