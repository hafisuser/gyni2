# Dossier de préparation à l’intégration Supabase

**Date : 1er décembre 2026 — statut : préparé et testé localement, non activé à distance.**

Ce document est le point d’entrée commun aux guides CMS, membre, donateur, commercial et candidatures. Il distingue les connecteurs déjà utilisables de la préparation des domaines qui nécessitent encore un service serveur. **Exécuter les migrations ne raccorde pas automatiquement tous les formulaires.**

## 1. Livrables disponibles

| Élément | Fichier / commande | État |
| --- | --- | --- |
| Audit et priorités | `docs/audit-site-2026-12-01.md` | Visite navigateur de la version de travail, pas certification du site public |
| Configuration navigateur | `.env.example` | Par défaut `local`, aucune clé fournie |
| Configuration serveur séparée | `.env.server.example` | Exemple sans secret ; ne jamais livrer au navigateur |
| Configuration CLI locale | `supabase/config.toml` | Auth sans inscription publique, ports locaux, seed de catalogue |
| Schéma et sécurité | `supabase/migrations/*.sql` | Neuf migrations à appliquer dans l’ordre, dont les deux corrections des privilèges de fonctions |
| Contenu initial public | `supabase/seed.sql` | 10 campagnes, 11 appels ; aucun paiement ni compte réel |
| Premier administrateur réservé | `docs/first-administrator.md` | Règle à usage unique, confirmation d’e-mail, diagnostic privé ; pas encore appliquée au projet distant par cette session |
| Contrôle structure/droits | `supabase/checks/readiness.sql` | Lecture seule, erreur si protection attendue manquante (tables, buckets et fonctions internes) |
| Contrôle des variables | `npm run supabase:check` | Sans réseau ; contrôle syntaxique, pas un test de connexion |
| Attribution de rôle | `scripts/provision-supabase-role.mjs` | Compte Auth existant ; simulation par défaut ; `--apply` requis pour écrire |
| Génération des types | `npm run supabase:types -- --local` | Générateur atomique ; CLI et pile locale requises, pas encore exécuté ici |
| Contrats des futurs services | `docs/supabase-api-contracts.md` | Spécification, endpoints **non implémentés** |
| Recette automatique | `npm test`, `.github/workflows/validate.yml` | PGlite/RLS et application ; aucune migration distante dans la CI |

## 2. Architecture et périmètre réel

```text
Navigateur — clé publique anon/publishable
  ├─ Supabase Auth : connexion de comptes existants
  ├─ PostgREST + RLS : catalogues, profil/photo, messages, notifications, CRM
  └─ futurs services sécurisés : inscriptions, dossiers/pièces, newsletter, paiements
       ├─ identité/JWT vérifié, rôle de confiance, validation, quotas, consentement
       ├─ Supabase serveur — clé privilégiée jamais exposée au navigateur
       ├─ Storage privé : quarantaine → analyse antivirus → documents propres
       └─ fournisseur d’e-mail / prestataire de paiement et webhook signé
```

| Fonction | Mode Supabase actuellement codé | Reste avant ouverture réelle |
| --- | --- | --- |
| Campagnes et appels à projets | Lecture publique, CRUD admin et audit, versions concurrentes | Migration, seed choisi, compte admin et recette hébergée |
| Authentification | Connexion et session Supabase ; aucun compte démo admis en mode distant | Invitation/provisionnement réels ; parcours de récupération et confirmation à implémenter/tester |
| Inscriptions / approbation | Les anciennes écritures locales sont bloquées en mode distant | Service d’inscription/validation et branchement de l’interface, pas de mot de passe dans `account_requests` |
| Photo / messages / notifications | Adaptateurs privés, bucket et réponses admin | Tester les URLs signées et le vrai service Storage, conservation et anti-abus |
| Commercial | CRUD privé et objectifs mensuels, calculs, export | Recette multi-comptes sur le service hébergé |
| Donateur | Lecture privée du registre `donor_donations` | Backend de paiement vérifié, webhook, rapprochement ; aucune confirmation client |
| Dossiers / aperçu PDF | **Toujours IndexedDB**, même avec `VITE_CONTENT_BACKEND=supabase` | API de dossier, uploads privés/scan, lecture distante, statuts et interface admin à implémenter |
| Bénévolat | Formulaire signalé indisponible ; pas d’insertion anonyme | Endpoint sécurisé, consentement, anti-abus, interface admin |
| Newsletter | Pas d’adresse conservée ni de fausse confirmation | Double opt-in, preuve de consentement, désinscription et fournisseur d’envoi |
| E-mails applicatifs | Simulations locales, pas d’envoi réel | Worker et fournisseur, domaine/expéditeur validé, reprises/idempotence |
| Modes de paiement | Configuration partagée en base pour virements, crypto et transferts rapides | Appliquer la migration et vérifier les coordonnées avant publication ; aucun encaissement automatique |

