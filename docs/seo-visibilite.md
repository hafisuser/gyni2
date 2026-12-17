# SEO, réseaux sociaux et visibilité IA — ASM

État au 1er décembre 2026. **Préparation technique, pas activation en production.** Le domaine officiel n’est pas encore arrêté. Aucun compte Google/Meta/TikTok, aucune propriété de domaine, aucun paiement ni aucune campagne publicitaire n’a été activé par ces modifications.

## 1. Ce qui est installé

| Couche | Préparé dans le dépôt | Activation / limite |
| --- | --- | --- |
| Titres et descriptions | Spécifiques à l’accueil, aux campagnes et aux appels à projets ; suivis pendant la navigation React | Réviser les textes avec l’équipe éditoriale |
| Facebook, WhatsApp, LinkedIn et autres lecteurs Open Graph | `og:type`, `site_name`, `title`, `description`, `locale`, `url`, image, format, dimensions et alternative | URL canonique et image absolue dès que le domaine est renseigné ; le rendu final reste propre à chaque plateforme |
| X / Twitter | Carte `summary_large_image`, titre, description, image et alternative ; compte éditeur facultatif | Renseigner uniquement un véritable compte officiel |
| Images | JPEG local de partage 1200 × 630, inférieur à 600 ko ; marque PNG 512 × 512 | Pas d’image externe aléatoire, pas de domaine imprimé inventé. Versionner le nom du JPEG lors d’un changement pour limiter les anciens caches |
| Google Search | Canonique, robots, sitemap XML et liens de navigation | Indexation désactivée tant que le domaine et la publication ne sont pas validés |
| Search Console / Bing / Meta / Pinterest | Emplacements de balises de vérification reconnus, vides par défaut | L’administrateur fournit les codes publics émis par chaque console et termine la vérification |
| Schema.org | Graphe JSON-LD `NGO`, `WebSite`, `WebPage` / `CollectionPage` | Généré seulement avec le domaine ; coordonnées publiques et profils officiels uniquement |
| Comptes et dossiers | HTML initial `noindex, nofollow, nosnippet`, en-têtes Vercel correspondants, exclusion du sitemap et restrictions robots | Ne remplace jamais Auth/RLS ni la protection du stockage privé |
| Pages inconnues | Page 404 dédiée, métadonnées noindex ; `404.html` générée | Statut HTTP 404 à contrôler sur l’hébergement réel |
| IA | SEO normal, données structurées et `llms.txt` descriptif facultatif | Aucune « balise de reconnaissance IA » universelle ni promesse de citation |
| Profils sociaux | URLs configurables affichées dans le pied de page et utilisées dans `sameAs` | Les anciennes ancres fictives de réseaux sociaux sont masquées tant que les comptes ne sont pas fournis |

**Pas ajouté volontairement :** meta keywords, fausses balises Instagram/TikTok/ChatGPT, faux avis, notes, agréments, statut fiscal, montants de collecte ou produits commerciaux dans le JSON-LD. Aucun Pixel Meta/TikTok, Google Analytics ou Google Tag Manager n’est installé par ce chantier.

### HTML initial et limite importante du site actuel

`scripts/seo-plugin.ts` produit des **en-têtes HTML statiques par route** : les robots de partage n’ont pas besoin d’exécuter JavaScript pour lire les balises. `src/components/Seo.tsx` synchronise ensuite les balises pendant la navigation et les changements de langue. L’ancienne description structurée au mauvais e-mail et le titre concurrent du Header ont été supprimés.

**Ce n’est pas du SSR ni un prérendu complet du contenu.** Le corps des pages demeure une application React côté navigateur. Les campagnes distantes ne sont pas interrogées au build, les modifications du catalogue restent dynamiques, et aucune fiche détaillée de campagne/programme n’est inventée. Pour une visibilité de contenu robuste sur les moteurs et assistants n’exécutant pas JavaScript, la priorité suivante est un rendu HTML public SSR/SSG relié au catalogue publié (phase J1–30 ci-dessous). Ne pas assimiler « balises lisibles » à « tout le site lisible sans JS ».

