# État consolidé des corrections ASM

Ce document est le point de référence commun pour l’équipe, le dépôt Git et la recette des aperçus. **Il décrit le code intégré, pas une activation automatique de tous les services distants.**

## 1. Référence commune

- Branche de travail : `arena/9384988f-giniya`.
- Historique Bolt jusqu’à `c74e482…` et historique Arena jusqu’à `18b71c7…` réunis par `7fc72a9…`, sans rebase, écrasement ou push forcé.
- Le commit de consolidation qui contient ce document conserve ces deux historiques. Sa référence exacte se consulte avec `git rev-parse HEAD` ; elle n’est pas inscrite dans le document lui-même pour éviter un identifiant auto-référent inexact.
- Aucune fusion de la pull request vers `main` n’est effectuée par cette consolidation.
- Pour connaître la version réellement servie : `/version.json` (sans mention dans l’interface publique). Le même nom de branche ne garantit pas le même commit ni les mêmes modifications locales.

## 2. Compilation des fonctionnalités et corrections

| Domaine | État intégré au code | Guide / réserve d’activation |
| --- | --- | --- |
| Catalogue des programmes | Onze appels à projets illustrés, détails et accès à la candidature ; catalogue sur `/projets` | [Candidatures](project-applications.md) ; les contenus réels restent à valider avant publication indexable |
| Candidature | Parcours commun en six étapes, inscription/connexion préalable, validations, pièces conditionnelles et historique local | Le dépôt serveur complet des dossiers reste à raccorder ; ne pas confondre enregistrement local et dépôt distant |
| Aperçu du dossier | Réponses complètes, impression/PDF, historique et préparation d’e-mail à ASM | E-mail manuel : l’utilisateur joint lui-même le PDF/les justificatifs ; pas de livraison automatique présumée |
| Comptes | Espaces admin, participant, donateur et commercial, palettes distinctes, profils, messagerie/notifications et fonctions propres à chaque espace | [Guide central Supabase](supabase-integration.md) et guides par espace : distinguer mode local et connecteurs distants |
| Administration des catalogues | Gestion des campagnes et appels, données communes aux pages publiques, validation, versions et audit | [Administration](admin-content.md) ; migrations et droits hébergés à recetter |
| Coordonnées | Téléphone `+33 7 48 26 54 49`, contact public `contact@amour-solidarite.org` | Ne pas inventer de domaine de production ou de profil social à partir de l’e-mail |
| Premier administrateur | Adresse réservée, confirmation d’e-mail requise, attribution à usage unique, état privé, absence de réarmement | [Premier administrateur](first-administrator.md) ; l’existence du SQL ne prouve pas son application distante |
| Sécurité Supabase Bolt | Deux migrations de privilèges conservées à l’identique ; fonctions de déclencheur verrouillées, exceptions RLS/CHECK maintenues | Neuf migrations au total ; tests des ACL et des écritures autorisées. Aucun script distant exécuté par cette consolidation |
| SEO et réseaux sociaux | Titres/descriptions par route, Open Graph, cartes X, image locale, canoniques configurables, graphe JSON-LD, vérifications de plateformes et fichiers robots/sitemap | [Plan SEO sur 90 jours](seo-visibilite.md) ; pas de domaine officiel imposé, indexation non activée par défaut, aucun pixel publicitaire |
| Visibilité IA | Bonnes pratiques, données structurées véridiques et `llms.txt` informatif | Pas de balise IA universelle, pas de garantie de citation. Le corps React reste côté client : SSR/SSG public encore recommandé |
| Demande d’accompagnement | Carte « Besoin d’aide ou d’accompagnement ? », fenêtre sans compte : nom, e-mail, téléphone, texte, fichier facultatif ; bouton « Envoyer » | [Demandes](demandes-accompagnement.md) ; formulaire visuel et API présents, mais Resend/Upstash et l’origine doivent être configurés pour l’envoi réel |
| Diagnostic de version | Diagnostic technique `/version.json`, sans affichage public de version ; fichier avec commit complet, branche, date de génération et indicateur de modifications locales | Aucun chemin, nom de fichier local ou secret exposé ; pas une preuve de synchronisation avec GitHub ni de déploiement des services |

Les autres formulaires qui utilisent encore le simulateur historique `src/lib/mail.ts` ne sont pas transformés en services d’envoi réels par le nouveau formulaire d’accompagnement.

## 3. Contrôle de version à tous les niveaux

### Dépôt local

```bash
git branch --show-current
git status --short
git rev-parse HEAD
```

### GitHub

```bash
git ls-remote origin refs/heads/arena/9384988f-giniya
```

Le SHA doit être identique au `HEAD` local après un push réussi. Ne pas conclure à une synchronisation à partir du nom de branche seul.

### Aperçu WebContainer / site compilé

