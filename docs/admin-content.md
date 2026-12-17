# Gestion des campagnes et appels à projets

> Raccordement : voir le guide central [`supabase-integration.md`](supabase-integration.md), notamment l’ordre complet des **neuf migrations**, le traitement des tables historiques et les services encore non raccordés. Les descriptions locales ci-dessous ne constituent pas une activation distante.

## État et périmètre

La gestion des **deux catalogues** est prête pour un raccordement Supabase à la fin du site. Aucune base externe n’a été créée, aucune migration distante n’a été exécutée et aucune variable de déploiement n’a été modifiée.

- `/admin` → **Gestion des contenus** : création, édition et suppression avec confirmation.
- Campagnes : textes FR/EN/DE/ES, catégorie, image (URL HTTPS ou chemin local), responsable, date, objectif, montant collecté, soutiens, jours restants et mise en vedette.
- Progression = montant collecté / objectif. Modifier le pourcentage ajuste le montant collecté, à l’arrondi du centime. Les dépassements de 100 % sont autorisés ; les barres visuelles restent plafonnées.
- Appels à projets : titre, image et texte alternatif, catégorie, enveloppe, résumé, candidats et projets éligibles, conditions, modalités et fourchette de financement, introductions et conclusion.
- Les montants du récapitulatif et les compteurs sont recalculés depuis le catalogue actif. Les identifiants sont stables, indépendants du titre ; l’ajout n’écrase pas les programmes existants. Le sous-total historique des programmes 4–11 reste limité à ces identifiants.
- Les images ne sont **pas téléversées** : le champ attend une image déjà hébergée. Un bucket et une interface d’upload ne sont pas inclus.

### Mode local (actuel)

Sans configuration, le catalogue initial provient de `src/lib/campaigns.ts` et `src/lib/projects.ts`. La première mutation conserve l’ensemble des catalogues dans `localStorage` (`asm-content-v1`), avec une version par contenu. Un catalogue volontairement vidé reste vide, sans réapparition des valeurs initiales.

Les changements apparaissent sur `/campagnes`, `/projets` (alias `/projet`), `/tous-les-campagnes`, la section campagnes de l’accueil et les campagnes du compte donateur. Les onglets d’un **même navigateur, sur la même origine**, se synchronisent ; cela ne publie rien chez les autres visiteurs. Effacer le stockage de ce site efface les changements locaux. Une URL d’aperçu différente possède son propre stockage.

Les erreurs de stockage ou de validation sont affichées, sans annoncer de succès ni remplacer silencieusement les données. Les changements non enregistrés déclenchent une confirmation à l’abandon dans l’éditeur et au rechargement de la page. Les écritures vérifient la version du contenu pour détecter une édition obsolète (le mode local n’est pas une base transactionnelle multi-utilisateur).

**Sauvegarde** : bouton « Exporter le catalogue (sauvegarde JSON) » dans l’admin. L’export contient les deux catalogues publics, pas les comptes, mots de passe, dons, dossiers ou fichiers de candidature.

### Mode Supabase (préparé, non activé)

- Source distante unique pour les deux catalogues.
- Connexion par Supabase Auth ; le mode distant ne restaure pas `asm-session` et n’accepte pas les identifiants démo.
- Autorisation admin basée uniquement sur `app_metadata.role = "admin"`, contrôlée **en base avec RLS**, jamais sur les métadonnées utilisateur modifiables par le client.
- Lecture publique ; insert/update/delete réservés à un administrateur authentifié.
- Validation des champs côté navigateur **et PostgreSQL** ; refus des valeurs négatives, objectifs nuls, catégories inconnues, textes/ensembles requis absents et URL d’image non sûres.
- Contrôle de concurrence par `revision` : une modification/suppression obsolète est refusée au lieu d’écraser un autre administrateur.
- Historique `cms_audit_log` (opération, auteur, date, ancien et nouveau contenu), lisible uniquement par les administrateurs ; aucune écriture directe permise au client.
- Synchronisation au chargement, après écriture, au retour sur un onglet et toutes les 60 secondes. Il ne s’agit pas de Supabase Realtime. Si la base échoue, une erreur explicite est affichée ; **aucun repli vers une sauvegarde locale** et aucun succès fictif.

## Raccordement final

1. Créer le projet Supabase. Conserver les secrets hors du dépôt.
2. Appliquer les migrations SQL du répertoire `supabase/migrations` dans l’ordre, via l’éditeur SQL Supabase ou la CLI connectée au projet. La migration CMS est `20261201000000_create_managed_catalogues.sql`.
3. Initialiser les catalogues **une seule fois**, avant ouverture au public :
   - soit exécuter `supabase/seed.sql` (10 campagnes et 11 appels initiaux) ;
   - soit exporter le catalogue local depuis l’admin et générer un seed personnalisé :

   ```sh
   npm run content:seed -- --input /chemin/asm-catalogue.json --output .cache/catalogue-import.sql
   ```

   Exécuter ensuite le SQL généré dans Supabase. Les exports sont validés avant génération et les textes SQL sont échappés. Les versions sont réinitialisées à 1 dans la nouvelle base. **Ne pas initialiser d’abord avec le seed d’origine si l’on veut importer les versions locales** : `ON CONFLICT DO NOTHING` protège les contenus existants, il ne les met pas à jour. Le seed ne supprime pas les lignes absentes de l’export. Le réexécuter peut réintroduire des IDs précédemment supprimés ; ce n’est ni une synchronisation ni une restauration complète de sauvegarde.