Le passage global en mode distant doit donc rester **en recette fermée** tant que les lignes non raccordées restent visibles ou indispensables. Pour un lancement public partiel, les masquer/désactiver explicitement et faire valider le périmètre par ASM.

## 3. Inventaire des tables et des droits

| Tables / stockage | Lecture navigateur | Écriture navigateur |
| --- | --- | --- |
| `cms_campaigns`, `cms_project_calls` | Publique | Admin de confiance uniquement, avec révision |
| `cms_audit_log` | Admin | Aucune ; déclencheur serveur |
| `member_profiles`, bucket privé `profile-photos` | Propriétaire | Propriétaire ; chemins et formats limités |
| `member_messages` | Propriétaire de la conversation ou admin | Ajout au nom du compte connecté, dans sa conversation ; admin répond avec son rôle vérifié |
| `member_notifications` | Destinataire | Modification de `read_at` uniquement ; création serveur |
| `commercial_contacts`, `commercial_goals` | Commercial propriétaire | Même propriétaire / espace commercial ; contrôle de révision |
| `donor_donations` | Propriétaire ou admin | **Aucune** ; backend de paiement seulement |
| `account_requests` | Utilisateur lié ou admin ; pas de recherche publique par e-mail | **Aucune** ; futur serveur |
| `volunteer_applications` | Admin | **Aucune** ; futur serveur |
| `newsletter_subscriptions` | **Aucune**, y compris admin navigateur | **Aucune** ; futur serveur |
| `project_applications`, `project_application_files`, `application_events` | Propriétaire ou admin | **Aucune** ; futur serveur revalidant le dossier |
| Bucket `application-quarantine` | **Aucune** | **Aucune** directement |
| Bucket `application-documents` | Propriétaire ou admin, uniquement fichier déclaré `clean` | **Aucune** directement |
| `delivery_jobs`, `payment_webhook_events` | **Aucune** | **Aucune** ; futur serveur / worker |
| `legacy_donation_intents`, `legacy_volunteer_applications` | **Aucune** | **Aucune** ; archives serveur à examiner |

Ces règles sont des protections serveur RLS, distinctes des filtres d’affichage. Les nouvelles tables préparées ne permettent pas d’auto-approuver un compte, de modifier un statut d’acceptation, de fabriquer un paiement ou de déclarer son propre fichier sain. Les contraintes SQL sont des garde-fous ; le champ JSON `fields` ne remplace **pas** la validation métier complète du formulaire côté service.

### Compatibilité avec l’ancienne migration de novembre

La migration historique `20261124144358_create_donations_and_volunteer_applications.sql` ouvrait des insertions anonymes de dons déclaratifs et de demandes de bénévolat. Elle est conservée telle quelle dans l’historique, mais **la nouvelle migration ferme ces accès** :

- renommage de `donations` en `legacy_donation_intents` et de l’ancienne table de bénévolat en `legacy_volunteer_applications` ;
- suppression des politiques d’insertion publique, révocation des droits navigateur, conservation des lignes ;
- création d’une nouvelle table de bénévolat nécessitant consentement et passage serveur ;
- aucun versement des anciennes intentions dans le registre financier vérifié.

Ne pas connecter une page publique entre les premières et la dernière migration. Si le schéma distant a divergé du dépôt, comparer les structures/politiques et sauvegarder **avant** toute migration ; ne pas ajouter `DROP TABLE` pour contourner une erreur.

## 4. Préparer les environnements et les secrets

1. Choisir le projet **de recette**, sa région selon la politique de données, ses opérateurs et ses sauvegardes. Créer un projet de production séparé ; ne pas réutiliser les données réelles dans les previews.
2. Créer les projets depuis le compte Supabase autorisé. Aucun projet n’a été créé pendant cette préparation.
3. Renseigner hors Git :
   - navigateur : `VITE_CONTENT_BACKEND`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` ;
   - serveur seulement : `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, puis secrets des fournisseurs choisis.
