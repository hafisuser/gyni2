# Espace donateur

> Raccordement : voir le guide central [`supabase-integration.md`](supabase-integration.md), notamment l’ordre complet des **neuf migrations**, le traitement des tables historiques et les services encore non raccordés. Les descriptions locales ci-dessous ne constituent pas une activation distante.

## Fonctionnalités activées

L’espace `/donateur` conserve le thème rose et la même structure que l’admin.

- **Campagnes soutenues** : regroupement des dons du compte par campagne ; progression et montants globaux lus dans le catalogue administrable ; contribution personnelle calculée depuis les enregistrements du compte. Accès direct à la bonne campagne par `/campagnes?campaign=<id>`. Si une campagne est supprimée du catalogue, le nom enregistré lors du don et l’historique restent disponibles.
- **Faire un don** : accès au catalogue puis au parcours existant de soutien. Ce parcours est une **simulation locale**, sans débit ni transmission à une banque. L’état final et le bouton de confirmation l’indiquent. Le choix « mensuel » n’active aucun prélèvement ni abonnement. Les justificatifs fictifs restent en mémoire pendant la modale, ne sont ni transmis ni conservés dans l’historique. Le champ est limité à 5 Mo. Ne saisir aucune donnée bancaire ou pièce justificative réelle dans cette démonstration.
- **Historique** : recherche par campagne/référence, filtre année et fréquence déclarée, remise à zéro, rafraîchissement. Les totaux de l’en-tête restent ceux du compte entier, l’export utilise seulement les résultats filtrés.
- **Détail** : référence, montant, campagne, date, moyen, fréquence et état ; modale accessible au clavier, fermeture par Échap/bouton et retour au bouton d’origine.
- **Téléchargements** : CSV UTF-8 avec BOM, échappement des guillemets et neutralisation des préfixes de formules de tableur ; récapitulatif informatif `.txt` par don. Ces fichiers **ne sont pas des reçus fiscaux ni des preuves de paiement**. Le récapitulatif ne contient pas l’adresse e-mail du compte.
- **Profil** : ajout/remplacement/suppression de photo, mêmes formats et contrôles que pour le participant (voir `docs/member-workspace.md`).
- **Messagerie** : écrire à l’admin et recevoir une réponse dans l’espace ; l’admin identifie le rôle « Donateur » dans la conversation. Son compteur prend aussi en compte les conversations donateur en attente de réponse.
- **Notifications** : réponse admin, badge non lu, accès au message et lecture individuelle/globale persistée. Pas d’e-mail ni de push. Les liens de navigation, cloche, enveloppe et recherche pointent vers les vraies rubriques, y compris sur mobile.
- **Démarches** : accès à la messagerie pour demander un reçu officiel, une information ou la gestion d’un éventuel abonnement/remboursement. Le site ne prétend pas réaliser ces opérations financières lui-même.

Les faux indicateurs « 1 020 vies », « 98 % de transparence », « +240 € ce mois », etc. ont été retirés. Les compteurs proviennent des dons effectivement enregistrés : total, nombre de dons et campagnes, montant du mois. En mode distant, les montants `pending` et `refunded` ne contribuent pas aux totaux confirmés ; leur historique reste visible. Un remboursement partiel n’est pas modélisé par cette première table et nécessitera des écritures comptables dédiées avant prise en charge.

## Mode local actuel

Les dons sont lus dans `localStorage` (`asm-donations`), les photos/messages/notifications dans `asm-member-workspace-v1`. Une mutation des dons déclenche une actualisation du tableau de bord ; les événements `storage` permettent aussi une actualisation entre onglets de la même origine. Les dons sans compte mais portant l’e-mail du compte peuvent être affichés puis rattachés au compte ; **un don déjà rattaché à un autre identifiant n’est jamais récupéré par simple correspondance d’e-mail**.

Un fichier de stockage illisible, une écriture refusée ou un quota plein déclenche une erreur, sans faux succès ni écrasement silencieux. Les montants ajoutés sont arrondis au centime, positifs et bornés à un milliard d’euros ; les identifiants des dons sont uniques. Un ancien enregistrement doit respecter le format existant `Donation` pour être repris.

