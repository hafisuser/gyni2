# Demandes d’aide dans l’espace administrateur

Le formulaire public envoie les champs et la pièce jointe facultative à `/api/support-inbox` sur le même domaine. La fonction Vercel contrôle l’origine, l’adresse IP de confiance, la taille, les champs et la signature du fichier, puis appelle une fonction privilégiée de la base Bolt/Supabase. La demande apparaît dans « Demandes d’aide » de l’espace administrateur, avec les états À traiter, En cours et Traitée. Les pièces sont téléchargeables uniquement par un administrateur ; leur format n’atteste pas leur innocuité. Aucun e-mail ou notification n’est envoyé automatiquement. L’administrateur doit consulter la boîte et répondre lui-même.

## Mise en service

1. Demander à Bolt d’appliquer `supabase/migrations/20261220120000_support_inbox.sql` **après les migrations précédentes**, sur la même base que celle utilisée par le site. Ne pas réappliquer si la migration est déjà installée.
2. Dans les variables d’environnement **serveur Vercel**, configurer :
   - `SUPPORT_DATABASE_URL` : URL HTTPS du projet Bolt/Supabase du site, sans chemin.
   - `SUPPORT_DATABASE_SECRET_KEY` : clé serveur privilégiée du même projet. Elle ne doit jamais être placée dans une variable `VITE_`, le code client, Git ou une conversation.
   - `CONTACT_ALLOWED_ORIGINS` : origines HTTPS exactes autorisées, séparées par des virgules et sans slash final.
   - `CONTACT_RATE_LIMIT_SALT` : secret indépendant d’au moins 32 caractères, côté serveur uniquement, utilisé pour pseudonymiser les IP dans les compteurs.
3. Redéployer Vercel avec la fonction `api/support-inbox.mjs`. Resend et Upstash ne sont pas nécessaires à ce parcours. `api/support-request.mjs` reste l’ancienne API e-mail et n’est plus appelée par ce formulaire.
4. Avec un vrai compte admin confirmé, envoyer une demande de test non sensible, avec puis sans petite pièce, vérifier son apparition, ses changements d’état et le téléchargement. Vérifier aussi qu’un compte non-admin ne voit ni demandes ni pièces. Les tests locaux ne prouvent pas le fonctionnement du déploiement réel.

Les compteurs en base limitent les demandes par IP pseudonymisée et globalement ; les entrées expirées sont supprimées lors d’une soumission ultérieure. Prévoir surveillance, politique de conservation/suppression des demandes et traitement sécurisé des pièces. Les adresses IP brutes ne sont pas stockées. Si la base ou la configuration serveur est indisponible, l’enregistrement n’est pas confirmé et le formulaire conserve les données pour réessayer. La référence de soumission reste stable tant que le formulaire est ouvert pour éviter les doublons en cas de réponse perdue.
