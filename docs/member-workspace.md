# Espace participant / soumissionnaire

> Raccordement : voir le guide central [`supabase-integration.md`](supabase-integration.md), notamment l’ordre complet des **neuf migrations**, le traitement des tables historiques et les services encore non raccordés. Les descriptions locales ci-dessous ne constituent pas une activation distante.

## Fonctions disponibles

Les deux profils utilisent `/participant` (le rôle « Soumissionnaire » ne donne aucun droit admin).

- **Photo de profil** : ajout, remplacement, suppression avec confirmation ; affichage dans l’en-tête et la carte profil. JPG, PNG ou WebP de 5 Mo maximum. Le navigateur décode l’image, refuse les formats invalides/SVG, recadre au centre et réencode en JPEG 256 × 256. Les métadonnées du fichier source ne sont pas conservées. Les images de plus de 40 mégapixels ou de 12 000 pixels sur un côté sont refusées.
- **Mes projets souscrits** : liste réelle, groupée par appel, à partir des candidatures enregistrées par l’utilisateur courant dans IndexedDB. Accès à la fiche du catalogue actuel et à l’aperçu du dernier dossier ; l’historique conserve l’accès à tous les dossiers. Un appel supprimé du catalogue n’efface pas les dossiers existants et reste affiché avec son titre sauvegardé. Les autres comptes ne sont pas inclus.
- **Candidatures** : les actions existantes (aperçu complet, PDF, téléchargement et suppression) sont conservées. Une souscription signifie ici « dossier enregistré localement », **pas** « accepté, sélectionné ou reçu par ASM ». Les campagnes, événements et chiffres d’impact fictifs ont été retirés du tableau de bord participant et remplacés par les compteurs réels de dossiers, projets, messages et notifications.
- **Messagerie** : conversation privée participant → administration, puis réponse depuis `/admin` → « Messagerie participants ». Une seule conversation par compte, messages texte de 1 à 4 000 caractères, ordre chronologique, date et distinction des rôles. Pas d’e-mail automatique, de pièces jointes, d’accusé de lecture ou de promesse de réponse. En cas d’échec, le texte reste dans le formulaire et aucun succès n’est annoncé.
- **Notifications internes** : une réponse de l’admin crée automatiquement une notification pour le seul destinataire. Badge de non-lus sur la cloche, liste, accès à la réponse, lecture individuelle ou globale persistée. Pas de notification de dossier « accepté » ni de faux message prérempli.
- Les liens de navigation, actions rapides, cloche et enveloppe mènent aux rubriques correspondantes ; l’enveloppe participant ouvre désormais la messagerie, y compris sur mobile. L’enveloppe admin mène aux messages des participants. Le compteur admin indique les conversations dont le dernier message attend une réponse, pas un accusé de lecture.

## Fonctionnement actuel : local

Le site reste avec `VITE_CONTENT_BACKEND=local`. Le module `src/lib/memberWorkspace.ts` enregistre les photos, messages et notifications dans `localStorage`, clé `asm-member-workspace-v1`, en filtrant chaque compte par `user.id`.

- Les échanges sont visibles entre les comptes de démonstration **du même navigateur et sur la même origine du site**, y compris entre onglets ouverts.
- **Rien n’est transmis à ASM sur un autre appareil**. Les interfaces signalent explicitement cette limite. Il ne s’agit ni d’un e-mail envoyé ni d’un service de notifications push.
- Pour tester : se connecter comme participant, écrire un message, se connecter comme admin dans le même navigateur, répondre, puis revenir au compte participant. Celui-ci retrouve la réponse et la notification non lue. Dans plusieurs onglets de démonstration, la session déjà ouverte en mémoire reste inchangée ; un rechargement restaure le dernier compte connecté dans ce navigateur.
- Chaque compte ne voit que sa photo, ses messages, ses notifications et ses dossiers. Cette isolation est une **simulation côté navigateur**, pas une sécurité serveur : ne pas utiliser ce mode pour des échanges confidentiels réels. Toute personne ayant accès au stockage du navigateur peut lire les données locales.
- Effacer les données du site efface ces éléments locaux. Une adresse d’aperçu différente ou un autre appareil utilise un stockage différent. Le mode local n’est pas transactionnel entre plusieurs onglets modifiant le même stockage exactement au même instant.
- Le traitement des images demande les API modernes `createImageBitmap` et canvas ; une erreur explicite est affichée si le navigateur ne peut pas traiter le fichier.

## Raccordement Supabase préparé

Aucune base externe ni bucket distant n’a été créé pendant cette implémentation. L’activation reste une opération de finalisation, selon `docs/admin-content.md`.

Appliquer aussi **`supabase/migrations/20261201010000_create_member_workspace.sql`**, après la migration des catalogues. Les tables sont :

