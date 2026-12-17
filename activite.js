/* =====================================================================
   Badminton · réglages de l'appli (identité, besoins, pertinence)
   Un seul site qui regroupe les 3 modules du cycle CA4 :
     nuage/   Nuage de points (copie du dépôt quentindelisle/Badminton)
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
  sub: 'Observer · choisir un besoin · s\'entraîner · progresser',
  author: 'Quentin Delisle',
  color: '#000091',                  // bleu France (académie de Nantes)
  accent: '#1F8D6B',                 // vert d'eau foncé
  version: '1.8.0',                  // à augmenter à chaque mise en ligne (affichée en bas à gauche et dans ⚙️ Réglages)

  /* Modules : dossiers servis à la même adresse (copiés depuis leurs dépôts avec outils/synchro-modules.cmd) */
  modules: {
    nuage:   { nom:'Nuage de points', ico:'🔍', url:'nuage/',   cle:'neps_app_badminton-ndp-q7k2' },
    badsitu: { nom:'BadSitu',         ico:'✏️', url:'badsitu/', cle:'eps-badminton-situations-v17', banque:'badsitu-banque-v1' },
    elobad:  { nom:'Elobad',          ico:'🏆', url:'elobad/',  cle:'elobad_db_v1' },
  },

  /* Familles de situations (les mêmes que la banque BadSitu) */
  familles: {
    service:   { nom:'Servir et retourner',              ico:'🏸' },
    espace:    { nom:'Rompre l\'échange par l\'espace',  ico:'↔️' },
    vitesse:   { nom:'Rompre l\'échange par la vitesse', ico:'⚡' },
    defense:   { nom:'Défendre et se replacer',          ico:'🛡' },
    favorable: { nom:'Exploiter la situation favorable', ico:'🎯' },
  },

  /* Panel des besoins proposés à l'élève (étape 2). ind = indicateur du nuage de points qui montre le progrès.
     L'élève peut aussi écrire un besoin « Autre ». */
  besoins: [
    { id:'svc1', fam:'service',   txt:'Réussir mon service sans faute (court ou long)' },
    { id:'svc2', fam:'service',   txt:'Passer le filet : sécuriser les volants joués au filet', ind:'filet' },
    { id:'svc3', fam:'service',   txt:'Prendre l\'avantage dès le retour de service' },
    { id:'esp1', fam:'espace',    txt:'Jouer long : envoyer le volant au fond (dégagés)', ind:'fond' },
    { id:'esp2', fam:'espace',    txt:'Jouer court : amortis et contre-amortis près du filet', ind:'avant' },
    { id:'esp3', fam:'espace',    txt:'Utiliser la largeur : jouer à gauche et à droite', ind:'cotes' },
    { id:'esp4', fam:'espace',    txt:'Sortir le volant du centre pour faire déplacer l\'adversaire', ind:'espace' },
    { id:'vit1', fam:'vitesse',   txt:'Varier la hauteur : haut pour me replacer, descendant pour attaquer', ind:'neutre' },
    { id:'vit2', fam:'vitesse',   txt:'Accélérer le jeu : prendre le volant tôt, drive', ind:'offensif' },
    { id:'def1', fam:'defense',   txt:'Sortir de la défense : prendre le volant plus tôt et plus haut', ind:'defensif' },
    { id:'def2', fam:'defense',   txt:'Me replacer au centre après chaque frappe' },
    { id:'def3', fam:'defense',   txt:'Garder le volant dans les limites du simple', ind:'dehors' },
    { id:'fav1', fam:'favorable', txt:'Oser attaquer (smash, amorti) quand le volant arrive haut', ind:'offensif' },
    { id:'fav2', fam:'favorable', txt:'Reconnaître le volant favorable et choisir le bon coup', ind:'points' },
  ],

  /* Note de pertinence de la situation (étape 4) : vue par l'enseignant seulement, jamais par l'élève */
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
};
