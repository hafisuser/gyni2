# Parcours d'inscription vérifié — préparation, pas de mise en production

**Attention : ce travail n'est pas complet. Le SQL et le correctif frontend sont rangés dans `docs/drafts/` et ne sont pas déployés automatiquement. Ne pas les appliquer en production avant une vérification de bout en bout sur une base de test.** La notification automatique après décision admin n'est pas encore raccordée. Les tests locaux simulent Auth et ne prouvent pas le fonctionnement réel du hook ou des liens e-mail.

## Conception préparée

- Auth Supabase crée les comptes et envoie les liens : aucun code ne confirme l'adresse manuellement. Le client utilise PKCE.
- Une inscription directe crée une demande liée à l'identifiant Auth. Seul un administrateur peut l'approuver, après confirmation de l'adresse.
- Les parcours don et projet attribuent respectivement les espaces donateur et participant. Le choix du parcours est public et ne prouve ni un don ni une candidature ; ces types de comptes peuvent donc être obtenus sans validation admin, comme convenu. Un paiement ou un projet reste soumis à ses propres règles.
- Le hook `public.asm_access_token_hook` doit être activé dans Supabase Auth pour empêcher l'émission de jetons aux demandes en attente. Sans lui, cette garantie est absente. La confirmation obligatoire des e-mails dans Supabase est également indispensable : si elle est désactivée, Supabase confirme les adresses sans preuve.
- Les anciennes demandes sans compte Auth vérifié doivent être refusées et leurs demandeurs invités à se réinscrire. Les comptes déjà créés par l'ancien système ont pu être marqués confirmés sans preuve : il faut les auditer et organiser leur revalidation séparément avant d'affirmer que toutes les adresses sont vérifiées.

## Préparation sur un projet de test

1. Configurer Supabase Auth : confirmation obligatoire des adresses, SMTP Resend fonctionnel, URL du site et URL de redirection `/connexion` autorisées. Ne pas mettre de secret dans le navigateur ou Git.
2. Appliquer les migrations dans l'ordre, puis configurer **Authentication → Hooks → Custom Access Token** sur la fonction Postgres `public.asm_access_token_hook`. Si un hook est déjà configuré, le fusionner plutôt que l'écraser.
3. Déployer le frontend correspondant sur l'environnement de test. Vérifier notamment qu'un lien PKCE confirme l'adresse avant le refus éventuel du jeton lorsque l'admin n'a pas encore approuvé ; les comportements Auth peuvent dépendre de la version et du parcours.
4. Tester : aucun jeton pour une demande directe avant approbation, confirmation avant décision, rejet, approbation puis connexion ; accès automatique des comptes don/projet uniquement après confirmation ; nouvelle tentative sur une adresse déjà existante ; maintien du type des comptes existants ; refus des manipulations de métadonnées pour obtenir le rôle admin ; maintien de l'accès administrateur ; sessions et renouvellements ; lien ouvert sur un autre appareil et nouvel envoi de confirmation.
5. Mettre en place et tester une vraie notification de décision admin et son traitement d'erreur. À ce stade aucun e-mail de décision n'est envoyé automatiquement.

Il reste aussi à traiter le doublon historique des migrations de la boîte d'aide avant de rejouer toutes les migrations sur une base vierge. Suspendre les inscriptions pendant une migration de production et conserver une procédure de retour arrière : un hook invalide peut empêcher toutes les connexions.
