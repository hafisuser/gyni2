# Correction de la validation des inscriptions

La migration `20261230120000_fix_account_request_approval.sql` remplace la fonction de décision administrative. La version précédente réintroduisait un appel `gen_random_bytes` non qualifié et avait perdu la génération explicite de l'identifiant Auth. La correction conserve le mot de passe haché déjà choisi et crée explicitement l'identifiant du compte.

Les demandes historiques sans mot de passe sont laissées en attente : l'administrateur peut les refuser et demander une nouvelle inscription. Lorsqu'un compte existe déjà pour la même adresse, la validation est refusée sans modifier son rôle ou son espace ; la personne doit se connecter à son compte existant. Aucun e-mail de décision n'est envoyé automatiquement.

**Limite de sécurité préexistante non résolue :** l'ancien parcours crée le compte en marquant l'adresse e-mail comme confirmée sans preuve de possession. La correction technique conserve ce comportement ; elle ne constitue pas une solution de vérification d'identité et ne doit pas être considérée comme une mise en production sécurisée. Un parcours avec confirmation réelle via Supabase Auth et contrôle de validation administrative reste nécessaire.

Faire appliquer la migration par Bolt après les migrations existantes ; aucune base distante n'a été modifiée ici. Les tests locaux simulent les tables Auth et ne remplacent pas un test d'intégration sur la version Supabase déployée.