Ouvrir `/version.json` sur **l’adresse exacte utilisée pour consulter le site**. Le repère visible de version a été retiré à la demande d’ASM.

- `revision` : commit au moment du build ; en développement, relu depuis Git à chaque requête de diagnostic.
- `branch` : branche connue de l’environnement, ou `null` si elle ne peut être identifiée.
- `dirty: true` : des fichiers étaient modifiés/non suivis dans la copie ; le SHA seul ne décrit donc pas tous les fichiers utilisés.
- `dirty: false` : copie Git propre lors du diagnostic/de la compilation ; ce n’est pas une vérification distante de GitHub.
- `dirty: null` ou `revision: null` : information indisponible, jamais remplacée par une version supposée.
- `generatedAt` : date du diagnostic en développement, ou de la génération de l’artefact de build en production ; ce n’est pas une date d’application des migrations.

Le diagnostic est consultable directement ; après une synchronisation, recharger `/version.json`. Un environnement sans Git peut utiliser les métadonnées Git fournies par Vercel ; sinon la version reste explicitement non identifiée. Un ancien aperçu sans ce nouveau fichier doit d’abord être synchronisé. Le fichier n’est pas un mécanisme d’authentification, de détection d’intrusion ni une attestation de déploiement.

**Un build déjà produit conserve l’identifiant du commit qui l’a compilé.** Il faut reconstruire après un nouveau commit pour qu’il affiche sa nouvelle référence. Ne pas copier `dist/` dans Git pour tenter de synchroniser les sources.

Procédure complète, y compris modifications locales et refus de fast-forward : [Synchronisation WebContainer](synchronisation-webcontainer.md).

## 4. Validation unifiée

```bash
npm ci
npm run validate
```

`validate` exécute dans l’ordre : contrôle syntaxique des variables publiques Supabase, TypeScript, tests automatisés, ESLint et compilation Vite. Aucun secret serveur n’est requis pour cette validation locale ; aucun message réel ni migration distante n’est envoyé par les tests.

Les avertissements Fast Refresh préexistants et la taille du bundle principal ne sont pas assimilés à des erreurs résolues. Ils restent des éléments à traiter séparément.

## 5. Pour être réellement au même niveau

- [ ] Le terminal du projet et GitHub montrent le même commit sur la branche convenue.
- [ ] Les modifications locales de l’aperçu sont identifiées et préservées, jamais écrasées pour obtenir artificiellement un statut propre.
- [ ] L’aperçu a synchronisé les fichiers, ses dépendances et son serveur Vite ; le diagnostic technique correspond à la copie attendue.
- [ ] La première carte de « Passons à l’action » affiche le nouveau texte, et son bouton ouvre la fenêtre sans compte.
- [ ] Le diagnostic des services est fait séparément : la fenêtre ne prouve pas que les e-mails partent ; le SQL dans Git ne prouve pas une migration hébergée ; le push ne prouve pas un déploiement.
- [ ] Les paramètres Resend/Upstash, le domaine officiel, les vérifications SEO, les migrations distantes et les services encore manquants sont activés seulement après configuration sécurisée et recette.

Cette consolidation ne crée ni domaine, ni compte fournisseur, ni secret hébergé et ne synchronise pas directement une session WebContainer externe.

## 6. Résultat des contrôles de cette consolidation

- `npm run validate` réussi : contrôle de configuration, TypeScript application/configuration, **65 tests automatisés**, ESLint sans erreur et compilation Vite.
- Les quatre avertissements Fast Refresh préexistants et l’avertissement de taille du bundle restent présents ; ils ne sont pas masqués par la nouvelle commande.
- Diagnostic de version vérifié dans le navigateur : SHA/branche/état local conformes à Git, réponses GET/HEAD sans cache en développement, méthode POST refusée, ancien repère lisible à 375 et 1440 px avant son retrait ultérieur. Une réponse de diagnostic invalide n’empêche pas l’affichage du site.
- Non-régression de la demande d’accompagnement : ouverture sans compte, validations, refus réel du serveur non configuré sans faux succès, maintien de la saisie/fichier sur erreur, vérification de signature, transmission du fichier avec transport mocké, réessai stable, protection contre les doubles clics, fermeture et effacement contrôlés. Aucun e-mail réel envoyé.
- Les résultats ci-dessus ne prouvent pas la synchronisation du WebContainer externe. Comparer sa version après récupération de ce commit reste une étape indispensable.

### Retrait du repère visible

À la demande d’ASM, la mention de version dans le pied de page et son composant ont été retirés. Le diagnostic `/version.json` et ses tests restent disponibles, sans requête automatique depuis le pied de page. Les contrôles navigateur du repère visible consignés ci-dessus décrivent sa validation antérieure, pas une fonctionnalité encore affichée.
