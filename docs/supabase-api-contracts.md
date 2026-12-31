# Contrats de raccordement serveur — version de préparation 1

**Ces routes décrivent le travail à implémenter ; aucun endpoint `/api/*` ci-dessous n’existe encore.** Les tables préparées sont volontairement fermées aux écritures du navigateur. Ne pas rendre leurs politiques permissives pour contourner l’absence de service.

## Règles communes

- Requêtes navigateur sur une URL relative `/api/...` (ou Edge Functions avec origine explicitement autorisée) ; jamais de clé serveur ni d’URL loopback dans le client déployé.
- Identité issue d’un JWT vérifié auprès de Supabase Auth, pas du `userId`, de l’e-mail ou de `user_metadata` reçus du navigateur. Contrôler le rôle de confiance avant d’instancier toute opération privilégiée.
- CORS sur liste d’origines exactes ; pas de `*` avec données privées. Limites de taille, quotas par compte et anti-abus sur les formulaires publics. Avec cookies : ajouter protection CSRF ; les CORS seuls ne protègent pas les endpoints publics.
- JSON UTF-8, champs autorisés explicitement, textes longs bornés ; pas d’interprétation HTML. Rejeter les propriétés inconnues sensibles (`owner_id`, `status`, `reviewed_by`, `role`, références de paiement, etc.). Les contraintes SQL ne remplacent pas cette validation.
- `Idempotency-Key` UUID obligatoire pour les créations. Une même clé + même utilisateur + même contenu retourne la même ressource ; même clé + contenu différent → `409`. Une contrainte UNIQUE seule ne prouve pas l’égalité des contenus : le service doit comparer une représentation canonique ou un hash.
- Mises à jour privées : version attendue / `If-Match`, contrôle transactionnel et `409` si obsolète. Ne pas écraser silencieusement une édition concurrente.
- Réponses : `201` seulement après stockage confirmé, `202` pour un traitement réellement pris en charge, `400` validation syntaxique, `401` session absente, `403` refus, `404` ressource inaccessible/absente sans fuite, `409` conflit, `413` taille, `422` règle métier, `429` limitation, `503` service indisponible. En cas d’échec, la saisie doit être conservée côté interface.
- Corps d’erreur public : `{ "error": { "code": "CODE_STABLE", "message": "Texte utilisateur", "requestId": "référence technique" } }`. Pas de stacktrace, clé, mot de passe, JWT, document, IBAN personnel ou contenu de message dans les logs.
- Pas de code factice répondant toujours `ok:true`. Un reçu de dépôt n’est ni une décision de financement ni une preuve d’e-mail délivré.

## 1. Inscriptions et validation

### `POST /api/account-requests` — futur formulaire public

Entrée autorisée : `fullName` (1–200), `email` (valide, ≤254), `requestedSpace` (`participant|donateur|commercial`), `applicantProfile` (`participant|soumissionnaire`, uniquement pour participant), `consentVersion`, consentement explicite et preuve anti-robot. **Aucun mot de passe**, aucun rôle admin, aucun statut approuvé.

Le serveur horodate le consentement après vérification de sa version, normalise l’e-mail, limite les abus, conserve la demande dans `account_requests` et prépare une tâche `delivery_jobs` si le fournisseur est réellement raccordé. Réponse générique ne révélant pas si l’e-mail possède déjà un compte. Ne pas exposer une recherche de demande par e-mail à l’anonyme.

### `POST /api/admin/account-requests/:id/decision`

JWT admin vérifié ; entrée `decision=approved|rejected`, décision attendue pending et version/condition de concurrence. En cas d’approbation, créer/inviter le compte Auth par service privilégié et lui attribuer les seules métadonnées validées. Ne jamais attribuer `admin` à partir de `requestedSpace` ou `user_metadata`.

Les opérations Auth et PostgreSQL ne partagent pas une transaction : prévoir une machine de reprise/idempotence, vérifier un éventuel utilisateur déjà créé et n’annoncer la validation qu’après état cohérent. Conserver `user_id`, `reviewed_by`, `reviewed_at` ; aucune invitation/notification en double. Un échec d’invitation ne doit pas faire apparaître un compte comme entièrement utilisable.

**Décisions ASM requises** : approbation de tous les profils ou participant immédiat après e-mail confirmé ; statut des donateurs avant premier paiement ; personnel habilité à valider. En attendant, inscription publique désactivée et comptes réels provisionnés manuellement en recette.

## 2. Bénévolat

### `POST /api/volunteer-applications`

