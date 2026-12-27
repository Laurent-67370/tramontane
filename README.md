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
Menu « En ligne » : un joueur crée un salon et partage son code (ou le lien), jusqu'à 7 autres le rejoignent, depuis l'APK ou un navigateur. Les points se cumulent de course en course.

Les joueurs sont reliés directement entre eux (WebRTC, bibliothèque PeerJS) : il n'y a pas de serveur de jeu ni de compte. Le service public gratuit de PeerJS sert seulement à les mettre en relation. Comme dans tout jeu de pair à pair, l'hôte et ses invités peuvent techniquement voir l'adresse IP les uns des autres. L'application Android transmet aussi son adresse locale (celle du Wi-Fi) aux joueurs du salon, pour que deux appareils du même réseau se trouvent. Le salon ferme si l'hôte le quitte. Essai automatique : `node tools/online.mjs shots` (avec `cloud` pour passer par le vrai service).

## Installer sur Android
Onglet **Releases** : ouvrez `tramontane.apk` sur le téléphone (Android 8 ou plus récent) et autorisez l'installation.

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
