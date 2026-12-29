# Tramontane

Jeu de course antigravité en 3D, pour Android, iPhone et navigateur, seul ou jusqu'à 8 en ligne. Tout est original : machines, circuits, décors, sons et musiques. Il s'inspire des courses futuristes à très grande vitesse des années 90, sans en reprendre de contenu.

**[Jouer dans le navigateur](https://laurent-67370.github.io/tramontane/)** · **[Télécharger l'APK Android](https://github.com/Laurent-67370/tramontane/releases/tag/apk)** · **[Application iPhone et iPad](#installer)**

![Six circuits : calanque, ville de nuit, forêt d'automne, banquise, désert et volcan](docs/apercu.jpg)

[Installer](#installer) · [Commandes](#commandes) · [Modes de jeu](#modes-de-jeu) · [Circuits et machines](#circuits-et-machines) · [Jouer en ligne](#jouer-en-ligne) · [Développer](#développer)

- **16 circuits** dans 8 univers, avec tremplins, vrilles et bords ouverts, à courir dans les deux sens
- **5 aérolames** au caractère différent, dont une à débloquer
- **20 machines** en piste et 3 niveaux : Mousse, Skipper, Cap-hornier
- **Gabian**, le goéland du port, explique les niveaux, les modes et les mots du bord
- **5 façons de jouer seul :** championnat, course libre, élimination, contre-la-montre avec fantôme et Défi du jour
- **Ralenti d'arrivée** sous trois angles et **photo souvenir** à envoyer
- **Sauvegarde** de la progression dans un fichier
- **Multijoueur en ligne :** course simple, championnat ou élimination, chacun pour soi ou en équipe, avec revanche et historique des duels
- **19 couleurs** à débloquer
- **Le Souffle :** l'aspiration derrière un rival recharge vos poussées
- Français, anglais, japonais ; filtre télé cathodique
- Sans publicité ni compte. Les applications se jouent hors ligne, sauf le multijoueur ; avec Internet, le menu de l'APK et du navigateur demande seulement à GitHub s'il existe une nouvelle version

## Installer

**Android (8 ou plus récent) :** ouvrez [`tramontane.apk`](https://github.com/Laurent-67370/tramontane/releases/tag/apk) sur le téléphone et autorisez l'installation. Pour mettre à jour, touchez **Mettre à jour** quand le menu signale une nouvelle version : le jeu télécharge puis installe lui-même la nouvelle version. La première fois, Android demande d'autoriser Tramontane à installer des applications ; il peut aussi demander une confirmation (toujours sur Xiaomi, Redmi et POCO). Si l'installation n'aboutit pas, touchez **Installer** dans le message du jeu. Le jeu se ferme ensuite : rouvrez-le, les records sont conservés. L'installation attend toujours la fin d'une course ou la sortie d'un salon.

**iPhone et iPad, avec Safari (le plus simple) :** ouvrez [la page du jeu](https://laurent-67370.github.io/tramontane/), touchez **Partager**, puis **Sur l'écran d'accueil**. Ouvrez ensuite Tramontane depuis son icône, avec Internet la première fois : le jeu et ses musiques (environ 17 Mo) s'enregistrent. Les mises à jour se font avec le bouton du menu.

**iPhone et iPad, avec l'application (iOS 16.4 ou plus récent) :** version de test, avec les vibrations de l'iPhone, l'enregistrement des photos dans la photothèque et le jeu complet dès l'installation, sans connexion. Elle n'est pas sur l'App Store et le fichier n'est pas signé :

- **LiveContainer :** téléchargez [`tramontane.ipa`](https://github.com/Laurent-67370/tramontane/releases/download/ios/tramontane.ipa), touchez **+** et choisissez le fichier. Pour mettre à jour, reprenez le fichier.
- **SideStore ou AltStore :** ajoutez cette source, puis installez le jeu. Les nouvelles versions y apparaissent.

```
https://github.com/Laurent-67370/tramontane/releases/download/ios/apps.json
```

| | Safari | Application |
|---|---|---|
| **Vibrations** | Non | Oui, sur iPhone |
| **Mise à jour** | Bouton du menu | SideStore, AltStore, ou en reprenant le fichier |
| **Lien reçu** | S'ouvre dans Safari | Copiez-le, puis **Coller un lien** dans le menu |

Safari, le jeu installé sur l'écran d'accueil et l'application ont chacun leurs records : passez-les de l'un à l'autre avec **Ma progression**. Pour un lien reçu, le jeu de l'écran d'accueil a lui aussi le bouton **Coller un lien**.

**Hors ligne :** dès que le menu affiche « jouable hors ligne », tout le solo marche sans connexion, sur iPhone comme dans les autres navigateurs. Dans un onglet, seules les musiques déjà entendues sont gardées. Jouer à plusieurs demande toujours Internet.

**Quitter :** le bouton **Quitter** du menu (ou la touche retour, ou Échap) ferme l'application Android. Dans un navigateur, le jeu s'arrête et, si l'onglet ne peut pas se fermer tout seul, il vous dit de le fermer.

**Navigateur :** rien à installer, ouvrez [la page du jeu](https://laurent-67370.github.io/tramontane/) sur ordinateur ou téléphone. Le menu signale aussi les nouvelles versions.

## Commandes

L'accélération est automatique.

| Action | Écran tactile | Clavier | Manette |
|---|---|---|---|
| Diriger | Glisser le pouce gauche, incliner le téléphone ou boutons (au choix dans les options) | ← → | Stick gauche ou croix |
| Lâcher le Souffle | Bouton Souffle | Maj, X ou ↑ | A, RB ou RT |
| Virer serré, ou freiner en ligne droite | Bouton Virer | Espace ou ↓ | B, X, LB ou LT |
| Changer de vue | Dans les options | C | Y |
| Pause | Bouton pause | Échap ou P | Start |
| Message rapide (en ligne) | Bouton ••• | 1 à 5 | |

- **Aspiration :** restez dans le sillage d'un rival pour recharger le Souffle et gagner de la vitesse. Chaque barre pleine donne une poussée de deux secondes.
- **Coque :** les murs et les contacts l'abîment, les bandes vertes la réparent. À zéro, la course est perdue.

Si l'image saccade, passez « Qualité d'image » sur « Légère » dans les options.

## Modes de jeu

- **Championnat :** une coupe de 4 manches contre 19 pilotes.
- **Course libre :** 3 tours sur le circuit de votre choix.
- **Élimination :** 6 pilotes, 5 tours. À la fin de chaque tour, la dernière machine sort ; il n'en reste qu'une à l'arrivée. Une machine détruite compte comme la sortie du tour.
- **Contre-la-montre :** seul contre votre fantôme, ou contre celui d'un ami.
- **Défi du jour :** chaque jour, un circuit et une machine imposés, les mêmes pour tout le monde. Essais illimités contre votre meilleur fantôme du jour ; le jeu compte aussi les jours de suite. **Partager** envoie votre course ; le lendemain, le lien reste jouable en contre-la-montre.
- **Fantôme à partager :** après un contre-la-montre ou un défi, **Partager** crée un lien qui contient votre meilleure course. Votre ami court contre votre machine, dans le navigateur, dans l'APK (**Ouvrir dans l'application**) ou sur iPhone (**Coller un lien**). Rien n'est envoyé à un serveur : la course est dans le lien.
- **En ligne :** jusqu'à 8 joueurs, voir [Jouer en ligne](#jouer-en-ligne).

### À l'envers

![Choix du circuit, avec le bouton À l'envers et une flèche orange sur chaque plan](docs/envers.jpg)

Le bouton **À l'envers**, au choix du circuit ou de la coupe, inverse le sens de la course, seul ou en ligne. Une flèche orange sur chaque plan montre le sens. Chaque sens a ses propres records et fantômes. Une coupe gagnée à l'envers compte aussi pour les couleurs et pour Alizé. Le Défi du jour reste dans le sens normal.

### Ralenti et photo

Quand vous passez l'arrivée, les dernières secondes sont rejouées au ralenti. Touchez l'écran pour passer ; l'option **Ralenti d'arrivée** le désactive. **Revoir l'arrivée** le relance depuis les résultats.

**Photo** se trouve dans la pause (en solo), pendant le ralenti et sur les résultats. Glissez pour tourner autour de la machine, pincez (ou molette) pour zoomer, choisissez le moment, puis prenez la photo. Sur Android 10 ou plus récent, elle va dans la galerie, album Tramontane ; dans l'application iPhone, elle va dans la photothèque.

### Sauvegarde

Menu **Options**, puis **Ma progression**. **Sauvegarder** met records, fantômes, coupes et couleurs dans un fichier, à garder où vous voulez. **Récupérer** le relit, sur le même appareil ou un autre, dans l'application comme dans le navigateur. Les meilleurs résultats des deux côtés restent : rien n'est effacé. Les réglages ne sont pas repris.

### Niveaux

Le niveau ne change que les rivaux ; votre machine garde les mêmes performances.

| Niveau | Le mot | En piste |
|---|---|---|
| **Mousse** | L'apprenti marin | Rivaux moins rapides, qui freinent tôt |
| **Skipper** | Le chef de bord | Peloton plus rapide et plus serré |
| **Cap-hornier** | Le marin qui a passé le cap Horn | Rivaux au plus vite, qui freinent tard et lâchent souvent leur Souffle |

## Circuits et machines

| Coupe | Manche 1 | Manche 2 | Manche 3 | Manche 4 |
|---|---|---|---|---|
| **Brise** | Calanques d'Azur | Canyon d'Ocre | Haute-Ville | Val d'Automne |
| **Rafale** | Banquise | Mer de Nuages | Côte des Phares | La Grande Faille |
| **Tempête** | Boulevard des Pluies | Crêtes d'Ambre | Nuit Polaire | Œil du Cyclone |
| **Ouragan** | Grand Erg | La Fournaise | Oasis de Minuit | Caldeira |

Toutes les coupes sont ouvertes dès le début. Celle d'Ouragan entre dans le Défi du jour le 2 janvier 2027.

![Alizé, l'aérolame à débloquer](docs/alize.jpg)

| Aérolame | Caractère |
|---|---|
| **Mistral** | Trimaran équilibré, le bon choix pour commencer |
| **Sirocco** | Aile delta robuste et rapide, qui relance doucement |
| **Zéphyr** | Minuscule et nerveux, à la coque fragile |
| **Borée** | Catamaran lourd, le plus rapide en ligne droite, difficile à faire tourner |
| **Alizé** | Monocoque à foils, à débloquer en gagnant la Coupe Ouragan, seul ou en ligne. Son Souffle se remplit une fois et demie plus vite, mais sa coque est légère |

Alizé est visible en 3D avant même d'être débloquée. Les rivaux ne la pilotent jamais, et le Défi du jour ne l'impose pas.

### Couleurs à débloquer

19 couleurs s'ajoutent à celle d'origine, à choisir pour chaque aérolame avec le bouton **Couleurs**. On peut toutes les essayer en 3D, même verrouillées. Les autres joueurs voient la vôtre en ligne.

| Couleur | Pour la débloquer |
|---|---|
| **Écume** | Un podium dans une coupe |
| **Azur**, **Safran**, **Orage**, **Lave** | Gagner la Coupe Brise, Rafale, Tempête ou Ouragan |
| **Chrome** | Gagner les quatre coupes |
| **Grand large**, **Or** | Gagner une coupe, puis les quatre, au niveau Cap-hornier |
| **Sable**, **Tour du monde** | Un temps sur 4 circuits, puis sur les 16, dans un sens ou dans l'autre |
| **Aube**, **Zénith**, **Aurore** | Le Défi du jour terminé 1 jour, puis 3 et 7 jours de suite |
| **Spectre** | Battre le fantôme d'un ami |
| **Braise** | Gagner une course en Élimination |
| **Rose des vents** | Terminer 10 courses en ligne |
| **Abordage** | Finir 5 courses en ligne devant un ami |
| **Équipage** | Gagner 3 courses par équipes |
| **Pavillon** | Gagner un championnat en ligne, seul ou en équipe |

## Jouer en ligne

![Salon à deux joueurs, réglé sur un championnat en équipe](docs/salon.jpg)

1. Dans **En ligne**, un joueur crée un salon et partage son code ou le lien.
2. Jusqu'à 7 autres le rejoignent, depuis l'APK, l'application iPhone ou un navigateur.
3. L'hôte choisit une course simple, un championnat ou une élimination, le circuit et son sens, le niveau des pilotes virtuels ou aucun, puis lance la course.

**Duel :** ce bouton crée un salon réservé à deux joueurs, sans pilotes virtuels au départ. L'hôte peut en ajouter.

**En course :** les écarts avec vos amis, en secondes, s'affichent à gauche (▲ devant vous, ▼ derrière). Cinq messages rapides sont proposés au salon, en course et après l'arrivée ; il n'y a pas de texte libre.

**Spectateur :** si votre machine est détruite, vous suivez la course de vos amis. Après l'arrivée, touchez **Regarder la course**.

**Championnat :** 4 manches, avec le classement général après chacune et un podium à la fin. Les pilotes virtuels marquent aussi des points. Chacun peut changer de machine entre deux manches en repassant par le salon.

**En équipe :** à choisir sous la liste des joueurs, en course simple comme en championnat. Tous les joueurs du salon forment un équipage, face à des équipages virtuels de même taille ; les points de chacun s'additionnent. Derrière un équipier, l'aspiration devient un **Relais** : le Souffle se remplit une fois et demie plus vite. Les chocs entre équipiers n'abîment pas la coque.

**Historique :** le jeu retient vos duels, championnats et courses en équipe avec chaque joueur rencontré. Le score s'affiche au salon et après la course quand vous êtes deux, et le détail se trouve dans **En ligne**, puis **Historique**. Une machine détruite perd le duel ; si un joueur quitte la course, elle ne compte pas contre lui. Tout reste sur votre appareil et fait partie de la sauvegarde. Pour se reconnaître même après un changement de pseudo, les joueurs d'un salon échangent un numéro tiré au hasard.

**Revanche :** les invités la demandent, l'hôte la lance d'un geste, en course simple comme en championnat.

**Élimination :** le même mode qu'en solo, à choisir dans le salon. L'hôte arbitre les sorties.

**Versions :** mieux vaut avoir tous la même. Le numéro s'affiche sous le titre du menu, et le salon signale qui doit mettre à jour. Le départ est bloqué tant qu'un joueur est en retard pour l'élimination, la course en équipe, la Coupe Ouragan, les circuits à l'envers et Alizé.

Si l'hôte quitte le salon, celui-ci ferme.

![Podium d'un championnat en ligne](docs/podium.jpg)

### Le relais

Les messages passent par un petit serveur (dossier [`relay/`](relay/), Cloudflare Workers, offre gratuite), en Wi-Fi comme en 4G/5G. Il n'enregistre rien, et les joueurs ne voient pas l'adresse IP les uns des autres. Son adresse est dans `src/net/relay.js` ; si elle est vide, le jeu utilise une liaison directe (WebRTC, PeerJS), que certains réseaux bloquent.

Pour une copie du jeu, installez votre propre relais : voir [`relay/README.md`](relay/README.md).

## Développer

Il faut Node.js 22 et, pour l'APK, Java 17 et le SDK Android. Gardez l'historique git complet : il donne le numéro de version.

```bash
npm ci && npm run build        # crée dist/
npx http-server dist           # jouer dans un navigateur
npm test                       # tous les circuits en pilotage automatique, dans les deux sens
cd android && ./gradlew assembleRelease
```

| Dossier | Contenu |
|---|---|
| `src/sim` | Règles et physique, sans affichage |
| `src/view` | Rendu 3D (Three.js) |
| `src/ui` | Menus, commandes, salon, traductions |
| `src/net` | Liaison entre joueurs |
| `src/audio`, `assets/music` | Sons et musiques (`tools/music.py` génère la bande-son, `npm run m4a` les copies pour iPhone) |
| `android` | Application Android qui contient le jeu |
| `ios` | Application iPhone et iPad qui contient le jeu (Swift, projet Xcode écrit par XcodeGen) |
| `relay` | Relais du multijoueur |
| `tools` | Construction et essais |

Les essais ci-dessous pilotent de vrais navigateurs et demandent [Playwright](https://playwright.dev), à installer à part. Lancez d'abord `npm run build`.

```bash
node tools/play.mjs shots touch      # menus et course en solo (ou keys)
node tools/online.mjs shots          # salon et courses à plusieurs
node tools/cup.mjs shots             # championnat complet (ou : shots single)
node tools/duel.mjs shots            # messages, écarts et spectateur
node tools/duo.mjs shots             # salon Duel, limité à deux
node tools/elim.mjs shots            # mode Élimination, seul et en ligne
node tools/team.mjs shots            # course par équipes (ou : shots cup)
node tools/reverse.mjs shots         # circuits à l'envers (ou : shots solo, shots net)
node tools/craft.mjs shots           # aérolame à débloquer (ou : shots solo, shots net)
node tools/history.mjs shots         # historique et couleurs en ligne (ou : shots cup)
node tools/finish.mjs shots          # ralenti, photo et sauvegarde
node tools/help.mjs shots            # aide de Gabian
node tools/colors.mjs shots          # couleurs à débloquer, seul et en ligne
node tools/exit.mjs shots            # quitter le jeu
node tools/daily.mjs shots           # défi du jour et partage
node tools/ghost.mjs shots           # fantôme partagé
node tools/version.mjs shots         # avertissement de version dans le salon
node tools/update.mjs shots          # mise à jour proposée au menu, puis ses étapes
node tools/offline.mjs shots         # jeu installé sur iPhone (simulé) : hors ligne et mise à jour
node tools/ios.mjs shots             # jeu dans WebKit, le moteur de Safari (Linux, voir l'en-tête)
node tools/screens.mjs shots         # mise en page sur 13 tailles d'écran
node tools/away.mjs silent shots     # hôte qui quitte un instant le jeu
node tools/shot.mjs shots 12,13 10,20 high 4   # images 3D : circuits, secondes, qualité, aérolame
```

### Application iPhone

Sur un Mac avec Xcode : `brew install xcodegen`, `npm ci`, `npm run ios`, puis ouvrez `ios/Tramontane.xcodeproj`. Dans **Signing & Capabilities**, choisissez votre équipe et lancez le jeu sur l'iPhone branché.

Sans Mac, GitHub Actions (`.github/workflows/ios.yml`) compile l'application à chaque publication sur un Mac Intel, plus souvent libre que les autres. Il dépose `tramontane.ipa` et la source `apps.json` dans la version [`ios`](https://github.com/Laurent-67370/tramontane/releases/tag/ios), puis lance le jeu dans un iPhone simulé et y ajoute les captures. Lancé à la main avec des parties d'essai, par exemple `menu photo copie`, il vérifie sans rien publier.

```bash
npm run ios                      # projet Xcode (sur un Mac)
tools/ios-app.sh ipa             # tramontane.ipa, non signé
tools/ios-app.sh check essai     # essai complet dans un iPhone simulé
```

L'iPhone simulé ne dit rien de la fluidité, des vibrations ni de la manette. TestFlight et l'App Store demandent le programme développeur d'Apple (payant).

### Publication et versions

Chaque envoi sur `main` publie la page, l'APK et l'application iPhone. La version vaut `1.N`, où `N` est le nombre de commits : elle augmente donc à chaque mise à jour et reste la même partout. Pour un changement de documentation seul, ajoutez `[skip ci]` au message de commit : rien n'est republié, et la version des joueurs ne change pas.

`android/app/test.keystore` est une clé de test publique : elle permet d'installer une mise à jour par-dessus la précédente. Prenez une clé privée avant toute publication sur un store.

## Licences

Three.js et PeerJS sont sous licence MIT, la police Saira Condensed sous licence OFL.
