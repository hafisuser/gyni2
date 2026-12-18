# Petit audit du site ASM

**1er décembre 2026 — version de travail de `dionisse/giniya`, branche `arena/9384988f-giniya`.**

## Synthèse

Le socle visuel et les principaux parcours de démonstration sont fonctionnels. Les pages et les quatre espaces vérifiés ne présentent pas de débordement horizontal aux largeurs contrôlées, et aucune erreur JavaScript non interceptée n’a été relevée dans ces parcours. **Le site n’est cependant pas prêt pour une collecte réelle de données, de dossiers ou de paiements.** Le principal chantier restant est le raccordement des parcours serveur, pas le dessin des tableaux de bord.

Le dossier `docs/supabase-integration.md` centralise désormais les migrations, droits, réglages, contrats et étapes de recette. Il ne faut pas confondre « schéma préparé » et « service activé ».

## Périmètre et limites de la visite

- Visite automatisée réelle dans Chromium de la version de travail : accueil `/`, `/campagnes`, `/projets`, `/tous-les-campagnes`, `/connexion`, puis admin, participant, donateur et commercial.
- Écrans contrôlés : **375, 768 et 1440 px**. Redirection des quatre espaces vers la connexion pour un visiteur ; affichage après ouverture d’une session de démonstration de chaque espace.
- Parcours de non-régression distincts : gestion CMS, candidat/aperçu, profil/messages/notifications, dons simulés, CRM commercial et boutons de campagnes.
- Vérifications source, compilation, TypeScript, lint, migrations PostgreSQL embarquées, RLS et dépendances npm.
- Les médias, vidéos et polices distants ont été bloqués dans le navigateur de test par la politique réseau. Leur disponibilité, leur rendu final et leur impact de performance réel ne sont donc **pas certifiés**.
- Aucun domaine de production fourni ou identifié pour ce dépôt. Les recherches Vercel filtrées « giniya », sur le compte et l’équipe accessibles, n’ont trouvé aucun projet de ce nom. Cela ne prouve pas l’absence du site sous un autre nom. Aucun déploiement ni paramètre distant n’a été modifié.
- Pas d’audit d’intrusion, de certification RGAA/WCAG, de mesure Lighthouse/Core Web Vitals, ni de contrôle juridique/comptable. Le statut HTTP et les règles de rafraîchissement du vrai hébergeur restent à vérifier sur son URL.

## Points positifs

- Structure cohérente entre espaces, avec palette distincte et affichage mobile sans débordement sur les écrans testés.
- Boutons de campagnes corrigés précédemment : libellés complets, place préservée pour les flèches.
- Téléphone public cohérent : **+33 7 48 26 54 49**, lien `tel:` et données structurées.
- Catalogues administrables, révisions/conflits gérés, mises à jour locales synchronisées entre onglets et adaptation Supabase déjà présente.
- Séparation des comptes dans les connecteurs, messages internes, notifications et CRM calculé depuis les fiches réelles enregistrées, pas des exemples préremplis.
- Préparation existante de RLS, Storage privé et registre financier sans écriture directe du navigateur.
- Les candidatures locales distinguent clairement dossier enregistré sur l’appareil, PDF à imprimer et e-mail préparé manuellement.

## Constats et actions prioritaires

| Priorité | Constat | Traitement / suite |
| --- | --- | --- |
| **P0 avant production** | Auth locale, anciennes inscriptions/donateurs pouvant conserver des mots de passe démo en clair, sessions et rôles modifiables côté navigateur | Ne pas recueillir d’identifiants réels dans ce mode. Le mode Supabase refuse la connexion démo, mais les nouveaux parcours d’inscription et de récupération restent à réaliser. Aucun compte/mot de passe local à importer. |
| **P0 avant production** | Dossiers et fichiers toujours dans IndexedDB, y compris avec le mode distant | Schéma et buckets privés préparés dans cette série ; API, validation métier serveur, antivirus, stockage et raccordement UI encore nécessaires. |
| **P0 avant production** | Paiements, mensualités et e-mails encore simulés ; certains anciens textes publics affirmaient « paiement réussi » / « e-mail envoyé » | **Textes publics corrigés**, avertissement de démonstration ajouté et redirection donateur corrigée. Backend prestataire, webhook signé, rapprochement, worker et confirmations réelles restent à implémenter. |
| **P0 corrigé dans la préparation** | La migration historique autorisait les insertions anonymes de dons déclaratifs et de bénévolat ; collision de nom avec la nouvelle table préparée | Migration corrective **en avant**, sans modifier l’historique : archives renommées, données conservées, droits/politiques ouverts révoqués, nouvelle table de bénévolat fermée aux écritures client. Test de toute la chaîne de migrations, pas seulement de migrations isolées. Ne sera effectif à distance qu’après application. |
| **P1 corrigé** | Newsletter : succès affiché sans stockage ni envoi | Affichage explicite d’indisponibilité en quatre langues ; aucune adresse enregistrée/transmise. Double opt-in et désinscription spécifiés, pas encore raccordés. |
| **P1 corrigé** | Bénévolat : tentative d’écriture directe sans consentement/anti-abus ni backend opérationnel | Suppression de la tentative d’insertion anonyme ; message explicite d’indisponibilité et orientation vers les coordonnées du site. Futur endpoint sécurisé spécifié. |
| **P1 avant ouverture** | Mentions de confidentialité, consentement distant, conservation/purge et règles de financement à formaliser | Validation ASM indispensable ; ne pas considérer le consentement au stockage local comme une autorisation de transfert serveur. Aucun délai de conservation arbitraire ajouté. |
| **P1 partiellement corrigé** | Audit npm initial : **14 alertes**, dont **1 critique et 8 hautes** | Mises à jour compatibles du lockfile : **3 modérées restantes**, aucune haute/critique. `npm audit --omit=dev` : **0 alerte** au contrôle final. Les 3 restantes concernent la chaîne de build Tailwind → Sucrase → glob/minimatch ; prévoir une mise à niveau dédiée/testée plutôt qu’un forçage majeur aveugle. |
| **P2 corrigé** | Lien Contact de l’accueil vers `#contacts` sans cible | Cible ajoutée sur les coordonnées réelles du pied de page. |
| **P2 corrigé** | Clé `campaigns.title` absente, pas de titre principal sémantique sur `/campagnes` | Traduction dans les quatre langues et accroche principale en `h1`. |
| **P2 corrigé** | Métadonnées Open Graph/Twitter dupliquées, dont une image de générateur | Suppression des doublons/de l’image générique ; une déclaration par type conservée. |
| **P2 partiellement corrigé** | Champs publics nom/e-mail sans nom accessible explicite | Libellés accessibles ajoutés sur les formulaires publics concernés ; une recette clavier/lecteur d’écran complète reste nécessaire. |
| **P2 à finaliser** | Liens sociaux vers `#facebook`, `#instagram`, `#twitter`, `#linkedin`, sans destination réelle | Fournir les profils officiels ASM avant de remplacer les liens ; aucun compte social inventé. |
| **P2 à optimiser** | Bundle principal d’environ **907 ko non compressé / 253 ko gzip** | Avertissement Vite >500 ko. Prévoir lazy loading des espaces/formulaires et revue des médias/animations, puis mesures réelles sur le domaine cible. Aucun score de performance inventé. |
| **P2 à contrôler sur l’hébergeur** | Routage SPA, origines Auth, configuration de retour, en-têtes de sécurité et URLs de production non vérifiés | Checklist d’intégration préparée ; ne pas exposer arbitrairement des clés/origines ni appliquer une CSP non testée cassant les médias. |