4. Créer le véritable utilisateur administrateur dans Supabase Auth, avec une adresse et un mot de passe choisis hors du code. Puis, dans l’éditeur SQL privilégié, lui attribuer le rôle (remplacer la valeur, ne pas copier telle quelle) :

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where id = '<UUID réel de l’utilisateur>'::uuid;
   ```

   Se reconnecter après attribution ou retrait du rôle pour renouveler le JWT. Pour une révocation immédiate, révoquer également les sessions actives avec les outils Supabase. Ne jamais exposer une route permettant au visiteur de s’attribuer ce rôle. Pour les autres comptes créés manuellement, `app_metadata.space` accepte `participant`, `donateur` ou `commercial` ; l’absence de valeur ouvre l’espace participant, sans droit d’écriture CMS.
5. Copier `.env.example` vers `.env` pour un test local, puis configurer dans l’environnement de déploiement :

   ```dotenv
   VITE_CONTENT_BACKEND=supabase
   VITE_SUPABASE_URL=https://votre-projet.supabase.co
   VITE_SUPABASE_ANON_KEY=votre-cle-publique
   ```

   Utiliser uniquement la clé **publique anon/publishable**. Jamais de clé `service_role`, de mot de passe PostgreSQL ou de secret JWT dans une variable `VITE_*` : ces variables sont livrées au navigateur. Redémarrer le serveur Vite / reconstruire et redéployer après changement.
6. Configurer Site URL / les URL autorisées dans Supabase Auth selon le domaine final. Désactiver l’inscription publique tant que les autres parcours d’inscription ne sont pas raccordés ; tester d’abord sur un environnement de recette.
7. Tester avec une session admin, un compte non-admin et une fenêtre privée : lecture publique, ajout, modification, suppression, refus d’écriture non-admin, conservation après rechargement, publication visible depuis un autre navigateur. Ne pas activer ce mode sur le site final sans les tests de bout en bout sur le vrai projet.
8. Activer la stratégie de sauvegardes Supabase adaptée, puis documenter et tester une restauration. Le journal d’audit ne remplace pas une sauvegarde.

### Régénération du seed initial

`npm run content:seed` régénère `supabase/seed.sql` à partir des sources du dépôt. Cette commande ne contacte aucune base et ne récupère pas les changements de `localStorage` ; utiliser l’export pour ces derniers.

## Boutons du compte admin

- Navigation : sections réelles du tableau de bord, gestion des contenus, inscriptions et équipe. Sélecteur équivalent sur mobile.
- Recherche : filtre les campagnes de l’aperçu et la liste de gestion ; Entrée mène à la gestion.
- Bandeau : ouvre la gestion ; « Nouvelle campagne » ouvre l’éditeur ; « Modifier » sur une carte ouvre le bon contenu.
- Notifications : ouvre les demandes d’inscription en attente ; messages : ouvre la messagerie des participants dans l’espace admin (voir `docs/member-workspace.md`).
- Paramètres : ouvre la configuration des moyens de paiement ; favoris et suivi de l’équipe sont des interactions de la session, sans notification envoyée.
- Validation/refus des inscriptions et boutons des moyens de paiement : parcours locaux existants, explicitement signalés comme tels. Les fausses statistiques du graphique sont identifiées comme démonstration.

## Ce qui reste à raccorder avant une mise en production complète

Cette préparation ne transforme **pas encore tout le site** en backend de production : les dossiers/pièces jointes de candidature (IndexedDB), les dons et paiements simulés, les inscriptions/validations locales, les e-mails et la configuration des paiements ne sont pas migrés dans les tables CMS. Ne pas considérer les dons de démonstration comme des encaissements.

En mode Supabase, les créations de comptes locales et les validations locales sont bloquées explicitement pour éviter des comptes fictifs ou des mots de passe stockés localement alors que la connexion utilise la vraie base. Ces parcours devront être raccordés à Supabase Auth, à leurs tables privées et à un stockage de fichiers avec leurs propres règles d’accès lors de la finalisation. Les utilisateurs Supabase existants peuvent se connecter, mais le stockage des dossiers reste local tant que cette prochaine étape n’est pas implémentée.

Aucun ancien mot de passe démo/en clair ne doit être importé. Prévoir invitations ou réinitialisation de mot de passe pour les comptes réels. Les secrets de paiement et l’envoi d’e-mails devront rester côté serveur.

## Vérification automatisée

`npm test` comprend la validation du catalogue, les erreurs de stockage, les conflits de version et une exécution de la migration + seed dans PostgreSQL embarqué (PGlite) : lecture anonyme, refus des écritures non-admin, droits admin, validation SQL, contrôle de version et audit. Ces tests ne nécessitent ni clé ni base externe et ne remplacent pas une recette sur Supabase hébergé.

## Extension espace participant

La photo de profil, la messagerie participant/admin et les notifications de réponse disposent également de leur adaptateur local/Supabase et de la migration `20261201010000_create_member_workspace.sql`. Voir `docs/member-workspace.md` pour les politiques privées, le bucket photo et les limites de raccordement. Les e-mails, paiements et dossiers restent distincts de cette messagerie.

## Extension espace donateur

Voir `docs/donor-workspace.md` et la migration `20261201020000_enable_donor_workspace.sql` pour la messagerie donateur et le registre de dons en lecture seule côté client. Un administrateur du navigateur ne peut pas confirmer ni modifier un paiement dans ce registre : un futur backend de paiement vérifié est nécessaire.

## Extension espace commercial

Voir `docs/commercial-workspace.md` et la migration `20261201030000_enable_commercial_workspace.sql` (après les trois migrations précédentes). Le CRM et les objectifs sont privés à chaque commercial authentifié, avec rôle de confiance `app_metadata.space = commercial`. L’administration reçoit les messages commerciaux dans « Messagerie membres » ; elle n’a pas d’accès implicite aux fiches et notes CRM. La migration est préparée et testée localement, pas appliquée à un service hébergé.