Entrée : `fullName`, `email`, consentement explicite et `consentVersion`, clé d’idempotence, contrôle anti-abus. Le service valide puis insère dans la nouvelle table `volunteer_applications`. Réponse de réception seulement après commit ; aucun engagement de sélection ni promesse d’e-mail tant que le worker n’est pas opérationnel.

Le formulaire historique de l’accueil est désormais signalé comme indisponible : il ne tente plus d’insertion directe anonyme. Ne pas réactiver la politique historique `WITH CHECK (true)`.

## 3. Newsletter

### `POST /api/newsletter-subscriptions`

Entrée : `email`, `locale=fr|en|de|es`, consentement explicite/version et anti-abus. Le serveur crée/actualise un état `pending`, génère un jeton aléatoire à forte entropie, n’en conserve que le SHA-256 avec expiration et prépare un e-mail de confirmation. Réponse générique et idempotente, sans révéler les abonnés existants.

### `POST /api/newsletter-subscriptions/confirm`

Jeton transmis par l’utilisateur, vérification hash/expiration/usage, passage à `subscribed` et `confirmed_at` dans une transaction ; invalidation du jeton consommé. Ne pas confirmer à partir d’une simple adresse e-mail. Prévoir un écran de confirmation avant POST afin qu’un scanner de lien ne confirme pas à la place de la personne.

### `POST /api/newsletter-subscriptions/unsubscribe`

Jeton aléatoire dédié ou identité authentifiée vérifiée ; passage à `unsubscribed` avec date et invalidation des futurs envois. Un réabonnement nécessite un nouveau consentement et une confirmation. Aucune liste d’abonnés accessible au navigateur, même avec un compte admin ; exports par outil serveur habilité et audité seulement.

Le formulaire actuel ne stocke rien et indique l’indisponibilité, sans fausse inscription réussie.

## 4. Dossiers et pièces jointes

### `POST /api/project-applications` — création d’un brouillon serveur

JWT participant/soumissionnaire réel. Entrée : `programId`, `programRevision` attendu, `fields` conforme à `ApplicationFields` et consentement **de dépôt distant** versionné. Le serveur lit le programme public actuel, vérifie son existence/éligibilité et sauvegarde un snapshot titre/version. Le propriétaire provient du JWT ; le statut initial est `draft`.

Les déclarations locales `localConsent` et les textes indiquant « dans ce navigateur » ne sont **pas** un consentement de transfert. Avant de raccorder l’interface, ajouter le consentement distant approuvé par ASM et adapter le schéma versionné. Ne pas réutiliser aveuglément la case locale.

### `POST /api/project-applications/:id/files`

JWT propriétaire, dossier éditable et version attendue. Métadonnées autorisées : `kind=description|budget|registration|supporting`, nom, taille, MIME ; le serveur choisit les UUID et le chemin `<owner>/<application>/<file>` sans extension utilisateur. Upload proxy ou URL d’upload signée limitée dans la quarantaine privée. Ne jamais donner un droit générique d’upload/update sur le bucket.

Contrôles serveur : 5 Mo/fichier, 6 pièces et 20 Mo au total, limites vérifiées sous verrou de dossier pour éviter les dépassements concurrents ; contenu réel PDF/JPEG/PNG/XLSX, contrôle de structure ZIP/XLSX, analyse antivirus et éventuelle neutralisation. Calcul SHA-256 côté serveur ; ne pas accepter comme preuve celui fourni par le navigateur. L’autorisation MIME du bucket n’est pas un antivirus.

Après analyse effective : fichier sain déplacé vers `application-documents` puis métadonnées `clean`, bucket, chemin et `scanned_at` cohérents ; fichier rejeté maintenu inaccessible puis purgé selon la politique. Prévoir compensation si la copie Storage et la transaction SQL ne réussissent pas ensemble. Pas de lecture navigateur de la quarantaine, y compris par l’admin.

### `POST /api/project-applications/:id/submit`

JWT propriétaire et version attendue. Sous transaction/verrou, revalider les six étapes : dates, budget, demande/enveloppe, cofinancement, structure, consortium Novae, pièces obligatoires, formats/scans et déclarations. Vérifier l’e-mail par rapport à l’identité authentifiée. Les limites détaillées de `projectApplicationForm.ts` servent de référence à porter côté service, pas de garantie serveur existante.