| Élément | Accès |
| --- | --- |
| `member_profiles` | Profil/photo du compte authentifié uniquement |
| `member_messages` | Lecture par le propriétaire ou l’admin ; insertion participant dans sa propre conversation ; insertion admin avec rôle admin vérifié |
| `member_notifications` | Lecture et mise à jour de `read_at` par le destinataire uniquement ; insertion automatique côté serveur lors d’une réponse admin |
| bucket privé `profile-photos` | Lecture, ajout et suppression dans le dossier `<auth.uid()>/` du propriétaire uniquement ; JPEG, 300 000 octets maximum |

La migration dépend des services Supabase Auth et Storage (schémas `auth` et `storage`). Elle n’est pas destinée à une base PostgreSQL nue sans ces services. Les participants ne peuvent pas s’attribuer le rôle admin, envoyer au nom d’un autre compte, lire une autre conversation, fabriquer une notification ou modifier un ancien message. Le rôle admin provient exclusivement de `app_metadata.role`, jamais des métadonnées modifiables par l’utilisateur. Les noms affichés sont des libellés de compte, pas une preuve d’identité.

- Le client distant est celui déjà partagé par Supabase Auth et les catalogues. Une session locale ne remplace pas une authentification réelle.
- Les messages et notifications sont lus par pages de 500 afin de ne pas perdre les plus récents à cause de la limite de réponse de l’API. La lecture est renouvelée après une action, au retour sur l’onglet et toutes les 30 secondes. Pas de Supabase Realtime.
- La notification est créée dans la transaction PostgreSQL de la réponse admin ; le participant ne peut pas créer arbitrairement de notifications.
- Les fichiers utilisent des noms uniques, sans écrasement. Seul le chemin est enregistré dans le profil ; l’affichage utilise une URL signée d’une heure, renouvelée lors de la lecture du profil. Après sauvegarde d’une nouvelle photo ou suppression, le client tente de supprimer l’ancien fichier. Un échec de nettoyage peut laisser un fichier orphelin privé ; prévoir un nettoyage périodique. La suppression d’un utilisateur Auth supprime ses lignes par cascade, **pas automatiquement ses fichiers Storage**.
- Les erreurs distantes sont affichées sans basculer vers les messages/photos du mode local.
- Les anciennes données locales ne sont pas envoyées ou importées automatiquement dans Supabase. Leurs identifiants démo ne sont pas des UUID Auth. Prévoir une stratégie explicite de migration si leur conservation est souhaitée.

### Avant l’ouverture au public

1. Appliquer les migrations, vérifier les politiques Storage et créer les vrais comptes/rôles selon le guide d’administration.
2. Tester avec deux comptes réels distincts, un admin, et une session anonyme : confidentialité des messages/photos, refus des écritures illicites, réponse et notification, conservation après reconnexion.
3. Vérifier le comportement et les limites du vrai service Storage hébergé ; les tests PostgreSQL locaux utilisent des tables Storage minimales pour contrôler les politiques, pas le serveur de fichiers Supabase.
4. Compléter les parcours d’inscription réels, toujours différés, et la synchronisation des candidatures/fichiers privés. **Même en mode Supabase, la liste des projets souscrits reste issue des dossiers IndexedDB**, tant que cette migration n’est pas réalisée.
5. Définir conservation/suppression/export des échanges, information de confidentialité, sauvegardes, limitation de débit/anti-abus et suivi opérationnel. La messagerie n’implémente pas encore de modération, d’anti-spam ou de quotas serveur par compte. Ne jamais envoyer de mot de passe ni d’informations de paiement via ces messages.

## Vérifications

`npm test` inclut `tests/memberWorkspace.test.mjs` : isolation locale, notifications de réponse, lecture persistée, erreurs sans faux succès, formats/tailles d’images refusés, connecteur distant sans repli local, pagination et contrôle PostgreSQL/RLS des messages, profils, notifications et chemins Storage. Les tests d’interface ont également vérifié l’ajout/suppression de photo avec conversion réelle, les projets/dossiers, l’échange entre onglets, les badges de lecture et l’affichage de 375 à 1440 pixels. Le parcours complet de candidature/aperçu PDF fait l’objet d’une vérification de non-régression.

## Extension donateur

Depuis l’activation du compte donateur, la photo, la messagerie et les notifications sont aussi disponibles pour `space = donateur`. Appliquer la migration complémentaire `20261201020000_enable_donor_workspace.sql` après celle décrite ci-dessus. Les messages portent leur rôle participant/donateur distinct ; l’admin répond depuis la même messagerie membres. Les règles de confidentialité et les limites du mode local restent identiques. Voir `docs/donor-workspace.md` pour l’historique financier en lecture seule, les exports et les paiements non encore raccordés.

## Extension commercial

La photo, la messagerie et les notifications sont également activées pour `space = commercial`. La migration `20261201030000_enable_commercial_workspace.sql` étend le rôle expéditeur après les trois migrations précédentes. Voir `docs/commercial-workspace.md` pour le CRM privé, les objectifs, les droits d’accès et les limites du mode local.