4. Ne jamais préfixer un secret par `VITE_`. Même chiffrée chez l’hébergeur, une variable `VITE_*` est injectée dans le JavaScript public. Le contrôle Vite refuse les clés serveur identifiables, mais ne remplace pas une revue des secrets. Si une clé a déjà été publiée, la révoquer/renouveler, pas seulement la retirer du prochain build.
5. `.env*` et l’état CLI Supabase sont ignorés par Git ; seuls les deux fichiers d’exemple sans valeurs sont suivis.
6. Valider sans afficher les valeurs :

   ```sh
   cp .env.example .env.local
   # Renseigner les valeurs publiques via un éditeur, hors historique du terminal.
   npm run supabase:check -- --env-file .env.local
   ```

   Le processus prime sur le fichier explicitement fourni. Ce contrôle ne charge pas implicitement tous les `.env`. Au démarrage/build, Vite contrôle en revanche sa configuration effective via `loadEnv` (mode, fichiers de surcharge et variables du processus).

Le mode par défaut reste `local`. Aucun mot de passe démo, compte local ni outbox locale ne doit être importé. N’échangez pas les secrets par conversation ; utilisez les réglages sécurisés de l’hébergeur.

## 5. Répétition locale puis application en recette

### CLI et Docker, sur une machine adaptée

Installer une version récente de la CLI Supabase et Docker selon leurs procédures officielles. Ici, ni la CLI ni Docker ne sont installés : les migrations ont été testées avec **PostgreSQL embarqué PGlite et des services Auth/Storage minimaux**, pas avec toute la pile Supabase.

```sh
supabase start
# DESTRUCTIF pour la seule base CLI locale : recrée son schéma et charge le seed.
# À utiliser uniquement sur une base locale jetable, jamais sur un projet distant.
supabase db reset --local
npm run supabase:types -- --local
```

Les ports sont dans `supabase/config.toml`. Le générateur écrit `src/types/database.generated.ts` seulement après succès ; aucun faux fichier de types générés n’est livré. Lors du raccordement final, typer le client avec ce schéma et résoudre explicitement les requêtes dynamiques. Ne pas générer des types depuis une base non migrée.

Les URL `localhost` de la configuration CLI concernent une machine de développement locale. **Elles ne doivent jamais devenir l’URL appelée par le navigateur d’une preview Arena ou d’un déploiement public.** Pour ces environnements, utiliser une origine Supabase HTTPS réellement accessible.

### Projet hébergé de recette

Se connecter à la CLI dans le terminal sécurisé, vérifier la référence du projet, puis lier le dépôt au bon projet. Ne pas placer de token d’accès dans Git ou dans la conversation.

```sh
supabase link --project-ref "$SUPABASE_PROJECT_REF"
supabase migration list
supabase db push --dry-run
# Après revue et sauvegarde : exécute les migrations distantes en attente.
supabase db push
```

Ordre complet attendu :

1. `20261124144358_create_donations_and_volunteer_applications.sql`
2. `20261201000000_create_managed_catalogues.sql`
3. `20261201010000_create_member_workspace.sql`
4. `20261201020000_enable_donor_workspace.sql`
5. `20261201030000_enable_commercial_workspace.sql`
6. `20261201040000_prepare_intake_and_applications.sql`
7. `20261201050000_reserve_first_administrator.sql`
8. `20261202154938_20261202150000_lock_internal_functions.sql.sql` — réserve l’exécution directe des six fonctions de déclencheur à `service_role` ; les appels RPC de `anon` et `authenticated` sont refusés.
9. `20261202163434_20261202161000_restore_policy_function_execute.sql.sql` — garantit les droits d’exécution de `cms_is_admin()` et `cms_valid_content(text,jsonb)` nécessaires aux politiques RLS et contraintes CHECK. Ces deux fonctions restent `SECURITY INVOKER`, sans élévation de privilèges.

Les deux noms de fichiers issus de Bolt sont conservés **exactement**, y compris les horodatages et le double suffixe `.sql.sql`, pour ne pas désynchroniser un historique de migrations éventuellement déjà enregistré. Ne pas les renommer ni réécrire les migrations appliquées. Leur présence dans le dépôt ne prouve pas leur application sur le projet distant.

Après tout `CREATE OR REPLACE FUNCTION`, revérifier les droits effectifs : les fonctions de déclencheur doivent rester inaccessibles en appel direct depuis le navigateur, tandis que les fonctions utilisées par RLS/CHECK doivent rester exécutables par les rôles concernés. Le déclenchement automatique d’un trigger ne requiert pas le droit d’appel direct `EXECUTE` du rôle effectuant l’écriture ; le contexte d’exécution reste celui défini par la fonction (`INVOKER` ou `DEFINER`), pas systématiquement celui du propriétaire de table.

