> **Mise à jour :** le formulaire public enregistre désormais les demandes dans la boîte privée de l’administrateur, sans Resend ni Upstash. La documentation active et les nouvelles variables serveur sont dans [boite-demandes-admin.md](boite-demandes-admin.md). Les sections ci-dessous décrivent l’ancienne API e-mail, conservée séparément.

# Demandes d’aide et d’accompagnement — ASM

## Ce qui change

La première carte de la section « Passons à l’action », auparavant consacrée au bénévolat, devient :

> **Besoin d’aide ou d’accompagnement ?**
>
> Rejoignez notre communauté et exposez votre demande de façon concrète afin de bénéficier d’un accompagnement structurel.
>
> **Déposer une demande**

Les autres cartes et les autres accès au bénévolat ne sont pas remplacés. Les textes de cette carte et de la nouvelle fenêtre sont disponibles dans les quatre langues existantes.

Le bouton ouvre une fenêtre accessible, sans connexion ni création de compte, avec :

- nom et prénoms obligatoires ;
- e-mail obligatoire ;
- numéro de téléphone obligatoire ;
- texte de la demande obligatoire ;
- une pièce jointe facultative ;
- bouton « Envoyer », état d’attente, résultat et fermeture.

Le destinataire est **fixe côté serveur : `contact@as-mondial.com`**, l’adresse d’administration confirmée. L’e-mail du demandeur devient le `Reply-To`, pour pouvoir lui répondre directement. Il ne devient jamais l’expéditeur technique.

## État réel de l’envoi

**Le formulaire et l’API d’envoi sont implémentés, mais le service distant n’a pas été activé ni testé avec un véritable message.** Aucun compte fournisseur, domaine, DNS, achat ou secret d’environnement hébergé n’a été créé/modifié par cette livraison.

L’API utilise l’API e-mail **Resend**, appelée exclusivement depuis le serveur. La limitation anti-abus utilise **Upstash Redis REST**, avec compteurs distribués et expirants. Ces deux services doivent être configurés pour ouvrir l’envoi public. Ce choix évite d’exposer un SMTP ou une clé d’envoi dans le navigateur et de dépendre d’un compteur en mémoire qui disparaîtrait entre deux instances serverless.

Sans configuration complète, le serveur renvoie **503 `unavailable`**, le formulaire explique que l’envoi direct est indisponible et propose l’adresse e-mail ASM. **Pas de succès simulé, pas d’enregistrement dans une boîte d’envoi locale, pas de `mailto:` présenté comme un véritable envoi avec pièce jointe.** Les anciens simulateurs de mails de création de compte ne sont pas utilisés par ce nouveau formulaire et ne sont pas remplacés par cette livraison.

## Fonctionnement

1. Validation des champs et du fichier dans le navigateur.
2. `POST /api/support-request` en JSON, avec le fichier encodé en base64 si présent. Le navigateur utilise une **URL relative**, jamais `localhost` pour joindre le serveur en production.
3. Vérification de la méthode, du type JSON, de la configuration, de l’origine exacte du site et de l’IP de confiance.
4. Contrôle des quotas distribués, puis de la taille réelle du corps, du contenu des champs et de la signature du fichier **à nouveau côté serveur**.
5. Envoi d’un e-mail texte à l’administration, avec le nom, l’e-mail, le téléphone, la demande, une référence et l’éventuelle pièce jointe. Ni destinataire, ni expéditeur, ni sujet ne sont pilotables par une adresse fournie dans le corps utilisateur.
6. Succès uniquement si le service e-mail renvoie un résultat positif avec un identifiant d’envoi. Cela atteste de **l’acceptation par le service**, pas de l’arrivée en boîte de réception ni du traitement par ASM.

Le bouton est verrouillé pendant l’envoi. La fermeture/Escape est également suspendue pour ne pas interrompre volontairement l’envoi. Après une erreur, les champs et le fichier restent dans la fenêtre. Une fermeture avec saisie demande confirmation. Après succès ou fermeture confirmée, les données de cette fenêtre sont effacées ; elles ne sont pas conservées dans localStorage/IndexedDB.

Le formulaire ne crée pas d’entrée dans Supabase et ne constitue pas un historique de demandes dans le tableau de bord. Le canal demandé est l’e-mail direct à l’administration.

## Configuration serveur pour activer les vrais e-mails

Consulter `.env.server.example`. **Aucune variable ci-dessous ne doit être préfixée par `VITE_`, copiée dans `src/` ou `public/`, ou envoyée dans le chat.** Le contrôle de configuration refuse aussi les noms publics connus pour la clé Resend, le jeton Redis et le sel de pseudonymisation.