Les anciennes statistiques de démonstration, témoignages et annonces de financement doivent aussi être validés éditorialement par ASM avant publication comme informations vérifiées.

## Préparation Supabase livrée

- Configuration locale CLI sans inscription publique, séparation des variables publiques/serveur et exclusion des fichiers de secrets du suivi Git.
- Contrôle de configuration sans réseau ; blocage du démarrage/build pour une configuration distante invalide ou une clé serveur identifiable dans `VITE_*`.
- Migration complémentaire pour demandes de compte, bénévolat, newsletter, dossiers, pièces/scans, événements, file d’envoi et déduplication de webhooks. Écritures nouvelles réservées au serveur ; aucune ouverture anonyme pour faire fonctionner artificiellement un bouton.
- Buckets privés de quarantaine et documents ; lecture des seuls documents déclarés sains pour le propriétaire ou l’administration.
- Script d’attribution de rôle sur un utilisateur Auth réel : simulation par défaut, écriture explicite, aucune collecte de mot de passe.
- Générateur de types atomique à exécuter après migration sur une vraie pile locale/hébergée ; pas de types prétendument générés depuis une base inexistante.
- Contrôle SQL de structure/privilèges en lecture seule et tests RLS sur la chaîne complète, avec conservation des anciennes lignes.
- Guide de recette, procédures de seed, migration des données locales sans faux paiements, sauvegarde/restauration et retour arrière.
- CI sans secret et sans déploiement automatique.

## Validation exécutée après les corrections

- `npm ci` : installation reproductible depuis le lockfile mise à jour.
- **34 tests réussis** : formulaires/données existants et nouveaux contrôles de configuration, rôles et chaîne complète des six migrations.
- `npm run typecheck` : application **et configuration Vite** validées.
- `npm run lint` : aucune erreur ; quatre avertissements React Fast Refresh préexistants.
- `npm run build` : réussi ; avertissement de taille du bundle conservé et documenté.
- `npm audit --omit=dev` : zéro alerte. Audit complet : trois modérées d’outillage restantes, aucune haute/critique.
- Garde de build testé avec configuration distante incomplète et fausse clé serveur : compilation refusée sans affichage de la valeur.
- Corrections publiques vérifiées dans les quatre langues : newsletter sans conservation d’adresse ni faux succès, Contact, métadonnées uniques, titre `h1`, avertissement et redirection donateur.
- Non-régressions navigateur réussies : CMS, membre, donateur, commercial, libellés des campagnes et candidature complète → aperçu/PDF → historique.

**Non exécutés** : pile Docker/CLI Supabase, application distante des migrations, génération depuis une vraie base, provisionnement réel, tests de livraison SMTP/paiement/antivirus et audit du domaine public. Ces étapes restent dans la checklist de recette.

## Décision recommandée

**Prêt pour une recette technique Supabase fermée, pas pour une ouverture complète aux données et paiements réels.**

Ordre conseillé :

1. Créer/identifier le projet Supabase de recette, appliquer les six migrations et choisir le catalogue initial.
2. Provisionner de vrais comptes de test, tester Auth/RLS/Storage entre deux comptes et une session anonyme.
3. Raccorder inscriptions et dossiers via les services sécurisés spécifiés ; conserver ou désactiver les parcours encore incomplets.
4. Choisir/configurer les fournisseurs de paiement et d’e-mail, puis tester leurs événements réels en sandbox.
5. Valider politique de données, mentions et coordonnées officielles ; faire une recette sur l’URL publique réelle et tester une restauration avant bascule.

Voir **`docs/supabase-integration.md`** pour la procédure opérationnelle et **`docs/supabase-api-contracts.md`** pour les services manquants.