Ne pas réexécuter manuellement une migration déjà enregistrée par la CLI. Dans SQL Editor, conserver un suivi équivalent et ne jamais ignorer une erreur. Vérifier les droits Storage existants : les politiques PostgreSQL s’additionnent ; une ancienne politique trop large peut annuler l’isolation souhaitée.

Après migration, exécuter `supabase/checks/readiness.sql` dans SQL Editor en opérateur. Il ne modifie aucune donnée. Ce contrôle ne prouve pas que le SMTP, les fichiers, les règles métier ou le paiement fonctionnent.

## 6. Choisir et importer le catalogue

Choisir **une seule** source initiale :

- `supabase/seed.sql` : catalogue initial du dépôt ;
- ou export JSON de l’admin local, puis :

  ```sh
  npm run content:seed -- --input /chemin/catalogue-exporte.json --output .cache/catalogue-import.sql
  ```

Le seed n’est pas automatiquement appliqué au projet distant par le simple changement des variables. Exécuter le SQL choisi une seule fois dans la base vide de recette. `ON CONFLICT DO NOTHING` n’est pas une synchronisation : ne pas l’employer pour restaurer ou fusionner aveuglément un catalogue actif. Voir `docs/admin-content.md`.

Sauvegarder séparément les comptes/rôles, profils, messages, fichiers et autres tables ; l’export CMS n’exporte que les catalogues.

## 7. Authentification et provisionnement

**Premier administrateur réservé :** l’adresse validée est `contact@as-mondial.com`. La septième migration installe la règle (avec l’ancienne adresse) et la migration `20261217130000_update_first_admin_email.sql` la met à jour vers la nouvelle adresse, sans réarmement. La règle est armée seulement si Supabase Auth est vide, réserve le premier compte et attribue `app_metadata.role=admin` après confirmation e-mail. Si Auth contient déjà des utilisateurs, aucune promotion automatique n’a lieu. Une suppression ou révocation ne réarme jamais la règle. Voir [`first-administrator.md`](first-administrator.md) et le diagnostic opérateur `supabase/checks/first-administrator.sql`. Cette migration ne raccorde pas le formulaire d’inscription distant et ne remplace pas la configuration de confirmation/SMTP.

- Désactiver l’inscription publique tant que les nouveaux parcours ne sont pas implémentés. La configuration CLI la désactive ; **vérifier séparément ce réglage dans le Dashboard hébergé**, car ce fichier ne configure pas automatiquement un projet distant.
- Créer/inviter les vrais utilisateurs dans Supabase Auth. Ne jamais saisir leur mot de passe dans une table métier. Configurer confirmation, récupération et modèle d’invitation seulement après avoir implémenté les écrans de retour correspondants.
- `app_metadata.role = admin` : administration. `app_metadata.space = participant|donateur|commercial` : espace membre. Le profil soumissionnaire utilise participant, sans droit additionnel. Les `user_metadata` ne donnent jamais de privilèges.
- Un compte sans espace de confiance est actuellement traité comme participant par le connecteur ; ne pas provisionner de comptes provisoires ouverts avant validation. Le futur service doit n’activer/inviter le compte qu’après décision et gérer les échecs de manière idempotente.
- Outil pour un utilisateur Auth **déjà existant** :

  ```sh
  # USER_ID doit provenir de la liste réelle Supabase Auth ; pas d’identifiant local démo.
  # Les secrets sont lus uniquement dans .env.server.local, jamais affichés.
  node --env-file=.env.server.local scripts/provision-supabase-role.mjs --user-id "$USER_ID" --space commercial
  # Même commande + --apply uniquement après vérification du projet et de l’utilisateur.
  # Ajouter --admin accorde explicitement l’administration.
  ```

  Sans `--apply`, l’outil vérifie le compte et simule la modification. Sans `--admin`, il attribue `role=member` et **retire un éventuel rôle admin** : ne pas appliquer distraitement à un opérateur existant. Les autres métadonnées sont conservées. Aucun compte n’est créé par ce script.
- Après modification des rôles : renouveler la session/JWT. Pour révocation immédiate : révoquer aussi les sessions actives. Tester avec un ancien JWT et un nouveau.
- Configurer Site URL, les seuls retours Auth réellement implémentés et les origines exactes autorisées. Ne pas autoriser globalement toutes les previews ou `*`. MFA des opérateurs, protection brute-force/captcha, politiques de mot de passe et SMTP doivent être configurés avant production.

## 8. Services restant à implémenter et données locales

Les contrats détaillés sont dans `docs/supabase-api-contracts.md`. La nouvelle migration prépare les tables, **pas** les endpoints, workers, scanners ou interfaces distantes manquants.