Les simulations locales ne sont pas envoyées à ASM ni importées automatiquement dans Supabase. Les sessions et le stockage de démonstration ne constituent pas une sécurité de production ; ne pas y stocker d’informations confidentielles. Effacer les données du site efface l’historique local, la photo et les échanges. L’export CSV permet d’en conserver une copie informative.

## Préparation Supabase

La migration **`20261201020000_enable_donor_workspace.sql`** s’applique après les deux migrations CMS/espace membre, dans l’ordre. Elle :

1. autorise le rôle de message `donateur` uniquement pour un utilisateur Auth dont `app_metadata.space = "donateur"` ; le rôle admin continue d’être vérifié dans `app_metadata.role` ;
2. conserve la confidentialité des profils, photos, conversations et notifications avec les règles RLS existantes ;
3. ajoute **`donor_donations`**, un registre de dons en EUR lisible par le propriétaire ou l’admin, **sans aucun droit INSERT/UPDATE/DELETE pour les clients**, même admin ;
4. conserve une référence prestataire unique, un montant positif, la fréquence déclarée, le moyen et les états `pending`, `confirmed`, `refunded` ;
5. ne référence pas le catalogue par une contrainte de suppression : supprimer une campagne ne supprime pas l’historique financier. Supprimer un utilisateur Auth lié à des dons est bloqué par `ON DELETE RESTRICT`, pour imposer une décision de conservation/anonymisation conforme à la politique comptable et de confidentialité.

En mode `VITE_CONTENT_BACKEND=supabase`, l’espace lit exclusivement ce registre distant, paginé par 500 lignes, filtré par `user_id`, au chargement, au retour sur la page, après « Actualiser » et toutes les 60 secondes. Une erreur distante n’active jamais un repli vers des dons locaux. Le parcours de soutien ne peut pas confirmer un don en mode distant tant que le backend de paiement n’est pas raccordé.

**Aucun paiement réel, webhook, abonnement bancaire ou remboursement n’est implémenté par cette étape.** La table est prête à recevoir des écritures venant exclusivement d’un backend privilégié de confiance, après vérification de signature/idempotence des événements du prestataire. Elle ne transforme pas un choix du navigateur en encaissement. Aucun secret de paiement ni clé `service_role` ne doit être exposé dans une variable `VITE_*`.

### À finaliser avant les vrais dons

- Appliquer les migrations sur un environnement Supabase de recette et vérifier deux comptes donateur distincts, l’admin et un visiteur anonyme.
- Raccorder Supabase Auth et les parcours de création de vrais comptes selon `docs/admin-content.md` (les créations locales restent bloquées en mode distant).
- Implémenter côté serveur le prestataire de paiement, les webhooks vérifiés, rapprochements, remboursements, devises supplémentaires si nécessaires et traitement idempotent des événements ; définir le sens métier des dons récurrents.
- Définir l’émission officielle des reçus fiscaux, les règles de conservation/anonymisation, sauvegardes et restauration.
- Tester le Storage hébergé pour les photos ; les tests PostgreSQL embarqués valident les politiques mais ne remplacent pas une recette de l’API Storage.

## Vérifications

`tests/donorWorkspace.test.mjs` couvre l’isolation/rattachement des dons, les erreurs et arrondis, les filtres, totaux, CSV, récapitulatifs, messages/notifications donateur et l’adaptateur distant sans repli local. `tests/memberWorkspace.test.mjs` vérifie aussi la migration donateur dans PostgreSQL : rôle de message, confidentialité, notification de réponse, photos et registre financier impossible à modifier par le navigateur.

Le parcours navigateur vérifie : état vide, données réelles locales, exclusion d’un don d’un autre compte avec le même e-mail, campagne retirée, filtres et téléchargements, détail/Échap, photo persistée, message et réponse admin dans deux onglets, lecture des notifications, campagne ciblée et nouvel enregistrement de simulation, persistance et largeurs de 375 à 1440 pixels.
