# Déclarations de virement et confirmation manuelle

Dans l’espace donateur, un compte Supabase donateur connecté avec une adresse e-mail confirmée peut déclarer un montant ponctuel pour une campagne du catalogue. La déclaration est enregistrée en attente ; elle ne déclenche aucun virement et ne constitue pas une preuve de paiement. L’identifiant affiché dans l’historique est une référence de déclaration, non un reçu fiscal.

Dans l’espace administrateur, la liste « Virements à confirmer » permet de confirmer une déclaration uniquement après contrôle du relevé bancaire et rapprochement du donateur, du montant et de la référence. La confirmation est atomique, réservée aux administrateurs et journalisée avec l’identifiant de l’administrateur. Seuls les dons confirmés entrent dans les totaux distants. La déclaration ne crée pas d’abonnement mensuel.

## Avant la mise en service

- Appliquer la migration `20261217120000_manual_bank_transfer_declarations.sql` après les migrations précédentes et configurer le site en mode Supabase. La migration n’est pas déployée automatiquement par le code.
- Disposer de comptes donateurs Supabase authentifiés avec `app_metadata.space = donateur` et e-mail confirmé. Le parcours public de création de compte donateur n’est pas encore raccordé à Supabase ; prévoir le provisionnement sécurisé des comptes avant ouverture au public.
- Configurer les coordonnées bancaires partagées dans l’espace admin et ne les publier qu’après vérification. Voir [moyens-paiement.md](moyens-paiement.md).
- Le formulaire public affiche les instructions publiées et permet à un membre connecté de déclarer une intention de virement. Il ne réalise aucun paiement ; aucun reçu fiscal ni rapprochement bancaire automatique n’est généré.
- En cas d’erreur réseau lors d’une déclaration, réessayer sans modifier les données et vérifier l’historique avant de recommencer. La référence est conservée pendant les tentatives dans la page ; après fermeture ou rechargement, contrôler l’historique pour éviter un doublon.

## Comptes participant et commercial

La migration `20261219120000_member_bank_transfers.sql` autorise aussi les comptes participant et commercial authentifiés à déclarer un virement depuis leur espace et à consulter leur propre historique, sans modifier leur type de compte. Elle ne configure pas les coordonnées bancaires et ne crée ni n'approuve de compte. La réception reste à confirmer manuellement. Elle doit être appliquée après les migrations précédentes.
