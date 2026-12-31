# Mettre le site en ligne sur Vercel

Le site est prêt pour un déploiement Vercel. Voici la marche à suivre, dans
l'ordre, sans ligne de commande à taper : tout se fait depuis le tableau de
bord Vercel.

## 1. Importer le projet

1. Pousser ce dépôt sur GitHub (il contient `vercel.json`, la fonction serveur
   `api/support-request.mjs` et son implémentation `server/`).
2. Sur vercel.com : **Add New… > Project**, importer le dépôt.
3. Vercel détecte le modèle d'application web en une page ; les réglages de
   build sont déjà fixés par `vercel.json` (commande `npm run build`,
   dossier `dist`, fonction serveur incluse). Laisser les champs tels quels.

## 2. Renseigner les variables d'environnement

Avant le premier déploiement, dans **Settings > Environment Variables**,
ajouter les 3 variables obligatoires pour la production :

| Variable | Valeur |
| --- | --- |
| `VITE_SUPABASE_URL` | L'adresse de la base du projet (onglet **Settings > API** de la console Supabase). |
| `VITE_SUPABASE_ANON_KEY` | La clé publique « anon » ou « publishable » de la même page. |
| `VITE_CONTENT_BACKEND` | `supabase` — sans elle, le site repart en mode démonstration. |

Les modèles `.env.example` et `.env.server.example` listent ces variables et
les optionnelles (SEO, e-mails). Copier les valeurs depuis le `.env` local,
sans y coller de secret serveur : les variables `VITE_*` sont visibles par
tous les visiteurs du site.

## 3. Déployer et vérifier

1. Cliquer **Deploy**. À la fin du déploiement, Vercel affiche une adresse
   `https://…vercel.app`.
2. Ouvrir le site, puis vérifier les points suivants :
   - la page d'accueil et les pages Campagnes / Appels à projets s'affichent ;
   - la connexion admin `contact@as-mondial.com` fonctionne ;
   - une inscription participant/donateur/commercial crée bien une demande en
     attente visible dans l'espace admin ;
   - le formulaire « Besoin d'aide ou d'accompagnement ? » répond : sans les
     variables serveur, il doit annoncer l'indisponibilité de l'envoi direct
     (comportement normal et sûr), pas de faux succès.
3. Le diagnostic technique est disponible sur `/version.json`.

## 4. L'envoi d'e-mails (optionnel, plus tard)

Le formulaire d'accompagnement envoie de vrais e-mails uniquement si les six
variables serveur listées dans `.env.server.example` sont renseignées dans
Vercel : `RESEND_API_KEY`, `CONTACT_MAIL_FROM`, `CONTACT_ALLOWED_ORIGINS`
(l'adresse `https://…vercel.app` de production, ou mieux : le domaine final),
`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`,
`CONTACT_RATE_LIMIT_SALT`. Tant qu'elles manquent, la fonction répond 503 et
le formulaire l'explique aux visiteurs : aucun faux succès.

## 5. Domaine officiel (plus tard)

Une fois le domaine final réservé, l'ajouter dans **Settings > Domains**, puis
mettre à jour `VITE_SITE_URL` et `VITE_SEO_INDEXABLE=true` pour ouvrir
l'indexation, et `CONTACT_ALLOWED_ORIGINS` pour l'envoi d'e-mails.

## Mises à jour

Chaque push sur la branche principale déclenche un nouveau déploiement
automatique. Les aperçus (previews) de Vercel sont automatiquement `noindex`
et ne doivent jamais recevoir les variables serveur d'e-mails.

## Vérifier que tout est en ordre avant de déployer

```sh
npm run validate
```

Cette commande enchaîne la vérification de configuration, les contrôles de
types, les tests, le lint et le build — la même suite que celle exécutée par
le contrôle automatique du dépôt.
