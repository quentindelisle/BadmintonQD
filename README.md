# Badminton · N'EPS

Appli EPS hors ligne (PWA) pour le cycle de badminton CA4 · by Quentin Delisle.
Un seul site qui regroupe les 3 modules et le **carnet de progrès** de l'élève :

| Dossier | Module | Dépôt d'origine |
|---|---|---|
| `nuage/` | Nuage de points (diagnostic de l'espace de jeu) | quentindelisle/Badminton |
| `badsitu/` | BadSitu (écrire une situation de travail) | quentindelisle/badsitu |
| `elobad/` | Elobad (tournoi Elo du cycle) | quentindelisle/elobad |

Une seule appli : les onglets en haut (📒 Carnet · 🔍 Nuage de points · ✏️ BadSitu · 🏆 Elobad, ce dernier en mode prof) affichent les modules dans l'appli, sans en sortir, et chacun garde son état quand on passe de l'un à l'autre. Mêmes données partout : le carnet lit directement les observations du nuage, la situation de BadSitu et le classement Elobad.

**Groupes** (prof → 👥), **seul endroit où l'on importe une liste** (les imports de liste du nuage et d'Elobad sont retirés) : un fichier importé (export Pronote, Excel ou CSV) = un groupe que l'enseignant nomme (ex. « Vendredi »), même si les élèves viennent de plusieurs classes. Il sert au carnet, au nuage de points et à Elobad (élèves à 100 ELO, ceux déjà présents gardent leur ELO). Renommer un groupe avec le nom d'un autre les réunit. Le **groupe actif** (pastille 👥 dans la barre d'onglets, touchée pour changer) est utilisé partout : carnet, séance du nuage de points, noms proposés dans BadSitu (« Nom et prénom »), classe affichée dans Elobad.

**Résultats Elobad d'un autre appareil** (👥 Groupes → 🏆) : la sauvegarde JSON d'Elobad (ancien ou nouveau format) est **ajoutée** au groupe, sans rien effacer. Élèves retrouvés par leur nom, matchs et maîtrises ajoutés, points ELO additionnés ; un fichier importé deux fois n'est compté qu'une fois.

## Le parcours de l'élève (carnet en 6 étapes)

1. **Observer** : le nuage de points repère un manque (repères AFL1, besoins suggérés).
2. **Mes besoins** : un ou plusieurs dans le panel (rangé par familles BadSitu) + « Autre », dont un **prioritaire** ★.
3. **Ma situation** : écrite dans BadSitu (nom et besoin déjà remplis), jointe au carnet, puis **rendue sur Pronote en PDF** (ou par QR en classe). Le PDF montre le terrain vu de dessus (dessiné par BadSitu) et contient toute la situation : « 📂 Ouvrir mon PDF » la fait revivre dans BadSitu, sur n'importe quelle tablette.
4. **Retour du prof** : corrections (et version corrigée de la situation). La **note de pertinence** (5 niveaux, de très pertinent à peu pertinent) reste chez l'enseignant : jamais affichée ni envoyée à l'élève.
5. **Je m'entraîne** : l'élève ouvre sa situation (corrigée) et coche chaque séance réalisée.
6. **Mes progrès** : matchs Elobad + nouvelles observations ; tableau avant / après le choix du besoin (indicateur du besoin prioritaire en tête).

## Une interface qui guide

- En haut du carnet, un bandeau **👉 À faire maintenant** donne la prochaine étape et son bouton.
- **🏠 À la maison** (accueil élève) : l'élève tape son nom, écrit sa situation dans BadSitu puis touche **✅ J'ai fini : retour à mon carnet**. La situation entre toute seule dans le carnet, il la rend en PDF sur Pronote. « 📂 Continuer avec mon PDF » reprend un travail déjà rendu.
- **✅ Noter une séance** : réussite (4 niveaux), résultat (ex. 7 / 10), ce que l'élève a appris ; visible par l'enseignant dans la fiche et inclus dans le PDF.

## Où vivent les données (sans connexion, plusieurs tablettes)

- **Matchs Elobad** : tablette de l'enseignant (mode prof).
- **Observations du nuage** : tablettes élèves, envoyées au prof par QR (dans le nuage, comme avant).
- **Situations faites à la maison** : l'élève touche « 📄 Rendre sur Pronote (PDF) » et dépose le PDF dans Pronote (Travail à faire). Le PDF est lisible et contient aussi le carnet de l'élève. L'enseignant télécharge les rendus et touche **📂 Importer les travaux Pronote** (plusieurs PDF d'un coup) : chaque situation retombe dans la fiche de l'élève, retrouvé par son nom (accents, majuscules et ordre nom / prénom ignorés). Un nom inconnu (faute de frappe…) donne un **travail à ranger** : l'enseignant choisit l'élève (le plus proche est proposé). Dans chaque fiche, **🔀 rattacher à un autre élève** corrige un mauvais rangement ; le choix est retenu pour les prochains imports.
- **Retours** : 📲 Envoyer les retours (QR) : chaque tablette de la classe reçoit les carnets avec les corrections et le résumé des progrès, sans la note de pertinence.
- 📄 Export tableur (besoins, situations, corrections, pertinence) et 💾 sauvegarde dans ⚙️ Réglages.

Réglages (panel des besoins, niveaux de pertinence, couleurs) : `activite.js`. **Un seul code enseignant** (par défaut 0000, à changer dans ⚙️) : il remplace ceux du nuage de points et d'Elobad, qui s'ouvrent directement en mode prof quand l'appli est déverrouillée (`pont.js`).

## Mettre à jour les modules

Les modules restent développés dans leurs propres dépôts. Pour récupérer leur dernière version :
GitHub → Actions → **Mettre à jour les modules** → Run workflow (et automatiquement chaque lundi).
À la main : `node outils/synchro-modules.js`. Le script ajoute le bouton ⌂ et branche chaque module sur le service worker commun (`sw-commun.js`, généré) : une seule visite en ligne suffit pour que tout marche hors connexion.

## Mise en ligne : GitHub → La Forge (groupe N'EPS)

Comme le dépôt Badminton : double-clic sur `publier.cmd` (recopie `deploiement/*.yml` dans `.github/workflows/`, enregistre et envoie).
Réglages une seule fois : Settings → Pages → Source **GitHub Actions** ; secret `FORGE_TOKEN` ; variable `FORGE_PROJET` (ex. `n-eps/badminton`) ; projet vide créé sur La Forge.