Tous les fichiers requis doivent être stockés et sains. Le serveur passe à `submitted`, horodate `submitted_at`, incrémente la révision, ajoute `application_events` et une tâche de reçu avec idempotence. Réponse : référence et statut enregistrés. Le reçu confirme uniquement la réception technique. Un scan en attente → traitement en attente clairement annoncé, jamais « dossier reçu complet ».

### Lecture et décisions

- `GET /api/project-applications` / `GET /api/project-applications/:id` : même identité/RLS, pagination stable ; pas de recherche d’un autre compte par e-mail.
- `GET /api/project-applications/:id/files/:fileId/download` : propriétaire/personnel habilité, fichier `clean` vérifié ; URL signée temporaire, courte durée, nom de téléchargement assaini. Pas d’URL publique.
- `POST /api/project-applications/:id/withdraw` : propriétaire, règles de retrait et conservation validées par ASM ; événement et version.
- `POST /api/admin/project-applications/:id/decision` : décision du personnel habilité seulement, statut/transition contrôlés, date/auteur, audit et notification réelle éventuelle. L’admin applicatif n’est pas une autorisation à déclarer un fichier infecté comme sain.
- Suppression/purge : processus serveur explicite couvrant lignes, objets Storage, références et politique légale. `ON DELETE CASCADE` ne supprime pas automatiquement les fichiers physiques.

L’aperçu PDF et l’historique actuels lisent encore IndexedDB : ils devront être raccordés au dépôt distant, tout en conservant la distinction entre ancienne référence locale et nouvelle référence serveur.

## 5. Paiements et paramètres publics

### `POST /api/payments/checkout`

JWT donateur lorsque requis par le parcours validé ; entrée campagne, montant positif en centimes EUR, fréquence et méthode autorisée. Le serveur relit la campagne, contrôle les bornes et crée une session chez le prestataire retenu. Ni numéro de carte, ni CVC, ni secret n’est stocké dans Supabase/app. Utiliser la page/champs hébergés du prestataire. La configuration publique doit exclure les secrets et remplacer explicitement les références bancaires/crypto fictives ; son modèle dépendra des moyens approuvés par ASM.

### `POST /api/payments/webhook`

Pas de JWT utilisateur ; signature fournisseur sur le **corps brut**, vérification horodatage/replay et secret dédié. Ne pas autoriser ce endpoint par simple CORS ou par un champ `status=confirmed`.

Après signature : vérifier la référence réelle auprès du prestataire si nécessaire, le montant, EUR, la campagne, le propriétaire et la transition de paiement. Événement dédupliqué par `(provider,event_id)` dans `payment_webhook_events` ; `provider_reference` du registre `donor_donations` unique. Écriture du registre et marquage de l’événement dans une transaction, verrou/conflit géré. Pas de double crédit en cas de requêtes concurrentes ou de retry ; événement invalide/échoué non marqué traité. Conserver un hash expurgé du payload, pas les données de carte.

Aucune redirection de paiement, capture d’écran ou pièce de virement envoyée par un navigateur ne vaut confirmation. Virements et crypto nécessitent un rapprochement fiable explicitement défini. Les remboursements/abonnements nécessitent leurs vrais événements et leur propre suivi ; le champ fréquence mensuelle n’installe pas un prélèvement. Aucun reçu fiscal sans validation juridique et comptable.

## 6. Worker d’e-mail

`delivery_jobs` est une file préparée, pas un service d’envoi. Le worker serveur doit :

1. Réserver atomiquement les jobs disponibles (`FOR UPDATE SKIP LOCKED` ou mécanisme équivalent) et limiter les tentatives ;
2. Résoudre la ressource et le destinataire autorisé sans accepter un modèle arbitraire ou du HTML du client ;
3. Envoyer via domaine vérifié avec identifiant d’idempotence, conserver un identifiant fournisseur ;
4. Marquer `sent` uniquement après acceptation réelle par le fournisseur (qui n’est pas une preuve de remise en boîte) ;
5. Gérer crash après envoi/avant commit, retries, backoff, verrou périmé, bounces/désinscription et supervision des échecs ;
6. Ne jamais stocker/logguer les jetons bruts ou secrets dans les jobs et erreurs. Pour une confirmation newsletter, le jeton brut doit être transmis de manière éphémère ou régénéré de façon sûre lors d’une nouvelle tentative ; le schéma actuel ne le stocke pas.

Le SMTP Supabase Auth et les e-mails applicatifs sont deux flux distincts à configurer et tester. La file `asm-mail-outbox` actuelle reste une simulation de navigateur ; ne pas l’importer comme des e-mails réellement envoyés.
