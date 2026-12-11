# docker-global

[English](README.md) · **Italiano**

Una homepage locale con gli strumenti di tutti i giorni e i tuoi progetti, raggiungibile solo dal tuo computer: IT-Tools, Excalidraw, Stirling PDF e un pulsante accendi/spegni per ogni progetto che aggiungi. In homepage puoi trascinare i widget: timer focus, cose da fare, note, conto alla rovescia, calendario, orario delle lezioni, link preferiti, orologi dal mondo e i tuoi progetti. L'aspetto si personalizza dalla homepage: quattro stili, modalità chiara e scura, sfondi.

![La homepage con il tema Vetro](docs/screenshots/vetro.jpg)

| Scrivania | Studio | Terminale |
|---|---|---|
| ![Scrivania](docs/screenshots/scrivania.jpg) | ![Studio](docs/screenshots/studio.jpg) | ![Terminale](docs/screenshots/terminale.jpg) |

Quattro temi: Vetro (qui sopra), Scrivania, Studio e Terminale.

I widget si trascinano sulla homepage:

![La homepage con alcuni widget](docs/screenshots/widget.jpg)

## Cosa serve

- Docker con Compose v2 (Docker Desktop su Windows e macOS)
- Git, e la porta 80 libera
- Python 3, solo per aggiungere i tuoi progetti

Provato su Windows con Docker Desktop. macOS e Linux non sono ancora stati provati.

## Installazione

```bash
git clone https://github.com/tomaselliantonio/docker-global.git
cd docker-global
docker network create web_network
docker compose up -d --build
```

Su Linux, prima dell'ultimo comando:

```bash
echo "DOCKER_GID=$(stat -c %g /var/run/docker.sock)" >> .env
```

La prima volta ci vogliono alcuni minuti. Poi apri:

- **Homepage:** http://homepage.localhost
- **Guida** (uso quotidiano, aggiungere progetti, problemi, versioni): http://homepage.localhost/guida/

## Sicurezza

La porta 80 ascolta solo sul tuo computer e la homepage non ha login: **non esporla in rete.** Protezioni e limiti sono spiegati nella [guida](http://homepage.localhost/guida/#sicurezza) e nel [README inglese](README.md#security).

## Altro

- [Cronologia delle versioni](CHANGELOG.md)
- [Come contribuire](CONTRIBUTING.md)
- [Segnalare una vulnerabilità](SECURITY.md)
- Licenza [MIT](LICENSE). IT-Tools e i font hanno licenze proprie: [THIRD-PARTY.md](THIRD-PARTY.md)
