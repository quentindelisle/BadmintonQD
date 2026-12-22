# Badminton NDP · N'EPS

Appli EPS hors ligne pour tablettes (PWA) · éléments du kit N'EPS 1.7 · by Quentin Delisle

Nuage de points : diagnostic de l'espace de jeu réellement utilisé par l'élève contre un adversaire de niveau proche (CA4).

- Paysage en priorité. **1 ou 2 observateurs** au choix (bouton 👤 / 👥) : 2 sur tablette (un demi-écran chacun), 1 sur téléphone (terrain en plein écran). ⇄ met le joueur à gauche ou à droite.
- **Liste de la classe importée depuis Excel** (export Pronote « Élève », ou colonnes Nom, Prénom, Sexe, Classe) : joueur et observateur se choisissent dans une fenêtre de boutons élèves. Liste modifiable (✎) : fille / garçon quand le fichier ne le dit pas, retirer ou ajouter un élève. L'enseignant peut l'envoyer aux tablettes avec le QR de la séance.
- Chaque observation faite compte dans le travail de **partenaire d'entraînement** de l'observateur (fiches et frappes saisies).
- Chaque observateur saisit le prénom du joueur observé (et le sien), puis pour chaque frappe **touche le terrain là où le volant arrive** :
  - **appui bref** = trajectoire **Défensive** (qui monte) · **appui moyen** = **Neutre** (à plat) · **appui long** = **Offensive** (qui descend) ;
  - pendant l'appui, une **barre de hauteur** horizontale au-dessus du terrain avance avec le mot (Défensif, Neutre, Offensif) et le terrain prend la couleur de la trajectoire en fondu (bleu, blanc, rouge) ;
  - **2 doigts** (même durée) = la frappe **donne le point** ⭐ ; les seuils de durée se règlent avec ⏱ ;
  - hors des lignes de simple = faute dehors ; dans la bande de son propre camp = faute filet ; glisser le doigt annule le geste.
- Fiche d'observation : ✎ (ou toucher les noms) pour **changer les noms** du joueur et de l'observateur, ⟲ **remise à zéro** des frappes, **🏁 Fin de l'observation** (en bas de la colonne de gauche avec 1 observateur) : score (et adversaire), la fiche est close, puis envoi au prof par QR (📤 Envoyer, mêmes QR qu'avant). **✖ Annuler l'observation** à tout moment (rien n'est enregistré). Onglets de navigation dans le bandeau sur tous les écrans ; le bouton retour du téléphone revient à l'écran précédent (ou ferme la fenêtre ouverte). Une observation encore en cours n'est pas envoyée.
- Élève : 📊 statistiques des observations de la tablette, avec **chaque fiche d'observation conservée** et consultable seule, 📤 envoi par QR (ou fichier) à l'enseignant, 📷 réception de la séance.
- Enseignant : 📲 envoi de la séance (classe, liste, code, adresse de l'appli), 📥 récupération des QR (chaque fiche arrive avec sa date), 📊 fiche de chaque élève de la liste (toutes les observations de son jeu + travail de partenaire), 📊 résultats par joueur
  (nuage de points, zones avant / milieu / fond × gauche / centre / droite, espace valorisé calculé match par match avec son polygone et la moyenne des matchs (une zone compte quand 2 volants tombent proches, à moins de 1 m, un point gagnant comptant pour 2, volants dehors exclus ; les zones comptées se relient en triangle puis en polygone ; réglable par `zone` dans activite.js), trajectoires, points, fautes directes) et par classe, export Excel, sauvegarde.
- Bilan : **repères AFL1** du référentiel CA4 (espace de jeu exploité, trajectoires, efficacité, en degrés 1 à 4) et **pistes de travail** rangées par familles de situations BadSitu.

Couleurs, durées d'appui par défaut et seuils des repères AFL1 : `activite.js`. Code enseignant par défaut : 0000.

## Mise en ligne : GitHub → La Forge (groupe N'EPS)

1. Augmenter `version` dans `activite.js` et `CACHE` dans `sw.js`.
2. Double-cliquer sur `publier.cmd` : il recopie `deploiement/*.yml` dans `.github/workflows/`, puis enregistre et envoie sur GitHub.
3. GitHub publie la version de test (`.github/workflows/pages.yml`) puis copie le dépôt sur La Forge (`.github/workflows/forge.yml`), qui met l'appli en ligne (`.gitlab-ci.yml`) : `https://n-eps.forge.apps.education.fr/badminton-ndp/`.

Réglages à faire une seule fois :

| Où | Quoi |
|---|---|
| GitHub → Settings → Pages | Source : **GitHub Actions** |
| GitHub → Settings → Secrets and variables → Actions → Secrets | `FORGE_TOKEN` : jeton La Forge (rôle Maintainer, droit `write_repository`) |
| GitHub → Settings → Secrets and variables → Actions → Variables | `FORGE_PROJET` : `n-eps/badminton-ndp` |
| La Forge | projet vide `badminton-ndp` créé dans le groupe N'EPS |