Les quatre langues de l’interface n’ont pas d’URL distincte : aucun `hreflang` trompeur. Les en-têtes initiaux sont français ; les métadonnées des pages publiques traduites suivent le choix utilisateur côté navigateur. Le catalogue projets restant majoritairement français, ses métadonnées demeurent françaises. De vraies URLs traduites nécessiteront un chantier éditorial et de routage.

## 2. Configuration quand le domaine sera choisi

Voir `.env.example`. **Les valeurs `VITE_*` sont publiques et intégrées au build.** Elles ne doivent jamais contenir de mot de passe, clé privée, secret d’application ni jeton d’accès API. Un code de vérification de domaine est public ; il ne remplace pas la connexion à la console du propriétaire.

### Étape A — garder le site en préparation

```dotenv
VITE_SITE_URL=
VITE_SEO_INDEXABLE=false
```

Résultat : aucune URL officielle devinée, pas de canonique ni de `og:url` inventée, pas de graphe identitaire avec un faux domaine, sitemap XML vide, pages publiques `noindex, follow`. L’image a alors un chemin local et **son aperçu externe n’est pas considéré comme opérationnel**.

Une fois choisi, renseigner dans `VITE_SITE_URL` l’origine HTTPS officielle, sans chemin, paramètres, port ou identifiants, puis reconstruire. L’indexation peut rester `false` pendant la recette : les URLs absolues, les canoniques et le JSON-LD peuvent ainsi être contrôlés avant ouverture.

### Étape B — vérifier les comptes et profils réels

| Variable / plateforme | Action du propriétaire |
| --- | --- |
| `VITE_GOOGLE_SITE_VERIFICATION` | Code `content` de la méthode balise HTML Search Console pour une propriété préfixe d’URL ; pour une propriété Domaine, utiliser le TXT DNS fourni par Google |
| `VITE_BING_SITE_VERIFICATION` | Code Bing Webmaster Tools, ou import/vérification via les méthodes proposées dans cette console |
| `VITE_META_DOMAIN_VERIFICATION` | Code de vérification de domaine Meta Business, si la méthode balise HTML est retenue ; DNS ou fichier HTML fourni sont d’autres possibilités |
| `VITE_PINTEREST_DOMAIN_VERIFICATION` | Facultatif, seulement si ASM utilise réellement Pinterest et réclame ce domaine |
| `VITE_SOCIAL_FACEBOOK_URL`, `INSTAGRAM_URL`, `TIKTOK_URL`, `X_URL`, `LINKEDIN_URL`, `YOUTUBE_URL` | Chaque nom est préfixé par `VITE_SOCIAL_` ; URL HTTPS complète du profil officiel, pas une URL supposée |
| `VITE_X_SITE_HANDLE` | Facultatif, identifiant public X de forme `@compte` |

**TikTok :** pour les URLs d’une application développeur, suivre la méthode DNS ou fichier signature fournie dans l’interface concernée. Pour une autre fonctionnalité Business/Ads, suivre sa méthode exacte. Ne pas réutiliser un faux tag générique. Si un fichier est demandé, placer **le vrai fichier émis** sous `public/` au chemin exigé, sans modifier son contenu, puis contrôler son accès après déploiement. Le fichier signature n’est pas créé ici sans code fourni.

**Instagram :** les profils officiels, leur lien de biographie, le domaine Meta et Open Graph sont les éléments utiles préparés ici ; aucune balise spéciale ne garantit un aperçu, une certification ou une mise en avant Instagram. La vérification du domaine Meta n’est pas le badge vérifié du compte.

**WhatsApp :** Open Graph prépare les aperçus de liens ; ce n’est ni une activation WhatsApp Business ni une vérification du numéro. La documentation officielle précise le caractère non garanti des aperçus et l’importance de balises dans le HTML initial et d’une image accessible : [documentation WhatsApp](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/).

### Étape C — préparer le vrai contenu avant indexation

