/* =====================================================================
   Badminton · réglages de l'appli (identité, besoins, pertinence)
   Un seul site qui regroupe les 3 modules du cycle CA4 :
     nuage/   Nuage de points (gardé et modifié ici même : l'ancien dépôt quentindelisle/Badminton est arrêté)
     badsitu/ BadSitu (copie du dépôt quentindelisle/badsitu)
     elobad/  Elobad (copie du dépôt quentindelisle/elobad)
   et le carnet de l'élève qui les relie (parcours en 6 étapes).
   Même adresse = mêmes données sur la tablette : le carnet lit directement
   les observations du nuage, la situation BadSitu et le classement Elobad.
   ===================================================================== */
window.APP_CONFIG = {
  id: 'badminton-cycle-r4m8',        // NE JAMAIS CHANGER après diffusion : sépare les données et filtre les QR
  name: 'Badminton',
  short: 'Badminton',
  sub: 'Observer · choisir ses besoins · s\'entraîner · progresser',
  author: 'Quentin Delisle',
  color: '#000091',                  // bleu France (académie de Nantes)
  accent: '#1F8D6B',                 // vert d'eau foncé
  version: '2.18.0',                  // à augmenter à chaque mise en ligne (affichée en bas à gauche et dans ⚙️ Réglages)

  /* Modules : dossiers servis à la même adresse (copiés depuis leurs dépôts avec outils/synchro-modules.cmd) */
  modules: {
    nuage:   { nom:'Nuage de points', ico:'🔍', url:'nuage/',   cle:'neps_app_badminton-ndp-q7k2' },
    badsitu: { nom:'BadSitu',         ico:'✏️', url:'badsitu/', cle:'eps-badminton-situations-v17', banque:'badsitu-banque-v1' },
    elobad:  { nom:'Elobad',          ico:'🏆', url:'elobad/',  cle:'elobad_db_v1' },
  },

  /* Catégories de besoins (choix de Quentin Delisle) */
  familles: {
    techS: { nom:'Besoins techniques simples',   ico:'🏸' },
    techE: { nom:'Besoins techniques évolués',   ico:'🚀' },
    tactS: { nom:'Besoins tactiques simples',    ico:'🧠' },
  },

  /* Panel des besoins : l'élève en choisit un ou deux (★ = prioritaire), ou écrit un besoin « Autre ».
     ind = indicateur du nuage de points qui montre le progrès (facultatif). */
  besoins: [
    { id:'ts1', fam:'techS', txt:'Se déplacer sur le terrain efficacement' },
    { id:'ts2', fam:'techS', txt:'Se replacer après la frappe' },
    { id:'ts3', fam:'techS', txt:'Smasher', ind:'offensif' },
    { id:'ts4', fam:'techS', txt:'Réaliser un amorti fond de court', ind:'avant' },
    { id:'ts5', fam:'techS', txt:'Améliorer le contre-amorti', ind:'avant' },
    { id:'ts6', fam:'techS', txt:'Renvoyer en revers' },
    { id:'ts7', fam:'techS', txt:'Atteindre le fond de court en dégagé', ind:'fond' },
    { id:'ts8', fam:'techS', txt:'Reconnaître le volant favorable', ind:'points' },
    { id:'ts9', fam:'techS', txt:'Réussir un service coup droit' },
    { id:'te1', fam:'techE', txt:'Enchaîner smash et rush', ind:'points' },
    { id:'te2', fam:'techE', txt:'Varier les attaques', ind:'offensif' },
    { id:'te3', fam:'techE', txt:'Défendre long', ind:'fond' },
    { id:'te4', fam:'techE', txt:'Exploiter la longueur du terrain', ind:'espace' },
    { id:'te5', fam:'techE', txt:'Exploiter la latéralité', ind:'cotes' },
    { id:'te6', fam:'techE', txt:'Réussir un service revers varié' },
    { id:'ta1', fam:'tactS', txt:'Atteindre rapidement le revers adverse', ind:'cotes' },
    { id:'ta2', fam:'tactS', txt:'Décaler l\'adversaire pour attaquer de l\'autre côté', ind:'cotes' },
    { id:'ta3', fam:'tactS', txt:'Fixer fond de court pour attaquer devant', ind:'avant' },
    { id:'ta4', fam:'tactS', txt:'Fixer devant pour pousser fond de court', ind:'fond' },
    { id:'ta5', fam:'tactS', txt:'Obtenir une opportunité de smash', ind:'offensif' },
  ],
  maxBesoins: 1,

  /* anciens besoins (avant la v2.0) : seulement pour relire les carnets déjà remplis */
  anciensBesoins: { svc1:'Réussir mon service sans faute', svc2:'Passer le filet', svc3:'Prendre l\'avantage dès le retour de service',
    esp1:'Jouer long (dégagés)', esp2:'Jouer court (amortis, contre-amortis)', esp3:'Utiliser la largeur', esp4:'Sortir le volant du centre',
    vit1:'Varier la hauteur', vit2:'Accélérer le jeu', def1:'Sortir de la défense', def2:'Me replacer au centre', def3:'Garder le volant dans les limites',
    fav1:'Oser attaquer', fav2:'Reconnaître le volant favorable' },

  /* Note de pertinence de la situation de l'élève : vue par l'enseignant seulement, jamais par l'élève */
  pertinence: [
    { v:5, nom:'Très pertinent',        c:'#18753C' },
    { v:4, nom:'Pertinent',             c:'#3FB65C' },
    { v:3, nom:'Assez pertinent',       c:'#E4A700' },
    { v:2, nom:'Moyennement pertinent', c:'#F07E26' },
    { v:1, nom:'Peu pertinent',         c:'#CE0500' },
  ],

  /* Seuils repris du nuage de points (mêmes valeurs que modules/nuage/activite.js) */
  eje: { centres: 75 },
  minFrappes: 15,
  zone: { volants: 2, rayon: 100 },  // espace valorisé (choix Quentin 2026-12-21, comme le nuage) : zone = 2 volants proches (point gagnant = 2), dans ce rayon en cm
};
