# Synchroniser l’aperçu WebContainer avec la branche ASM

## Pourquoi le formulaire n’apparaissait pas

Deux historiques avaient divergé depuis `0089ed59c18462b2851419d32d19a01dfd5e8057` :

- historique Bolt jusqu’à `c74e4824b671c90f730831a3b1153b73f74e58a0` : quatre commits (.gitignore, deux migrations de privilèges Supabase, diagnostic et tests) ;
- branche Arena jusqu’à `18b71c75855a512a2bc4edf7b857de283107191f` : trois commits (premier administrateur réservé, SEO, formulaire de demande d’accompagnement).

Le nom de branche affiché n’atteste pas que ses fichiers locaux correspondent au commit distant. Un aperçu `*.webcontainer-api.io` exécute sa propre copie de travail. Un push GitHub ne remplace pas automatiquement cette copie déjà ouverte.

Les deux historiques sont réunis par un commit de fusion sur **`arena/9384988f-giniya`** : aucun rebase, reset ou push forcé. Les quatre commits Bolt restent dans l’ascendance, et les changements de l’interface sont conservés. **Aucune fusion vers `main` n’est nécessaire pour un aperçu qui utilise cette branche ; aucune fusion de la PR vers `main` n’est effectuée dans cette opération.**

## Mettre l’aperçu à jour

Dans le terminal du projet WebContainer, commencer uniquement par les contrôles :

```bash
git branch --show-current
git status --short
git rev-parse HEAD
git fetch origin
git log -1 --oneline origin/arena/9384988f-giniya
```

- La branche doit être `arena/9384988f-giniya`.
- Si `git status --short` affiche des fichiers modifiés, **ne pas les écraser** : sauvegarder/revoir ces changements avant toute synchronisation.
- Si la branche est différente, ou si de nouveaux commits locaux ont encore divergé, arrêter et demander une réconciliation ; ne pas utiliser de `reset --hard`, de changement de branche forcé ou de `push --force`.

Si la branche correspond et la copie est propre :

```bash
git pull --ff-only origin arena/9384988f-giniya
```

Cette commande doit avancer sans créer de fusion supplémentaire pour une copie demeurée au commit `c74e482…`, désormais ancêtre de notre branche réunie. Si elle refuse, ne pas forcer : conserver le message et les identifiants des commits pour un diagnostic.

Relancer ensuite les dépendances et l’aperçu si nécessaire :

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

Arrêter auparavant l’ancien serveur du projet pour éviter qu’un deuxième serveur parte sur un autre port tandis que l’onglet conserve l’ancien aperçu. Utiliser les commandes de prévisualisation de l’outil si celui-ci gère le serveur à votre place.

## Vérifier le résultat

Après la consolidation, le diagnostic technique `/version.json` indique le
commit de la copie réellement servie et signale ses modifications locales.
Le repère visible dans le pied de page a ensuite été retiré à la demande d’ASM. Voir aussi [l’état consolidé](etat-consolide.md). Si ce
fichier est absent de l’aperçu, il peut encore servir une version antérieure à
ce diagnostic : vérifier la copie Git plutôt que supposer une synchronisation.

Dans les fichiers synchronisés :

- `src/i18n/translations.ts` contient le texte « Besoin d’aide ou » et « Déposer une demande » ;
- `src/components/giniya/CTA.tsx` utilise `SupportRequestModal` ;
- `src/components/SupportRequestModal.tsx` existe.

Dans l’aperçu :

1. Ouvrir l’accueil, choisir le français et rejoindre la section « Passons à l’action » (`/#cta`).
2. Activer la première carte : « Besoin d’aide ou d’accompagnement ? ».
3. Cliquer sur « Déposer une demande » : la fenêtre doit proposer nom, e-mail, téléphone, texte et pièce jointe facultative, sans inscription.

**L’ouverture de la fenêtre ne dépend pas du service e-mail.** En revanche, l’envoi réel exige une API Node et les variables serveur décrites dans `demandes-accompagnement.md`. Un aperçu Vite seul dans WebContainer ne constitue pas un déploiement de cette API et ne prouve pas qu’un e-mail part réellement. Ne jamais présenter une simulation ou l’ouverture d’un client mail comme une livraison confirmée.

## Supabase

La chaîne comprend neuf migrations. Les deux fichiers reçus de Bolt sont conservés avec leurs noms et contenus d’origine, y compris le double suffixe `.sql.sql`. Les contrôles couvrent les fonctions internes, les droits nécessaires à RLS/CHECK et la persistance du fonctionnement des déclencheurs lors d’écritures autorisées.

Aucune migration distante, aucune modification DNS, aucun service d’e-mail et aucune réinitialisation de compte ne sont exécutés par la fusion Git. Vérifier l’historique réel des migrations du projet avant toute application distante ; ne pas rejouer aveuglément des scripts déjà enregistrés. Voir `supabase-integration.md`.

## Contrôles de la réconciliation

- 60 tests automatisés réussis, dont la chaîne des neuf migrations et les vérifications d’ACL/RLS.
- Les six fonctions de déclencheur restent interdites en appel direct à `anon` et `authenticated`, et exécutables par `service_role`.
- Écritures authentifiées contrôlées après les neuf migrations : validation et version des catalogues, journal d’audit, message admin, création/lecture d’une notification et version d’un contact commercial.
- TypeScript et build réussis ; ESLint sans erreur, avec les quatre avertissements Fast Refresh préexistants. L’avertissement de taille du bundle reste présent.
- Les deux migrations Bolt gardent leur contenu d’origine ; le code de la carte et du formulaire reste identique au commit `18b71c7` déjà testé.

Ces contrôles sont locaux. Ils ne certifient pas une mise à jour du WebContainer distant, l’état d’une base Supabase hébergée ni une livraison d’e-mail.
