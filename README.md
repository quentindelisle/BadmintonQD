# Badminton · N'EPS

Appli EPS hors ligne (PWA) pour le cycle de badminton CA4 · by Quentin Delisle.
Un seul site qui regroupe les 3 modules et la **fiche** de chaque élève :

| Dossier | Module | Dépôt d'origine |
|---|---|---|
| `nuage/` | Nuage de points (diagnostic de l'espace de jeu) | **ici même** (l'ancien dépôt quentindelisle/Badminton est arrêté ; sa notice : `docs/nuage-de-points.md`) |
| `badsitu/` | BadSitu (écrire une situation de travail) | quentindelisle/badsitu |
| `elobad/` | Elobad (tournoi Elo du cycle) | quentindelisle/elobad |

Une seule appli : les onglets en haut (🏠 Accueil · 🔍 Nuage de points · ✏️ BadSitu · 🏆 Elobad, ce dernier en mode prof) affichent les modules dans l'appli, sans en sortir, et chacun garde son état quand on passe de l'un à l'autre. Mêmes données partout : la fiche lit directement les observations du nuage, la situation de BadSitu et le classement Elobad.

**Groupes** (prof → 👥), **seul endroit où l'on importe une liste** (les imports de liste du nuage et d'Elobad sont retirés) : un fichier importé (export Pronote, Excel ou CSV) = un groupe que l'enseignant nomme (ex. « Vendredi »), même si les élèves viennent de plusieurs classes. Il sert au carnet, au nuage de points et à Elobad (élèves à 100 ELO, ceux déjà présents gardent leur ELO). Renommer un groupe avec le nom d'un autre les réunit. Le **groupe actif** (pastille 👥 dans la barre d'onglets, touchée pour changer) est utilisé partout : carnet, séance du nuage de points, noms proposés dans BadSitu (« Nom et prénom »), classe affichée dans Elobad.

**Résultats Elobad d'un autre appareil** (👥 Groupes → 🏆) : la sauvegarde JSON d'Elobad (ancien ou nouveau format) est **ajoutée** au groupe, sans rien effacer. Élèves retrouvés par leur nom, matchs et maîtrises ajoutés, points ELO additionnés ; un fichier importé deux fois n'est compté qu'une fois.

## Mode élève (en classe)

L'élève touche son prénom (« Prénom I. ») dans la liste du groupe et ouvre **sa fiche**, qui occupe tout l'écran :
- **🔍 Mes observations** : le dessin de chaque observation où il jouait (camp adverse vu de dessus : trajectoires, points gagnants, fautes), avec la date, le score et l'observateur ; repères chiffrés et progrès depuis le choix du besoin.
- **🧭 Mes besoins** : un ou deux dans le panel (techniques simples, techniques évolués, tactiques simples) ou « Autre », ★ = prioritaire. Le nuage de points en suggère.
- **🧭 Mes besoins** (depuis 2.16) : un seul besoin à la fois.
- **✏️ Mes situations** (étape 3, ouverte quand un besoin est choisi) : en tête « ✏️ Utiliser BadSitu pour créer une situation » et « 💾 Enregistrer ma fiche » (range tout ce qui a été écrit dans BadSitu et fait le PDF de toute la fiche pour Pronote, une page par situation). Dans BadSitu : besoin déjà écrit, « Pourquoi ce choix ? », étape 1 la forme, étape 2 la situation ; un petit cadre « Détails (facultatif) » sous le terrain (but, consignes, critères) ; « ➕ Ajouter une nouvelle situation » (3 au plus) repart de l'étape 1, et toutes entrent dans la fiche à l'enregistrement. Chaque situation garde son retour du prof, ▶ ouvrir, 📄 PDF, 📤 par QR, ✅ noter une séance.
- Accès directs : **Me faire observer** (le nuage s'ouvre avec son nom déjà rempli ; l'observateur choisit le sien), **Nouvelle situation dans BadSitu** (« ✅ J'ai fini : retour à ma fiche » la range toute seule), **Ma fiche Elobad** (tous ses matchs : adversaire, score, ELO gagné ou perdu).
- **🏠 À la maison** : l'élève tape son nom, écrit sa situation et la rend en PDF sur Pronote ; « 📂 Continuer avec mon PDF » reprend sa fiche.

## Mode prof

- **🏆 Elobad** (lancer le tournoi), **✏️ BadSitu** (voir une situation d'élève, en projeter une au tableau), **🔍 Nuage de points**.
- **📋 Fiches des élèves** du groupe actif : besoin prioritaire, observations, situations à corriger, ELO. Dans la fiche : corrections, version corrigée, **note de pertinence** (5 niveaux, jamais affichée ni envoyée à l'élève) pour chaque situation.
- **Observations du nuage** : en touchant un dessin, l'enseignant peut **👤 changer l'élève** (observation mal attribuée) et **👀 changer l'observateur**. Dans le nuage, « 📥 Recevoir les QR Nuages » récupère les observations des tablettes (la séance vient de l'appli : pas de « Envoyer la séance »).
- **Maîtrise Observateur** (Elobad, +2 ELO comme l'arbitrage) : donnée automatiquement à l'observateur pour chaque observation terminée (🏁). Si l'observation est supprimée ou l'observateur changé, la maîtrise suit.
- Les modules s'ouvrent depuis les tuiles de l'accueil (le bandeau bleu ne garde que 🏠 Accueil et le groupe actif).
- **📄 Fichier pour la maison** (en-tête des fiches) : un seul PDF pour la classe, à déposer sur Pronote. À la maison, l'élève touche « 📥 Charger le PDF de la classe », choisit ce fichier puis touche sa tuile : seule sa fiche entre dans l'appli (besoins, observations, situations et corrections, matchs Elobad ; jamais la note de pertinence).
- **📅 Cycle** : le prof choisit le nombre de leçons (− / +) ; chaque leçon a sa date, ses infos, son appel (touche un élève : absent, en retard, dispensé), le temps passé sur Elobad (compté tout seul quand l'onglet Elobad est ouvert, modifiable), la case « BadSitu demandé » avec la consigne et des notes. « Leçon du jour » prend la leçon datée d'aujourd'hui ou la prochaine à faire. Export tableur (absences par élève) ; les absences s'affichent sur les fiches.
- En-tête sur une seule ligne, teintée selon le mode (violet clair = prof, vert clair = élève, le mode est écrit sous le titre) : 🏠 Accueil, groupe actif, changement de mode. Il reste affiché dans les modules pour revenir.
- **📲 État du cycle** (QR qui défilent) : le groupe, les observations, la classe Elobad et ses matchs, les fiches avec les retours du prof (sans la note). Sur chaque tablette élève : « 📷 Recevoir l'état du cycle ».

## Où vivent les données (sans connexion, plusieurs tablettes)

- **Matchs Elobad** : tablette de l'enseignant (mode prof).
- **Observations du nuage** : tablettes élèves, envoyées au prof par QR (dans le nuage, comme avant).
- **Situations faites à la maison** : l'élève touche « 📄 Rendre sur Pronote (PDF) » et dépose le PDF dans Pronote (Travail à faire). Le PDF est lisible et contient aussi la fiche de l'élève. L'enseignant télécharge les rendus et touche **📂 Importer les travaux Pronote** (plusieurs PDF d'un coup) : chaque situation retombe dans la fiche de l'élève, retrouvé par son nom (accents, majuscules et ordre nom / prénom ignorés). Un nom inconnu (faute de frappe…) donne un **travail à ranger** : l'enseignant choisit l'élève (le plus proche est proposé). Dans chaque fiche, **🔀 rattacher à un autre élève** corrige un mauvais rangement ; le choix est retenu pour les prochains imports.
- **Retours** : 📲 État du cycle (QR) : chaque tablette de la classe reçoit le groupe, les observations, les matchs et les fiches avec les corrections, sans la note de pertinence.
- 📄 Export tableur (besoins, situations, corrections, pertinence) et 💾 sauvegarde dans ⚙️ Réglages.

Réglages (panel des besoins, niveaux de pertinence, couleurs) : `activite.js`. **Un seul code enseignant** (par défaut 0000, à changer dans ⚙️) : il remplace ceux du nuage de points et d'Elobad, qui s'ouvrent directement en mode prof quand l'appli est déverrouillée (`pont.js`).

## Mettre à jour les modules

Les modules restent développés dans leurs propres dépôts. Pour récupérer leur dernière version :
GitHub → Actions → **Mettre à jour les modules** → Run workflow (et automatiquement chaque lundi).
Cela concerne BadSitu et Elobad. Le **nuage de points** n'a plus de dépôt à lui : on modifie directement `nuage/` ici (augmenter `version` dans `nuage/activite.js`), puis on lance `node outils/synchro-modules.js --sans-telechargement` pour régénérer le service worker commun.
À la main : `node outils/synchro-modules.js`. Le script ajoute le bouton ⌂ et branche chaque module sur le service worker commun (`sw-commun.js`, généré) : une seule visite en ligne suffit pour que tout marche hors connexion.

## Mise en ligne : GitHub → La Forge (groupe N'EPS)

Comme le dépôt Badminton : double-clic sur `publier.cmd` (recopie `deploiement/*.yml` dans `.github/workflows/`, enregistre et envoie).
Réglages une seule fois : Settings → Pages → Source **GitHub Actions** ; secret `FORGE_TOKEN` ; variable `FORGE_PROJET` (ex. `n-eps/badminton`) ; projet vide créé sur La Forge.