- Ne jamais transformer `stored_locally` en `submitted` sans upload confirmé et validation serveur.
- Ne pas importer automatiquement les pièces IndexedDB : proposer une procédure explicite, avec consentement, identité réauthentifiée, contrôle des fichiers et confirmation de réception réelle.
- Dons simulés / anciennes intentions : ne jamais les importer comme paiements confirmés. Les références prestataires sont uniques ; les webhooks signés doivent être dédupliqués et traités dans une transaction serveur.
- Messages/CRM locaux : aucun import automatique ; définir au préalable la nécessité de conservation et une correspondance explicite des identifiants vers Auth. Ne pas rattacher automatiquement des données par la seule égalité d’e-mail.
- Conserver les secrets de prestataires dans un coffre, pas dans les paramètres de paiement publics ou dans `delivery_jobs`.
- Définir la durée de conservation, les destinataires autorisés, le droit à suppression/export, les mentions légales et la base légale des traitements avec ASM. Aucun délai juridique arbitraire n’est imposé par la migration.

## 9. Recette obligatoire avant bascule

À cocher sur le **vrai environnement de recette**, avec fichiers synthétiques et comptes de test distincts :

- [ ] Neuf migrations appliquées, comparaison avec l’historique, contrôles `readiness.sql` et `first-administrator.sql` réussis.
- [ ] Catalogue choisi importé ; contenus visibles depuis un autre navigateur.
- [ ] Connexion/reconnexion/déconnexion des quatre espaces ; routes protégées ; démo refusée en mode distant.
- [ ] Compte A incapable de lire/modifier les photos, messages, CRM, objectifs et dossiers de B, y compris via requêtes HTTP directes.
- [ ] Anonyme/non-admin incapables d’écrire les catalogues ou de s’attribuer un rôle.
- [ ] Réponse admin → une notification au bon destinataire ; aucun message envoyé au nom d’un tiers.
- [ ] Stockage privé vérifié : quarantaine invisible, fichiers propres accessibles seulement au destinataire/au personnel habilité ; URLs signées expirantes et aucun accès anonyme.
- [ ] Révisions concurrentes refusées ; panne réseau → erreur réelle, pas de repli local ni de succès fictif.
- [ ] Formulaires distants finalisés ou explicitement désactivés ; aucune ancienne insertion anonyme réouverte.
- [ ] Candidature : 6 étapes revalidées serveur, quotas 6 fichiers / 5 Mo chacun / 20 Mo au total, malware et faux XLSX refusés, double soumission dédupliquée, reçu uniquement après commit.
- [ ] Newsletter : double opt-in, désinscription et retrait de consentement effectifs ; pas d’énumération d’e-mails.
- [ ] Paiement en sandbox du prestataire : signature invalide refusée, replay sans doublon, montant/devise vérifiés, remboursement rapproché, aucune confirmation depuis le client.
- [ ] E-mails réellement délivrés en recette, domaine vérifié, réessai sans doublon ; files d’échec supervisées.
- [ ] Aucune clé privilégiée dans le bundle, dépôt, logs ou historique de déploiement.
- [ ] Sauvegarde et **restauration testées**, y compris objets Storage et utilisateurs Auth ; plan de purge des orphelins.
- [ ] Sur le domaine cible : rafraîchissement des routes SPA, configuration HTTPS/origines, parcours mobile, accessibilité clavier, liens légaux et réseaux validés.

## 10. Déploiement et retour arrière

Vite injecte ses variables **au build** : une modification de l’environnement exige un nouveau build/déploiement. Utiliser des valeurs de recette uniquement dans les previews autorisées et des valeurs distinctes en production. Aucun réglage Vercel n’a été modifié ici ; aucun projet « giniya » n’a été identifié dans les résultats filtrés du compte accessible.

Configurer l’hébergement statique pour servir les assets existants et rediriger les routes de l’application vers `index.html`, en excluant les futures routes `/api/*`. Le comportement de rafraîchissement sur le vrai domaine reste à tester.

En cas de panne : suspendre les écritures et afficher une maintenance. **Ne pas repasser silencieusement en mode local** : cela donnerait de faux succès et fragmenterait les données. Restaurer un build compatible avec le schéma, ou appliquer une migration corrective revue ; ne pas supprimer les tables pour « annuler » une migration. Les données d’archives doivent rester conservées jusqu’à décision de migration/purge approuvée. La restauration complète PostgreSQL + Auth + Storage doit être répétée avant ouverture.
