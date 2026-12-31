# Premier administrateur réservé

## Décision retenue

Adresse validée par le propriétaire : **`contact@as-mondial.com`**.

La première inscription **Supabase Auth**, sur une base dont Auth est encore vide au moment de l’installation de la règle, est réservée à cette adresse. Le compte reçoit automatiquement `app_metadata.role = admin` **après confirmation de son e-mail**, pas à la simple saisie du formulaire. Les autres inscriptions sont bloquées pendant cette initialisation. Une fois la règle consommée, aucune inscription ultérieure n’obtient automatiquement le rôle admin.

Ce mécanisme prépare la base ; **il n’active pas le formulaire d’inscription distante du site**. Dans cette branche, ce formulaire reste volontairement bloqué tant que le parcours Auth et le projet réel n’ont pas été raccordés et testés. La connexion des comptes Supabase existants lit déjà le rôle de confiance et dirige un admin vers `/admin`.

## Fichiers

- Migration initiale : `supabase/migrations/20261201050000_reserve_first_administrator.sql`.
- Migration de mise à jour de l’adresse : `supabase/migrations/20261217130000_update_first_admin_email.sql` (à appliquer après les migrations précédentes).
- Diagnostic en lecture seule : `supabase/checks/first-administrator.sql`.
- Tests : `tests/firstAdminBootstrap.test.mjs`, plus la chaîne complète dans `tests/supabaseReadiness.test.mjs`.

La migration initiale est la septième de la chaîne et ne doit pas être rejouée. La migration de mise à jour change l’adresse uniquement si la réservation est armée ou bloquée ; elle s’arrête si un compte est déjà réservé ou si la règle est consommée. Elle ne réarme jamais la règle et ne promeut aucun compte existant. Voir `supabase-integration.md` pour la comparaison du schéma réel et le déploiement contrôlé. Elle ne crée aucun utilisateur ni mot de passe et n’envoie aucun e-mail.

## Fonctionnement côté serveur

1. La migration verrouille `auth.users` pendant le contrôle de vacuité et l’installation des déclencheurs. Une inscription ne peut pas passer entre ces opérations.
2. Auth vide : état initial `armed`. Si **un utilisateur quelconque** existe déjà, l’état devient `blocked_existing_users` et aucune promotion rétroactive n’est effectuée, même pour l’adresse réservée.
3. La première insertion autorisée doit porter l’adresse réservée, comparée sans distinction de casse. Téléphone seul, autre adresse ou identité anonyme ne réservent pas le rôle.
4. Le compte est lié à son UUID avec l’état `pending_confirmation`. Ses métadonnées de confiance restent `role=member, space=participant` avant confirmation. Une insertion déjà marquée confirmée est refusée pour l’initialisation : ne pas cocher « Auto Confirm User » pour contourner le contrôle.
5. Lors de la confirmation d’e-mail par Supabase Auth, le déclencheur attribue `role=admin` et consomme la règle (`completed`) dans la même transaction. Le profil de repli reste `space=participant` ; **c’est `role=admin` qui donne accès à l’administration**, conformément au connecteur et aux RLS existants.
6. Réservation et consommation utilisent un singleton verrouillé par `SELECT … FOR UPDATE`. Si l’inscription échoue et sa transaction est annulée, sa réservation est également annulée.
7. Une fois réservé, l’UUID ne change pas automatiquement. Supprimer le compte, vider Auth ou révoquer le rôle **ne réarme jamais la règle**. Même une suppression avant confirmation laisse la réservation consommable uniquement par l’UUID d’origine, nécessitant une intervention opérateur s’il a disparu.

Les données sont dans `asm_private.first_admin_bootstrap`, hors des schémas exposés à l’API. RLS active, aucun droit de lecture/écriture/exécution pour `anon`, `authenticated` ou `service_role`, pas de RPC publique de réinitialisation. Le déclencheur est `SECURITY DEFINER` avec un `search_path` fixé à vide. `raw_user_meta_data` n’est jamais utilisé pour décider du rôle. Il n’y a ni clé serveur ni mot de passe dans cette migration.

Ce dispositif limite **l’attribution automatique initiale**, pas les pouvoirs d’un opérateur de confiance : une personne administrant la base/Auth ou possédant une clé privilégiée peut attribuer des rôles manuellement. Ces accès doivent donc rester protégés, et aucun endpoint ne doit exposer leur pouvoir au navigateur.

## Prérequis indispensables sur le vrai projet

- Vérifier le projet Supabase réellement utilisé par Bolt et par le site ; ne pas appliquer à un autre environnement.
- Vérifier `Authentication → Users` : aucune ligne avant installation, comme indiqué par le propriétaire. Ne pas créer un compte de test avant d’avoir installé cette règle sur une base neuve.
- **Activer la confirmation d’e-mail** dans les réglages du fournisseur Email. Le déclencheur se fie au champ serveur `email_confirmed_at` : il ne peut pas prouver depuis PostgreSQL que le fournisseur a réellement livré un e-mail. Si la confirmation est désactivée ou simulée par un opérateur Auth, la garantie de maîtrise de la boîte n’est plus assurée. Ne pas ouvrir les inscriptions dans cette configuration.
- Configurer et tester l’expéditeur/SMTP Auth ainsi que les URL de retour autorisées. La configuration locale n’active pas ces réglages sur le projet hébergé.
- Vérifier l’accès effectif à la boîte `contact@as-mondial.com` ; n’utiliser aucun mot de passe réel dans le mode local de démonstration.
- Laisser l’inscription publique fermée durant la préparation. Employer ensuite un parcours initial contrôlé, réellement raccordé à Auth avec confirmation, ou une invitation opérateur avec son parcours d’acceptation/définition du mot de passe préalablement testé. Les écrans de retour et de définition du mot de passe restent à finaliser dans le site : ne pas présumer qu’un simple bouton d’invitation suffit à achever l’onboarding.
- Examiner les autres triggers Auth installés par Bolt ou d’anciens outils : aucun ne doit écraser les métadonnées de confiance ou auto-confirmer l’utilisateur. Ils n’ont pas été inspectés à distance ici.

