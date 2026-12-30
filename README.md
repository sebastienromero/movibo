# Movibo

Les quatre cartes utilisent le moteur Canvas et les tuiles de rues en commun. Tourner et zoomer avec deux doigts, puis toucher la boussole pour rétablir le nord. Le GPS nécessite HTTPS ou localhost.

## Développement

Utiliser Node.js 22.13 ou plus récent. Lancer `npm ci` puis `npm run dev`. Pour tester sur téléphone depuis le même réseau, lancer `npm run dev -- --host`.

- `/pistes.html` affiche le réseau cyclable.
- `/sitp.html` affiche les arrêts et les services.
- `/transmilenio.html` charge le parcours choisi depuis la fiche de la station.
- `/bici.html` ouvre la vue neutre. Ajouter `?view=security` pour afficher les notes de sécurité.

## Préparation des cartes

Les commandes de développement et de compilation préparent les tuiles locales. Au premier lancement, elles téléchargent le fond régional OpenFreeMap. Les suivantes réutilisent le cache `data-source/streets`. Pour renouveler le fond, lancer `npm run tiles -- --refresh`.

Les données sources de `public/data` restent hors du site compilé. Vite utilise `static/` pour les images, les règles Cloudflare Pages et les tuiles versionnées de `static/map-tiles`. Les fichiers générés sont exclus de Git.

## Avis sur les pistes

La vue neutre ne demande aucune note. Touchez une piste en vue notée pour voir sa fiche et ses commentaires approuvés.
Le bouton « Calificar tu recorrido » charge le formulaire sur Canvas. Le tracé reste local.
À l’envoi, la recherche utilise les tuiles détaillées à proximité du parcours, avec une tolérance de 80 m.
Seuls les identifiants des pistes, les critères et le commentaire sont envoyés pour modération.
En cas d’échec, garder la page ouverte pour retrouver le brouillon.
Le zoom 13 active le détail intégral des segments. Les deux niveaux conservent les identifiants de `public/data/bici-segments.js`.
Pour les avis, le serveur local relaie les requêtes vers le port 8794. Voir [la configuration locale](server/bici/README.md).

## Vérification locale

```sh
node --test server/bici/api.test.mjs
npm run build
npm run preview
```

Le résultat de la compilation se trouve dans `dist/`. La prévisualisation locale ne publie rien.
