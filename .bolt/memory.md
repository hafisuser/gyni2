# Project memory

## Product intent & audience

- Projet démarreur Node.js avec framework **Vite + React** ; aucune fonctionnalité produit définie pour l'instant — l'utilisateur n'a demandé qu'à afficher le site (page de démarrage par défaut).
- Audience et objectif métier encore inconnus ; l'assistant a proposé des exemples (boutique en ligne, blog, page vitrine, app de gestion) sans que l'utilisateur ne choisisse.
- L'utilisateur communique en français ; prévoir de poursuivre en français.

## Brand personality & voice

- Rien d'inféré : aucune préférence de ton ou de marque exprimée à ce stade.

## Visual design & UX direction

- Aucune direction visuelle définie par l'utilisateur. Le template de base est une page d'accueil minimale (« Start prompting to see magic happen »).
- Contraintes techniques implicites du template (contexte projet, non duplicées de `.bolt/prompt`) : stack Vite/React avec Tailwind, hooks React, icônes via lucide-react, alias de chemin `@/` → `src/`.

## Decisions, constraints & rationale

- Rester sur la stack du template (Vite + React + Tailwind + lucide-react) ; éviter d'installer des paquets UI/icônes supplémentaires sauf demande explicite.
- Utiliser l'alias `@/` plutôt que les chemins relatifs profonds pour les imports de modules.
- Le `.bolt/prompt` contient les instructions globales de l'utilisateur (designs soignés, prêts pour la production) — s'y référer, ne pas les recopier ici.
- Aucune donnée d'authentification ni secret en jeu actuellement ; ne jamais stocker de mots de passe, tokens ou codes de récupération dans ce fichier si cela apparaît plus tard.

## Open questions & assumptions

- Quel type de site/application l'utilisateur veut-il construire ? (question posée, sans réponse pour l'instant)
- Hypothèse : le projet est à son état initial vierge ; toute première demande de contenu définira le périmètre produit.
- Hypothèse : une seule page/aperçu existe ; pas encore de routage, d'état global ni de backend.