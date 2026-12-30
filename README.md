# carte-pistes-cyclables

## Installation et compilation

### Prérequis

Installez [Node.js](https://nodejs.org/), qui inclut npm. npm permet d'installer les dépendances et d'exécuter les commandes du projet.

### Installer le projet

Depuis le dossier du projet, ouvrez un terminal et installez les dépendances :

```bash
npm install
```

Cette commande télécharge les outils et bibliothèques nécessaires. Elle est à exécuter après avoir récupéré le projet, puis de nouveau si ses dépendances changent.

### Lancer le site pendant le développement

```bash
npm run dev
```

Cette commande démarre un serveur local. Ouvrez dans votre navigateur l'adresse affichée dans le terminal. Le serveur facilite les essais pendant que vous modifiez le code ; il ne crée pas les fichiers de production.

### Essai des cartes Red ciclorrutas, Paraderos SITP et TransMilenio

Ouvrez `/pistes.html`, `/sitp.html` ou `/transmilenio.html` pour Canvas. Ajoutez `?map=original` à chaque adresse pour comparer avec MapLibre. Le GPS nécessite HTTPS ou localhost. Tournez la carte Canvas avec deux doigts. Touchez la boussole pour remettre le nord en haut.

Avec Node.js 22 ou plus récent, `npm run dev` et `npm run build` préparent les tuiles locales. La première préparation télécharge le fond régional OpenFreeMap si le cache `data-source/streets` est absent. Les suivantes réutilisent ces données. Pour renouveler le fond, lancez `npm run tiles -- --refresh`. Les pistes proviennent de `public/data/Ciclorruta.geojson`. Les arrêts proviennent de `public/data/sitp-stops.geojson`. TransMilenio charge les secteurs visibles et demande le parcours choisi en touchant un service dans une fiche. Les trois cartes partagent les tuiles de rues. Les tuiles générées dans `public/map-tiles` sont versionnées par contenu et exclues de Git.

### Créer la version de production

```bash
npm run build
```

Vite rassemble et prépare les fichiers du site, notamment `index.html` et ceux de `src/`. Le résultat prêt à être déployé est placé dans le dossier `dist/`.

Pour prévisualiser cette version sur votre ordinateur, après la compilation, exécutez :

```bash
npm run preview
```
pour lancer sur le telephone
npm run dev -- --host

Le terminal affiche l'adresse locale à ouvrir dans votre navigateur. Cette prévisualisation sert à vérifier la version générée ; elle ne publie pas le site sur Internet.

### Essai de Rate Your Track

Ouvrez `/bici.html?map=canvas` pour la carte neutre et `/bici.html` pour la version complète.
Le sélecteur affiche les notes sur Canvas. Pour ouvrir directement la sécurité, utilisez `/bici.html?map=canvas&view=security`.
La vue neutre ne demande aucune note. Touchez une piste en vue notée pour voir sa fiche et ses commentaires approuvés.
Le bouton « Calificar tu recorrido » charge le formulaire sur Canvas. Le tracé reste local.
À l’envoi, la recherche utilise les tuiles détaillées à proximité du parcours, avec une tolérance de 80 m.
Seuls les identifiants des pistes, les critères et le commentaire sont envoyés pour modération.
En cas d’échec, garder la page ouverte pour retrouver le brouillon.
Le zoom 13 active le détail intégral des segments. Les deux niveaux conservent les identifiants de `public/data/bici-segments.js`.
Pour les avis, le serveur local relaie les requêtes vers le port 8794. Voir [la configuration locale](server/bici/README.md).