1. Raccorder et tester Supabase selon `docs/supabase-integration.md`, sans exposer de clé serveur.
2. Remplacer/revoir les données de démonstration : montants, financements, dates, témoignages, logos partenaires, pays d’intervention et affirmations d’impact. Vérifier les droits d’image et le consentement des personnes représentées.
3. Valider l’identité légale, les mentions légales, la confidentialité et les modalités de don/candidature réellement applicables. Ne pas promettre de déduction fiscale ou financement non confirmé.
4. Déployer le rendu public SSR/SSG prioritaire ou accepter explicitement les limites de crawl du corps React après tests.
5. Renseigner `VITE_SITE_URL` ; régler `VITE_SEO_INDEXABLE=true` **uniquement dans l’environnement production**, puis reconstruire/déployer.

Le build refuse `true` sans domaine et en mode `VITE_CONTENT_BACKEND=local`, pour ne pas indexer le catalogue de démonstration. Le mode distant seul ne prouve pas la véracité du contenu : l’étape éditoriale reste obligatoire.

**Previews :** le build Vercel force noindex si `VERCEL_ENV` n’est pas `production`, dans le HTML **et** dans le bundle de navigation. Le serveur de développement force également noindex. Conserver une configuration `false` et, si possible, une protection d’accès pour tous les environnements de test, notamment sur tout autre hébergeur. Ne pas réutiliser un artefact de build production indexable pour une preview publique ; `vite preview` ne réécrit pas les HTML déjà compilés.

### Étape D — déploiement et recette HTTP

`vercel.json` prépare : URLs sans `.html`, redirection permanente `/projet` → `/projets`, résolution des sous-routes de comptes vers leur coquille HTML noindex et en-têtes `X-Robots-Tag` privés. Les fichiers générés doivent être servis comme **vrais documents de route**, pas remplacés par l’accueil via une réécriture SPA globale. `404.html` sert de page d’erreur personnalisée.

Aucun déploiement ni contrôle du routage Vercel hébergé n’est effectué par ces modifications. Sur un autre hébergeur, reproduire les règles dans son serveur (et retourner 404 pour une URL inconnue). Ne pas ajouter un fallback universel vers `index.html` qui donnerait les balises de l’accueil à tous les robots.

Après déploiement, contrôler avec l’URL officielle conservée localement :

```bash
# SITE est l’origine HTTPS officielle ; ne pas y placer de secret.
curl -sS "$SITE/projets"                      # titre projets, OG, canonique, JSON-LD avant </head>
curl -sS "$SITE/robots.txt"
curl -sS "$SITE/sitemap.xml"                  # 3 URLs publiques actuellement
curl -sSI "$SITE/social/asm-share-v1.jpg"      # 200, image/jpeg
curl -sSI "$SITE/projet"                     # redirection permanente vers /projets
curl -sSI "$SITE/participant/candidatures/test" # X-Robots-Tag noindex, aucune donnée privée
curl -sSI "$SITE/url-inexistante-test"        # HTTP 404
```

- Contrôler aussi les routes après connexion/navigation et après changement de langue : un seul titre, une seule canonique publique, aucun dossier dans le sitemap.
- Vérifier HTTPS, redirection des variantes www/sans www vers un seul domaine, et absence de blocage des lecteurs sociaux/CDN/WAF. N’ajouter la redirection de domaine que lorsque les noms définitifs sont connus.
- Valider le balisage dans Schema Markup Validator et les fonctionnalités compatibles dans Google Rich Results Test ; un schéma `NGO` n’implique pas un résultat enrichi spécifique garanti.
- Search Console : valider la propriété, envoyer `/sitemap.xml`, inspecter les trois URLs publiques, contrôler le HTML rendu et les exclusions. Surveiller aussi Bing Webmaster Tools.
- Meta Sharing Debugger / LinkedIn Post Inspector : inspecter les URLs, rafraîchir le cache, puis tester manuellement un partage WhatsApp. Ne pas promettre un aperçu identique selon l’application.
- Les règles robots ne sont pas un mécanisme d’authentification. Pour désindexer une URL déjà connue, prévoir une réponse `noindex` effectivement accessible au moteur ou un statut 404/410 approprié ; un `Disallow` seul ne garantit pas sa disparition.