L’adresse de contact est publique : elle ne doit **pas** être considérée comme un secret. La sécurité repose sur le contrôle de la boîte, la confirmation Auth, l’accès fermé pendant l’initialisation, les limites anti-abus et l’unicité serveur. Une inscription publique ouverte permettrait aussi à un tiers de préinscrire cette adresse avec un mot de passe qu’il connaît : ne jamais confirmer une inscription non initiée par le propriétaire, et conserver la phase initiale fermée/contrôlée. Un tiers ne doit pas pouvoir épuiser les envois de confirmation ; configurer captcha, quotas et contrôle opérateur si nécessaire.

## Procédure de recette

1. Connecter le bon projet Supabase dans Arena ou effectuer ces opérations depuis son Dashboard avec un opérateur autorisé. Aucun secret ne doit être envoyé dans la conversation.
2. Sauvegarder puis comparer migrations, tables et triggers ; appliquer les migrations manquantes dans l’ordre. Ne pas rejouer les anciennes migrations déjà appliquées, ni supprimer des utilisateurs pour forcer l’état vide.
3. Exécuter `supabase/checks/first-administrator.sql` dans SQL Editor. Avant inscription, attendre `armed` et l’adresse réservée. Si le diagnostic indique `blocked_existing_users`, arrêter et examiner les comptes existants ; ne promouvoir aucun compte au hasard.
4. Avec des adresses de test **sur une base de recette jetable**, vérifier qu’une autre adresse ne peut pas prendre la première place, puis créer le compte réservé non confirmé. Attendre `pending_confirmation`, `role=member` et l’UUID correct.
5. Confirmer via le vrai e-mail Supabase. Vérifier dans le diagnostic `completed`, e-mail confirmé et rôle admin actuel. Une modification manuelle SQL de `email_confirmed_at` n’est pas un test de livraison ni une preuve de maîtrise de la boîte.
6. Se connecter/reconnecter pour obtenir un JWT actualisé ; vérifier `app_metadata.role=admin`, l’accès `/admin` et une écriture CMS autorisée. Un token émis avant promotion peut nécessiter un rafraîchissement de session.
7. Tester qu’une inscription ultérieure, y compris avec `user_metadata.role=admin`, n’obtient aucun privilège admin automatique. Le traitement des autres profils reste celui du futur service d’inscription/validation, non de ce bootstrap.
8. Sur la seule base de recette jetable, tester aussi : deux requêtes initiales concurrentes, rollback, suppression du premier compte, révocation du rôle et tentative de réinscription à la même adresse. Aucun réarmement automatique ne doit se produire.
9. Après initialisation, fermer l’inscription publique si le service d’inscription normal n’est pas encore prêt. Le bootstrap n’est ni un système d’approbation des futurs comptes, ni une politique globale de fermeture des inscriptions après consommation.

Le diagnostic affiche uniquement l’état et les métadonnées nécessaires à l’opérateur ; il ne modifie rien. Ne jamais ajouter une page publique permettant de lire ou de réinitialiser ce singleton.

## Si l’état n’est pas celui attendu

| État | Interprétation et action |
| --- | --- |
| `armed` | Aucune inscription réservée n’a encore réussi ; préparer/tester confirmation et parcours Auth avant ouverture. |
| `pending_confirmation` | Le compte réservé existe ou a existé ; confirmer/reprendre **ce compte**, ne pas le supprimer/recréer pour essayer. Si le compte a disparu, récupération opérateur explicite. |
| `completed` | Attribution initiale terminée. Une suppression/révocation ultérieure reste effective ; pas de restauration automatique du privilège. |
| `blocked_existing_users` | Auth n’était pas vide lors de la migration ; aucune promotion automatique n’a eu lieu. Auditer les utilisateurs et attribuer explicitement le bon rôle par l’outil privilégié si autorisé. Ne pas réarmer aveuglément. |

Il n’existe volontairement pas de bouton ni de script client « recommencer ». La récupération et les changements ultérieurs d’administrateurs relèvent d’un opérateur habilité, selon `scripts/provision-supabase-role.mjs` et le guide d’intégration. Un test destructif de suppression ne doit jamais être réalisé sur le seul compte administrateur réel de production.

## Validation exécutée dans le dépôt

Tests PostgreSQL embarqués : adresse/casse réservées, refus des autres adresses et de l’anonyme, absence de rôle avant confirmation, promotion par le rôle Auth serveur, métadonnées utilisateur ignorées, rôle existant préservé, rollback, double requête soumise au moteur, suppression avant/après confirmation, révocation et réinscription sans réarmement, accès privés refusés et installation sur base déjà peuplée sans promotion. La chaîne complète des neuf migrations et les deux scripts de diagnostic sont également exécutés dans les tests.

**Limite :** PGlite ne remplace pas un test multi-connexions du service Auth/PostgreSQL hébergé. La contention réelle, la livraison du mail, le JWT, les autres triggers Bolt et l’accès au tableau de bord doivent encore être testés sur le projet réel.

**La présence du code dans le dépôt ne signifie pas que les migrations ont été appliquées au projet distant, ni qu’un compte réel a été créé.**
