# Amour Solidarité Mondial — site et espaces membres

React 18, TypeScript, Vite et Tailwind. Le mode courant est une **démonstration locale**, pas un service de paiement ni de dépôt de dossiers en production.

## Référence de mise à jour commune

Voir **[l’état consolidé des corrections et des activations restantes](docs/etat-consolide.md)**.
Le diagnostic technique `/version.json` indique le commit, la branche et les
modifications locales éventuelles. Aucun repère de version n’est affiché dans
l’interface publique.

## Démarrer

Node.js 22.12+ (ou version compatible avec Vite 7) et npm :

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

Sans configuration, le site utilise les catalogues initiaux et le stockage local du navigateur. Les comptes démo affichés à la connexion sont destinés uniquement aux tests ; ne pas utiliser de données ou mots de passe réels dans ce mode.

## Contrôles

```sh
npm run validate
npm audit --omit=dev
```

## Audit et intégration de la base

- **[Petit audit du site](docs/audit-site-2026-12-01.md)** : périmètre, constats, corrections et priorités.
- **[Guide central d’intégration Supabase](docs/supabase-integration.md)** : état des connecteurs, neuf migrations, configuration, droits, seed, rôles, sauvegarde et recette.
- **[Premier administrateur réservé](docs/first-administrator.md)** : `contact@amour-solidarite.org`, confirmation d’e-mail et attribution automatique unique côté base.
- **[Contrats des services serveur à implémenter](docs/supabase-api-contracts.md)** : inscriptions, bénévolat, newsletter, dossiers/fichiers, paiements et e-mails.

Les exemples `.env.example` (public) et `.env.server.example` (serveur uniquement) ne contiennent aucun secret. Ne jamais mettre de clé privilégiée dans `VITE_*`. Le changement de mode exige un redémarrage/build et ne raccorde pas les services encore manquants. Aucune migration distante ni création de projet n’est lancée automatiquement.

## Guides par fonction

- [Catalogues et administration](docs/admin-content.md)
- [Profils, messages et notifications](docs/member-workspace.md)
- [Candidatures, PDF et e-mail manuel](docs/project-applications.md)
- [Compte donateur](docs/donor-workspace.md)
- [Compte commercial](docs/commercial-workspace.md)

## SEO, réseaux sociaux et visibilité IA

Voir [le guide et le plan sur 90 jours](docs/seo-visibilite.md). Les métadonnées
sont générées dans le HTML de chaque route publique ; domaine et vérifications
restent configurables dans `.env.example`. Sans domaine officiel, le site reste
`noindex`, sans canonique inventée ni sitemap indexable. Aucun pixel publicitaire
n’est ajouté. Le corps React reste côté client : un rendu public SSR/SSG est
prévu dans le plan pour améliorer la découvrabilité du contenu sans JavaScript.

## Demandes d’aide / accompagnement

La carte « Besoin d’aide ou d’accompagnement ? » ouvre un formulaire sans compte
(nom, e-mail, téléphone, texte et pièce jointe facultative). Une API serveur
prépare l’envoi réel à `contact@amour-solidarite.org` via Resend, avec limitation
anti-abus distribuée. **L’envoi distant n’est pas activé sans les paramètres
serveur** : aucun succès n’est simulé. Voir le [guide d’activation et de recette](docs/demandes-accompagnement.md)
et `.env.server.example`. En développement, lancer aussi `npm run dev:contact`.

## Aperçu WebContainer et synchronisation Git

Un aperçu WebContainer déjà ouvert doit synchroniser ses fichiers avec la branche
`arena/9384988f-giniya` ; le nom de branche seul ne garantit pas une copie à jour.
Voir [la procédure sans écrasement des modifications](docs/synchronisation-webcontainer.md).
