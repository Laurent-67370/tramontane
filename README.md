# Tramontane

Jeu de course antigravité en 3D pour Android, original de bout en bout : machines, circuits, décors, sons et musiques. Il s'inspire du genre des courses futuristes à très grande vitesse des années 90, sans en reprendre de contenu.

![Aperçu](docs/apercu.jpg)

- **12 circuits** dans 6 univers (calanques, canyon, ville, forêt, banquise, mer de nuages), avec tremplins, vrilles et bords ouverts
- **4 aérolames** au caractère différent : Mistral, Sirocco, Zéphyr, Borée
- **20 pilotes** en course, 3 niveaux, 3 coupes, course libre, contre-la-montre avec fantôme
- **Le Souffle** : l'aspiration derrière un rival recharge les poussées
- Écran tactile, inclinaison, manette ou clavier ; français, anglais, japonais ; filtre cathodique
- Solo entièrement hors ligne ; multijoueur en ligne facultatif. Sans publicité ni compte

## Jouer dans le navigateur
**https://laurent-67370.github.io/tramontane/** (ordinateur ou téléphone, sans installation)

## Jouer en ligne
Menu « En ligne » : un joueur crée un salon et partage son code (ou le lien), jusqu'à 7 autres le rejoignent, depuis l'APK ou un navigateur. L'hôte choisit une course simple ou un championnat de 4 manches, avec classement entre les manches, podium final et revanche.

Les messages passent par un petit relais (dossier [`relay/`](relay/), Cloudflare Workers, offre gratuite), qui marche en Wi-Fi comme en 4G/5G. Il n'enregistre rien, il n'y a pas de compte, et les joueurs ne voient pas l'adresse IP les uns des autres. Le salon ferme si l'hôte le quitte. Sans adresse dans `src/net/relay.js`, le jeu revient à une liaison directe (WebRTC, PeerJS).

## Installer sur Android
Onglet **Releases** : ouvrez `tramontane.apk` sur le téléphone (Android 8 ou plus récent) et autorisez l'installation.

La version (`1.N`, affichée dans le menu) augmente automatiquement à chaque mise à jour ; elle est la même pour la page et l'APK publiés ensemble.

## Développer
```bash
npm ci && npm run build        # crée dist/
npx http-server dist           # jouer dans un navigateur
npm test                       # tous les circuits en pilotage automatique
cd android && ./gradlew assembleRelease
```
`src/sim` contient les règles et la physique (sans affichage), `src/view` le rendu Three.js, `src/ui` les menus et commandes, `tools/music.py` génère la bande-son.

`android/app/test.keystore` est une clé de test publique : elle permet d'installer une mise à jour par-dessus la précédente. Prenez une clé privée avant toute publication sur un store.

Three.js est sous licence MIT ; la police Saira Condensed sous licence OFL.
