# Espace commercial et boutons des campagnes

> Raccordement : voir le guide central [`supabase-integration.md`](supabase-integration.md), notamment l’ordre complet des **neuf migrations**, le traitement des tables historiques et les services encore non raccordés. Les descriptions locales ci-dessous ne constituent pas une activation distante.

## Fonctions activées

L’espace `/commercial` conserve le thème bleu et les composants communs aux autres comptes. Il ne contient plus de partenaires ni de statistiques fictifs préremplis.

- **Prospects et partenaires** : ajout, consultation, modification et suppression confirmée de ses propres fiches. Structure obligatoire ; contact, e-mail, téléphone, secteur, notes privées, valeur estimée en euros, étape et relance facultatifs. Limites contrôlées côté connecteur et dans la base préparée. Aucun e-mail n’est envoyé automatiquement : « Préparer un e-mail » ouvre le logiciel de messagerie.
- **Pipeline** : prospection, proposition, négociation, signé et perdu. Cliquer une étape filtre les fiches. Un engagement signé nécessite une date de signature ; quitter cette étape efface cette date. La valeur ouverte exclut les signés et perdus.
- **Recherche / export** : recherche par structure, personne ou secteur, filtre d’étape et réinitialisation. CSV UTF-8 avec BOM, séparateur point-virgule, échappement des cellules et protection contre les formules de tableur. Export des seuls résultats visibles, sans les notes privées.
- **Relances** : échéances des opportunités ouvertes triées par date ; compteur des échéances d’aujourd’hui et en retard. Ouvrir la fiche permet de replanifier ; « Marquer la relance traitée » retire la date. Pas d’e-mail, de notification push ni de calendrier externe automatique.
- **Objectif mensuel** : définition et modification d’un objectif par mois ; progression calculée à partir des montants des seules fiches actuellement signées, selon leur date de signature. Changer ou supprimer ces fiches recalcule la progression : ce n’est pas un historique comptable immuable. Les valeurs sont des engagements **déclarés**, pas des dons reçus, paiements ou chiffre d’affaires certifié. Aucune conversion de devise ; les montants sont saisis en EUR.
- **Profil, messagerie et notifications** : photo ajoutable, remplaçable et supprimable ; conversation commerciale avec l’administration et notification interne lors d’une réponse. Le rôle commercial est identifié dans la boîte de réception admin. Mêmes limites que dans `docs/member-workspace.md`.
- **Erreurs / saisie** : aucune confirmation de succès si l’écriture échoue ; le formulaire est conservé. Confirmation avant suppression et abandon d’une fiche modifiée ; avertissement de fermeture d’onglet avec saisie en cours. Les erreurs de chargement affichent une action de réessai et bloquent les écritures à partir de données potentiellement périmées.

## Mode local actuel

Le mode `VITE_CONTENT_BACKEND=local` utilise `localStorage` : clé `asm-commercial-v1`, version 1, tableaux `contacts` et `goals`. Lecture et écriture filtrées par `user.id`, pas par e-mail. Les événements `asm-commercial-changed`, `storage` et le retour au premier plan actualisent l’interface.

Les comptes commencent sans fiche ni objectif. Le même compte retrouve ses données après rechargement **sur la même origine et dans le même navigateur**. Effacer le stockage les supprime ; aucune synchronisation entre appareils ni transmission à ASM. L’isolation locale sert à la démonstration, pas à protéger des données confidentielles contre une personne ayant accès au navigateur. Ne pas y saisir de données sensibles réelles. Les messages locaux ne sont visibles à l’admin que dans ce même stockage.

Les écritures emploient une révision pour signaler une fiche ou un objectif changé depuis son ouverture. Le stockage local n’est toutefois pas transactionnel entre deux écritures simultanées d’onglets distincts ; utiliser Supabase pour une sécurité et une concurrence serveur réelles. Une donnée locale corrompue déclenche une erreur sans écrasement ni remise à zéro silencieuse.

## Supabase préparé, non déployé

Appliquer les migrations dans cet ordre :

1. `20261201000000_create_managed_catalogues.sql`
2. `20261201010000_create_member_workspace.sql`
3. `20261201020000_enable_donor_workspace.sql`
4. **`20261201030000_enable_commercial_workspace.sql`**

La dernière migration crée :

| Table | Droits du client authentifié |
| --- | --- |
| `commercial_contacts` | Lecture, insertion, modification et suppression uniquement par son propriétaire, dont `app_metadata.space` vaut `commercial` |
| `commercial_goals` | Lecture, insertion et modification dans les mêmes conditions ; un objectif par propriétaire et mois |

Le CRM n’est **pas partagé implicitement avec l’admin**. L’administration voit les messages qui lui sont adressés, pas les notes et fiches commerciales privées. Les comptes participant, donateur, anonymes et les autres commerciaux n’ont pas accès à ces tables. Un futur partage CRM avec l’administration nécessitera une politique explicite.

Le rôle commercial doit être provisionné par un service de confiance dans `app_metadata.space`, jamais à partir des métadonnées utilisateur modifiables. Les déclencheurs imposent une révision initiale de 1 puis un incrément strict, empêchent de changer le propriétaire ou l’identifiant et horodatent les écritures. Le client vérifie le nombre de lignes réellement modifiées pour détecter les conflits. La politique de messagerie autorise le rôle expéditeur commercial uniquement dans sa propre conversation ; les réponses admin continuent à produire une notification serveur.

Les lectures distantes sont paginées par 500, filtrées par propriétaire, renouvelées après action, au premier plan et toutes les 60 secondes. Aucun abonnement Realtime ni repli silencieux vers le stockage local en cas d’échec. Les anciennes fiches locales ne sont pas automatiquement importées. Le raccordement distant dépend de Supabase Auth, des migrations et de la configuration décrite dans `docs/admin-content.md` ; **aucun service externe n’a été modifié dans cette série**.

## Correction des boutons des campagnes

Dans les cartes des campagnes de la page principale, les deux actions n’imposent plus une zone de texte de 119 px dans un bouton de 205 px. Largeur flexible, retours à la ligne et hauteur adaptative permettent de lire les libellés complets, avec une zone distincte pour la flèche. Les colonnes de la carte peuvent rétrécir sur les écrans intermédiaires. L’animation des flèches est conservée, et un indicateur de focus clavier a été ajouté.

Vérification navigateur des deux libellés en français, anglais, allemand et espagnol, à 375, 600, 768, 1024, 1280 et 1440 px : pas de texte tronqué, de chevauchement avec les flèches ni de débordement horizontal de page.

## Validation

- Tests unitaires : validations, dates, montants, calculs mensuels, export protégé, CRUD local isolé, révisions/conflits, erreurs de stockage, requêtes Supabase paginées et absence de repli local.
- Tests SQL sous PGlite : migration complète, droits anonymes et RLS, isolation entre commerciaux, signature datée, contrôle des révisions, objectifs, expéditeur commercial, réponse admin et notification du destinataire.
- Parcours navigateur : création/modification/suppression, recherche et filtre, relance traitée, objectif recalculé, CSV sans notes, confirmations, photo, réponse admin/notification lue, persistance après rechargement, séparation de deux comptes et affichage mobile.