| Variable serveur | Valeur à fournir |
| --- | --- |
| `RESEND_API_KEY` | Clé d’envoi Resend du compte contrôlé par ASM ; utiliser les droits minimaux pertinents |
| `CONTACT_MAIL_FROM` | Une seule adresse d’expéditeur technique vérifiée dans Resend, sans nom d’affichage ; elle peut être différente de l’adresse de réception ASM |
| `CONTACT_ALLOWED_ORIGINS` | Origines HTTPS exactes autorisées, séparées par des virgules, sans slash final ni wildcard ; inclure uniquement les vrais domaines utilisés |
| `UPSTASH_REDIS_REST_URL` | URL HTTPS REST de l’instance Upstash (`*.upstash.io`), sans chemin, paramètres ni identifiants intégrés |
| `UPSTASH_REDIS_REST_TOKEN` | Jeton serveur autorisant les commandes nécessaires aux compteurs, notamment `EVAL` |
| `CONTACT_RATE_LIMIT_SALT` | Secret aléatoire d’au moins 32 caractères, indépendant de la clé mail, utilisé uniquement côté serveur pour pseudonymiser les IP |

Le domaine officiel du site reste à choisir : **aucune origine de production n’est présumée**. Le domaine d’envoi des e-mails doit également être réellement détenu/vérifié. Mettre en place les enregistrements DNS demandés par le fournisseur et vérifier SPF/DKIM et une politique DMARC adaptée avant la mise en service.

L’envoi public échoue volontairement si une variable requise est absente ou invalide, si le quota ne peut pas être contrôlé, ou si le fournisseur ne confirme pas l’envoi. Ne pas remplacer ce comportement par un faux succès ou désactiver le quota pour contourner une erreur de configuration.

### Hébergement

Une fonction Node est ajoutée dans `api/support-request.mjs`, avec son implémentation dans `server/support-request.mjs`. `vercel.json` prépare sa durée maximale et des en-têtes sans cache / noindex. Déployer **le dépôt avec sa fonction serveur**, pas seulement le dossier statique `dist`. Sur un hébergement purement statique, aucun envoi direct n’est possible sans déployer séparément cette API et mettre en place une réécriture/proxy de même origine.

Sur Vercel, l’adresse IP doit provenir de `x-vercel-forwarded-for`, posé par la plateforme ; une valeur `X-Forwarded-For` arbitraire n’est pas utilisée. **Pour un autre proxy/hébergeur, adapter et tester cette frontière de confiance.** Le mode Node local utilise l’adresse de la socket, ce qui n’est pas une stratégie à reprendre telle quelle derrière un proxy de production.

Ne pas activer par défaut des origines de previews inconnues. Une preview de recette peut utiliser une origine explicitement autorisée et un expéditeur de test, sous contrôle d’ASM ; ne pas ouvrir un envoi public non supervisé. Aucun réglage hébergé n’a été effectué ici.

### Développement local

Le frontend Vite relaie seulement `/api/support-request` vers le serveur Node local sur le port 3001. Le frontend reste utilisable sans ce serveur, mais l’envoi ne fonctionnera pas.

```bash
# Terminal 1 : API, port 3001. Lit .env.server.local, ignoré par Git.
npm run dev:contact

# Terminal 2 : frontend, exposé sur le réseau de preview.
npm run dev -- --host 0.0.0.0
```

Sans `.env.server.local`, l’API démarre et répond 503 à l’envoi : c’est le comportement attendu de préparation. Aucun secret n’est imprimé dans ses logs. Pour un véritable test local, renseigner les variables serveur et l’origine exacte du frontend ; HTTP n’est accepté que pour `localhost`/`127.0.0.1` en exécution locale, jamais pour une origine HTTP publique. Les URLs de preview HTTPS nécessitent elles aussi une autorisation explicite.

## Protection et limites

- **Limites des champs :** nom 2–120 caractères, e-mail valide jusqu’à 254 caractères, téléphone 7–15 chiffres avec séparateurs/indicatif acceptés, message 10–5 000 caractères. Les contrôles dans les champs d’en-tête mail sont refusés.
- **Un fichier facultatif :** PDF, JPEG ou PNG uniquement ; fichier non vide, 2 Mio maximum, extension/MIME/signature cohérents. Corps JSON total borné à 2 850 000 octets, y compris en transfert sans `Content-Length`. Le nom du fichier joint est nettoyé avant transmission.
- **Ce contrôle de format n’est PAS un antivirus.** Un PDF ou une image conforme en signature peut rester malveillant. Le mail le rappelle à l’administration. Éviter les pièces sensibles/médicales ; configurer l’analyse des pièces jointes côté messagerie avant l’usage réel. Pour des documents sensibles ou une collecte plus large, prévoir un dépôt privé, une quarantaine et une analyse dédiée plutôt qu’élargir ce formulaire.
- **Anti-abus :** 4 tentatives par IP sur une fenêtre de 15 minutes et 40 tentatives globales sur une fenêtre d’une heure. Les incréments et TTL sont effectués atomiquement dans Redis. Une empreinte HMAC est utilisée à la place de l’IP brute ; expiration des clés après la fenêtre. Les deux clés utilisent le même hash-tag Redis. Une indisponibilité du quota bloque l’envoi.
- Les tentatives de POST autorisées en origine peuvent consommer du quota même si leur contenu est invalide ; cela protège les ressources, mais un utilisateur derrière un réseau partagé peut rencontrer une limite. Le plafond global protège contre les coûts/abus mais peut saturer sous attaque. Suivre les volumes et adapter après une mesure réelle.
- Un champ piège complète ces mesures. **Ni ce champ, ni l’origine, ni le rate limiting ne sont une protection absolue contre les bots.** L’origine peut être imitée par un client non navigateur. Ajouter/ajuster les règles WAF et, si nécessaire, une vérification anti-bot avant une forte exposition publique, sans retirer les contrôles serveur.
- Les délais réseau sont bornés. Une clé d’idempotence stable est calculée pour un contenu et une référence identiques, afin que le fournisseur puisse dédupliquer un réessai dans sa fenêtre de prise en charge. Un rechargement, une nouvelle ouverture ou un contenu modifié peut produire une nouvelle demande ; ne pas présenter cela comme une garantie « exactement une fois ».
- Si la confirmation est perdue, le message peut déjà avoir été accepté. L’interface signale l’incertitude et conseille de réessayer sans modifier la demande pour limiter les doublons.
- Aucun contenu utilisateur, clé, pièce ou IP brute n’est ajouté volontairement aux logs applicatifs. L’hébergeur et les fournisseurs ont néanmoins leurs propres journaux/règles de rétention : les vérifier.
- Les requêtes n’envoient pas d’e-mail de confirmation au demandeur. Les pièces ne sont pas publiées sur le site. L’API n’est pas indexable et ses réponses ne sont pas mises en cache.

