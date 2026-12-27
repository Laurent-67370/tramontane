# Relais du multijoueur

Petit serveur qui transmet les messages entre les joueurs d'un salon quand leurs téléphones ne peuvent pas se joindre directement. Il n'enregistre rien et n'accepte que le jeu (`ORIGINS` dans `wrangler.jsonc`).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Laurent-67370/tramontane/tree/main/relay)

Une fois installé, son adresse (`https://tramontane-relais.….workers.dev`) se note dans `src/net/relay.js`, en remplaçant `https` par `wss`. Tant qu'elle est vide, le jeu utilise la liaison directe.

Essai local : `npx wrangler dev --var "ORIGINS:http://localhost:8100"`, puis `RELAY=ws://127.0.0.1:8787 PORT=8100 node tools/online.mjs shots` à la racine.