## 3. Google Merchant Center : ne pas transformer les dons en produits

Le site présente des actions, collectes et appels à projets ; **aucun catalogue marchand de biens admissibles n’est confirmé**. Aucun flux Shopping, `Product`, `Offer`, prix, stock ou faux avis n’a donc été ajouté. La vérification du domaine Google n’équivaut pas à l’admissibilité Merchant Center. Consulter les restrictions officielles avant toute demande : [contenus Shopping non acceptés](https://support.google.com/merchants/answer/6150006?hl=en-GB).

Si ASM ouvre réellement une boutique de biens admissibles : vérifier les politiques applicables au pays ciblé, préparer fiches produits publiques, prix/devise/stock, identifiants produits réels lorsqu’applicables, images autorisées, livraison, retours, contact, paiement fonctionnel et flux conforme. Faire ensuite la validation/revendication du domaine et les contrôles Merchant. Ce chantier distinct n’est pas simulé ici. Pour la notoriété associative, envisager Google for Nonprofits / Ad Grants **uniquement après contrôle d’éligibilité**, plutôt que détourner Shopping.

## 4. Découvrabilité par les IA : leviers réels et limites

Il n’existe pas de balise universelle qui « enregistre » le site auprès de tous les assistants. Google indique que ses fondamentaux SEO restent pertinents, qu’aucun schéma spécial IA n’est requis et que `llms.txt` n’aide pas le classement Google Search : [1](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

Mesures prioritaires :

1. Publier du texte principal accessible en HTML, avec une hiérarchie H1/H2 claire, des liens réels et des URLs stables. Ne pas limiter les informations décisives à une vidéo, une modale ou une session connectée.
2. Rendre l’association identifiable : nom et coordonnées cohérents sur le site et les profils officiels, responsables éditoriaux, documents publics autorisés, sources et dates de mise à jour justifiées.
3. Publier des réponses utiles et vérifiables : qui peut candidater, où ASM intervient réellement, comment un don est utilisé, quelles pièces sont nécessaires, quelles échéances sont confirmées. Aucune fausse FAQ juste pour baliser.
4. Ajouter seulement des données structurées correspondant au contenu visible. À terme `Article`, `VideoObject`, fil d’Ariane ou événements réels selon les pages ; aucune garantie d’extrait enrichi ou de citation.
5. Éviter les textes automatisés en masse et les faux articles ou liens de réputation. Rechercher des références éditoriales authentiques auprès des partenaires et médias.
6. Contrôler les journaux serveur et le pare-feu : ne pas bloquer involontairement les robots de recherche légitimes ; vérifier les identités selon la documentation de chaque service.

`/llms.txt` est généré comme **index informatif facultatif**, fondé sur les pages publiques et les coordonnées réelles. Sans domaine/activation, il indique explicitement la préparation et les limites des données de démonstration. Il ne contient aucun dossier, ne confère aucun droit d’accès et ne remplace ni sitemap, ni robots, ni contenu public rendu. Son adoption par les assistants n’est pas garantie.

### Recherche IA et entraînement sont deux décisions différentes

Les règles génériques actuelles de `robots.txt` ne créent pas de groupe spécifique à un fournisseur : les robots conformes héritent de `User-agent: *`, y compris des restrictions des espaces privés. Aucun mécanisme universel d’opt-out d’entraînement n’est présumé.

Par exemple, la documentation distingue `OAI-SearchBot` (recherche), `GPTBot` (contenus susceptibles de servir à l’entraînement) et `ChatGPT-User` (lecture déclenchée par un utilisateur) : [1](https://developers.openai.com/api/docs/bots). Le choix de limiter l’entraînement doit être validé séparément par ASM, puis traduit dans les règles pertinentes de chaque fournisseur. Autoriser un robot ne garantit jamais une citation.

Si un groupe spécifique de recherche est ajouté plus tard, **y répéter toutes les exclusions privées** : il ne faut pas supposer qu’il hérite automatiquement du groupe `*`. Et même les règles robots ne protègent pas contre tous les clients ; les données personnelles restent derrière Auth/RLS et des URLs de stockage privées.

## 5. Plan d’action sur 90 jours

Les jours commencent au lancement du chantier, pas à une date de publication fictive. L’ouverture à l’indexation dépend des prérequis, pas du calendrier seul.

| Période | Priorité / actions | Responsable proposé | Validation mesurable |
| --- | --- | --- | --- |
| J1–7 | Choisir domaine et variantes, confirmer identité/profils officiels ; contrôler les promesses et supprimer les chiffres de démo ; valider les règles confidentialité/consentement | Direction ASM + éditorial + technique | Domaine choisi ; inventaire des contenus publics validé ; aucune donnée de démo présentée comme preuve |
| J8–15 | Mettre en place SSR/SSG des pages publiques reliées au catalogue validé ; prévoir actualisation/invalidation après modification admin ; ne jamais intégrer sessions, messages ni pièces privées au HTML/cache public | Technique | Sans JS, accueil/catalogues lisibles ; fiches publiques tests à jour après modification ; tests de non-exposition privée |
| J16–30 | Publier de vraies pages détaillées par campagne et programme avec URL stable, objectifs, conditions, dates confirmées, CTA et liens internes ; enrichir sitemap/OG ; finaliser vérifications et indexation production | Technique + éditorial | 100 % des pages retenues retournent 200, canonique correcte, contenu public fidèle ; 404/redirects validés ; sitemap accepté, sans garantie d’indexation |
| J16–30 | Performance mobile : découper les espaces privés en chargement différé, réduire le JS initial, optimiser/lazy-loader les images hors écran, réserver leurs dimensions, alléger la vidéo du hero et les polices | Technique | Mesure de départ Lighthouse + suivi réel ; viser LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 au 75e percentile quand les données terrain seront suffisantes |
| J31–45 | Écrire les pages de confiance (présentation, gouvernance vérifiée, contact, modalités de soutien et candidatures), 2 guides utiles et une FAQ réellement visible | Éditorial ASM | Pages relues et datées ; sources et auteur/responsable ; navigation claire, aucun agrément ou avantage fiscal inventé |
| J31–60 | Cadence proposée : 2 publications sociales utiles/semaine et 2 vidéos courtes/mois ; réutiliser une action documentée en formats Facebook/Instagram/TikTok/LinkedIn adaptés ; liens UTM sans donnée personnelle | Communication | Calendrier exécuté, liens fonctionnels, droits d’image documentés, visites qualifiées par canal ; aucune promesse de portée |
| J46–60 | Nouer 5 à 10 prises de contact avec partenaires/médias pertinents ; obtenir citations et liens authentiques ; fiche locale seulement si présence réelle et activité admissible | Direction + communication | Références vérifiables, coordonnées cohérentes, pas d’achat de liens ni de fausses implantations |
| J61–75 | Analyser requêtes, pages exclues, clics, CTR et conversions réelles ; corriger titres et parcours à partir des données ; tester rendus IA et partages | SEO + technique | Tableau mensuel, anomalies traitées, journal des tests sans assimiler une réponse IA ponctuelle à une visibilité garantie |
| J76–90 | Développer les contenus qui répondent aux questions réelles ; décider de vraies URLs multilingues, traductions complètes et hreflang réciproques ; auditer sécurité/performance/confidentialité | Direction + éditorial + technique | Bilan à 90 jours et priorités du trimestre suivant ; objectifs chiffrés fondés sur une mesure initiale réelle |

### Tableau de bord proposé

- **Hebdomadaire, technique :** disponibilité, erreurs 404/5xx, URLs exclues, fraîcheur du sitemap et des contenus rendus, tests d’accès privé, Core Web Vitals disponibles.
- **Mensuel, acquisition :** impressions/clics/CTR Search Console, requêtes marque/hors marque, pages d’entrée ; Bing ; visites provenant des liens sociaux et des référents IA lorsqu’ils sont identifiables.
- **Mensuel, utilité :** clics vers les campagnes, candidatures effectivement enregistrées, prises de contact réellement reçues ; mesurer des dons uniquement depuis un paiement serveur confirmé, jamais depuis un clic ou une simulation locale.
- **IA, qualitatif :** petit jeu stable de questions, date/service interrogé, exactitude des réponses et URLs citées. Ne pas prétendre mesurer toute la visibilité IA ; les référents et réponses peuvent être incomplets/variables.
- Avant des outils de suivi : choisir une solution appropriée, minimiser les données, définir rétention et mentions d’information, vérifier les obligations de consentement applicables. Les pixels publicitaires nécessitent un chantier dédié ; rien n’est déclenché ici.

## 6. Maintenance et tests

Sources : `src/lib/seo.ts`, `scripts/seo-plugin.ts`, `src/components/Seo.tsx`, `vercel.json`, `.env.example`. Les images livrées sont versionnées ; `scripts/generate-social-images.py` permet de les reproduire avec Pillow et DejaVu Sans, sans dépendance Python pour lancer le site.

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Les tests SEO couvrent la préparation sans domaine, l’activation contrôlée, les routes privées/inconnues, les alias et langues, la sécurité de sérialisation, les balises par route, les codes de vérification, le sitemap, les images et les règles de déploiement déclarées. Ils ne remplacent pas une recette de l’hébergement, des consoles ou du catalogue distant.

À maintenir : chaque nouvelle page publique doit avoir contenu/titre/canonique/images cohérents, être intégrée explicitement au sitemap si indexable, et avoir un statut HTTP correct. Ne pas ajouter les paramètres de filtres/UTM ou dossiers privés au sitemap. N’émettre `lastmod` que depuis une date réelle de modification substantielle du contenu.

### Références officielles complémentaires

- [Open Graph et recommandations Meta](https://developers.facebook.com/documentation/sharing/webmasters)
- [Vérification de domaine Meta](https://developers.facebook.com/documentation/sharing/domain-verification/verifying-your-domain)
- [Enregistrement et vérification d’application TikTok](https://developers.tiktok.com/docs/en/getting-started-create-an-app)
- [Données structurées Google](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data)

## 7. Ce qu’il reste à fournir à l’activation

1. Domaine HTTPS définitif et choix www/sans www.
2. Codes publics de vérification ou accès propriétaire aux consoles/DNS ; **aucun mot de passe ni jeton API à envoyer dans le chat**.
3. URLs exactes des profils officiels.
4. Validation des contenus réels, de l’identité et des modalités légales.
5. Validation du raccordement distant et du chantier SSR/SSG public ; recette HTTP du déploiement.
6. Choix séparé sur les outils de mesure, le consentement et les règles relatives à l’entraînement des IA.

## Validation locale de cette livraison

- Suite automatisée : **49 tests réussis**, dont 11 tests SEO ajoutés.
- TypeScript : application et configuration Vite valides. ESLint : aucune erreur, quatre avertissements Fast Refresh préexistants.
- Build standard sans domaine : réussi ; en-têtes de préparation, sitemap vide, images locales copiées.
- Build de test avec `VERCEL_ENV=preview` et drapeau d’indexation volontairement `true` : noindex maintenu dans les documents et après exécution du bundle ; aucun domaine de test ajouté aux paramètres de production.
- Navigateur Chromium : balises initiales par route et lisibles sans JS, navigation React sans doublon, comptes privés, 404, langues, JSON-LD au bon contact et aucun faux lien de profil.
- Non-régression candidature : six étapes, aperçu complet, titre d’impression, PDF, préparation d’e-mail, historique, mobile, persistance et isolation des comptes contrôlés. Retour depuis l’aperçu sans écraser le titre de la nouvelle page.
- Avertissement restant : le bundle principal dépasse 500 ko ; son découpage figure parmi les priorités performance. Aucun score Lighthouse, délai d’indexation, classement ou niveau de visibilité externe n’est revendiqué.

Ces contrôles sont locaux. Le déploiement Vercel, le DNS, les vérifications de propriété, les robots distants et les consoles externes restent à recetter avec le domaine définitif.