## Données personnelles

La fenêtre informe du transfert à l’administration ASM et recommande de ne pas joindre de données sensibles. Le contenu et la pièce éventuelle transitent par le service e-mail ; les compteurs anti-abus sont gérés chez Upstash avec une empreinte pseudonymisée d’IP, qui ne doit pas être assimilée à une donnée anonyme.

Avant activation, ASM doit valider les prestataires et leurs conditions de traitement, la base légale et l’information de confidentialité, les éventuels transferts, la durée de conservation et les accès à la boîte d’administration. Ajouter les modalités d’exercice des droits aux pages légales réellement publiées. Définir une procédure de suppression des demandes/pièces dans la messagerie et dans les journaux du prestataire. Aucun texte juridique ou délai de conservation fictif n’est imposé par cette implémentation.

## Recette avant ouverture réelle

1. Contrôler les variables serveur et l’origine finale, la boîte de réception, les droits du fournisseur et l’expéditeur vérifié.
2. Envoyer une demande de test **sans pièce**, puis avec un petit fichier de test non sensible. Vérifier la réception à `contact@as-mondial.com`, l’intégralité du texte/téléphone, le `Reply-To` et la pièce effectivement jointe.
3. Répondre depuis la boîte d’administration vers le compte de test, vérifier les indésirables et les événements de livraison du fournisseur. L’acceptation API seule ne suffit pas à affirmer la réception.
4. Tester quotas Redis, expirations, panne de Redis et refus du fournisseur dans un environnement de recette distinct, sans épuiser le quota public ni toucher à de vraies demandes.
5. Vérifier la limite de taille, l’origine refusée, les doubles clics, le réessai après perte réseau, le clavier, le mobile, la lecture des erreurs et la conservation de la saisie après échec.
6. Contrôler que le déploiement résout `/api/support-request` vers la fonction et non vers une page HTML de la SPA ; aucun secret serveur dans le bundle public.
7. Valider la supervision, les conditions de confidentialité, la procédure de traitement et l’analyse des pièces côté messagerie avant une promotion publique.

## Validation locale de cette livraison

Suite complète : **60 tests réussis** (dont 11 tests dédiés ajoutés), TypeScript et build réussis, ESLint sans erreur avec les quatre avertissements Fast Refresh préexistants. Le bundle principal conserve son avertissement de taille (> 500 ko) ; aucun audit de performance externe n’est revendiqué.

`tests/supportRequest.test.mjs` couvre notamment : validation partagée, pièces facultatives et signatures, configuration fail-closed, méthode/origine/type, IP de confiance, quotas, limites de corps y compris sans taille annoncée, absence de destinataire contrôlable par le client, envoi avec/sans fichier, clé de réessai stable, pannes du service et absence de faux succès. Les transports mail et Redis y sont **mockés**, sans réseau ni e-mail réel.

Contrôles Chromium : ouverture de la carte ciblée sans compte, parcours clavier et focus dans la fenêtre, validation, réponse réelle 503 du serveur local non configuré, absence de faux succès, conservation des champs/fichier sur erreur, contrôles de signature, transport base64 du fichier avec un serveur simulé, double-clic empêché, réessai identique, fermeture contrôlée et effacement après succès simulé. Carte et fenêtre vérifiées dans **4 langues × 5 largeurs (320, 375, 768, 1024, 1440 px)**. Un débordement général préexistant de l’accueil allemand à 320 px est hors périmètre ; la carte et la fenêtre ciblées restent contrôlées séparément à cette largeur.

Ces tests ne prouvent ni une livraison distante, ni l’exécution des règles Lua sur l’instance Redis de production, ni le bon routage d’un hébergement non déployé. La recette distante ci-dessus reste indispensable.

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
