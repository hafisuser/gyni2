# Candidatures aux appels à projets

> Raccordement : voir le guide central [`supabase-integration.md`](supabase-integration.md), notamment l’ordre complet des **neuf migrations**, le traitement des tables historiques et les services encore non raccordés. Les descriptions locales ci-dessous ne constituent pas une activation distante.

## Parcours

Depuis `/projets`, « Soumettre un dossier » (dans la fiche de détails ou sur une carte) ouvre le même formulaire, lié à l’appel sélectionné.

- Une session de l’espace `participant` accède directement au formulaire.
- Un visiteur peut créer un profil **participant** ou **soumissionnaire**, ou se connecter à son compte existant sans quitter la fiche.
- Le profil soumissionnaire utilise l’espace participant existant, sans ajouter de privilège ni créer un nouvel espace.
- Les autres espaces sont invités à utiliser un compte adapté. Les comptes en attente d’approbation dans l’ancien parcours restent soumis à cette approbation.

Les six étapes sont : identification du projet, informations du participant, informations professionnelles, soumission, pièces jointes, déclarations sur l’honneur. Le retour à une étape conserve les réponses et les fichiers tant que le formulaire reste ouvert. Une fermeture avec des modifications non enregistrées demande confirmation. Les données de formulaire ne sont pas enregistrées automatiquement en brouillon.

Le programme sélectionné est verrouillé. Les champs structure et justificatif légal dépendent du type de candidat ; un consortium renseigne ses partenaires et leurs responsabilités. Le fonds Novae nécessite un consortium. Les fourchettes de financement annoncées restent indicatives ; les contrôles bloquent notamment les montants non positifs, une demande supérieure au coût total ou à l’enveloppe globale, et le cumul de financements supérieur au coût total.

Pièces proposées : présentation du projet, budget prévisionnel et, pour les structures / consortiums, justificatif d’existence légale. Documents complémentaires facultatifs. Formats : PDF, JPEG, PNG, XLSX ; 5 Mo par fichier, 20 Mo et 6 fichiers maximum par dossier. Les extensions, types MIME et signatures minimales sont contrôlés côté client. Aucun document d’identité, médical ou bancaire personnel n’est demandé.

## Limite importante : démonstration locale, pas de dépôt auprès d’ASM

Le dépôt de production n’est **pas** connecté à un serveur. L’interface le signale avant la création du compte, tout au long du formulaire, dans le consentement final, dans le résultat et dans « Mes candidatures ».

- Les comptes de ce parcours sont conservés dans `localStorage` sous `asm-applicant-accounts`. Contrairement aux anciens comptes mockés, leur mot de passe n’est pas stocké en clair : PBKDF2 / SHA-256, sel aléatoire de 16 octets, 210 000 itérations. Utiliser uniquement des mots de passe de test.
- La session utilise la clé existante `asm-session` et permet la reconnexion via `/connexion` ou depuis le formulaire.
- Les réponses **et les fichiers binaires**, après consentement explicite, sont conservés dans IndexedDB (`asm-project-applications`, store `applications`). Aucun mot de passe n’est inclus dans un dossier.
- Le statut est `stored_locally`, pas « envoyé », « reçu » ou « approuvé ». La référence est uniquement locale.
- Le succès n’est affiché qu’après la fin effective de la transaction IndexedDB. En cas d’échec, le formulaire et les fichiers restent disponibles en mémoire pour réessayer.
- L’espace participant permet de consulter les dossiers de ce compte sur cet appareil, d’exporter les réponses en JSON, de télécharger chaque pièce et de supprimer définitivement un dossier local.
- Les données ne sont pas synchronisées entre navigateurs, appareils ou environnements de preview. Effacer les données du navigateur les supprime.

Ces mécanismes et les filtres par compte ne constituent **pas** une authentification ni une autorisation de sécurité serveur. Les sessions locales restent modifiables dans le navigateur. Ne pas utiliser ce mode pour recueillir des dossiers réels ou sensibles.

## Aperçu, PDF et e-mail manuel

Après la transaction d’enregistrement, le candidat est dirigé vers `/participant/candidatures/:applicationId`. Cette page dédiée, accessible aussi dans l’historique de l’espace participant/soumissionnaire, reprend les six parties, les réponses complètes, les montants, les déclarations, la date et la référence locale. La lecture du dossier est filtrée par le compte connecté ; un identifiant absent ou celui d’un autre compte n’affiche aucun document.

« Imprimer / Enregistrer en PDF » appelle l’impression du navigateur. La feuille A4 exclut navigation et commandes, conserve les textes complets et les six parties, et inclut un inventaire des pièces jointes. Les fichiers binaires ne sont pas incorporés au PDF : ils restent téléchargeables séparément depuis l’aperçu et l’historique.

« Préparer l’e-mail à ASM » ouvre un lien `mailto:` vers `contact@amour-solidarite.org`, l’adresse de contact déjà affichée dans le pied de page. Le sujet et le brouillon reprennent le programme et la référence du dossier. Le candidat doit enregistrer le PDF, le joindre avec les justificatifs dans sa propre messagerie, puis envoyer lui-même le message. Aucun service d’e-mail simulé n’est utilisé pour prétendre envoyer ce dossier ; les pièces jointes ne sont pas ajoutées automatiquement. Le site ne peut pas constater l’envoi ni la réception du message et ne change donc pas le statut local en « reçu » ou « envoyé ».

## Avant une ouverture aux candidatures réelles

Remplacer l’authentification mockée par un fournisseur serveur (par exemple Supabase Auth), puis raccorder l’adaptateur `src/lib/projectApplications.ts` à une API :

1. Vérifier l’identité et les rôles côté serveur ; appliquer des politiques d’accès par propriétaire et par personnel habilité.
2. Revalider le programme, les champs, les montants et les pièces côté serveur ; mettre en place idempotence et limitation des requêtes.
3. Conserver les fichiers dans un stockage privé avec URLs temporaires, analyse antivirus et validation complète des formats (le contrôle ZIP d’un XLSX côté client ne suffit pas).
4. Finaliser les règles officielles de chaque programme, les pièces obligatoires et les déclarations juridiques avec ASM.
5. Définir la politique de confidentialité, la base légale, la durée de conservation, les droits de suppression et les destinataires habilités.
6. Ajouter les statuts serveur, l’accusé de réception et les notifications uniquement après un dépôt serveur confirmé.

Aucune migration n’a été appliquée, aucun e-mail n’est envoyé et aucun financement n’est engagé par ce formulaire.

## Vérifications

`npm test` couvre le catalogue, les six étapes pour les onze programmes, les montants et dates, les conditions de consortium, les pièces jointes, les déclarations, la conservation binaire et la suppression dans IndexedDB, les erreurs de stockage et les nouveaux identifiants locaux.

Les pièces jointes de test sont des PDF synthétiques sans données personnelles. `fake-indexeddb` est une dépendance de développement uniquement.
