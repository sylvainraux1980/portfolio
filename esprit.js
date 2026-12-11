// L'orbe de lumière et la petite créature qui en sort.
// 1. L'orbe naît doucement (un point qui s'allume puis la lumière qui enfle en respirant) et se promène au hasard.
// 2. Au toucher, l'orbe se resserre, un éclat, et la créature apparaît en dépliant ses ailes, avec un murmure.
// 3. La créature accompagne la lecture : elle évite le texte, suit la souris de loin, part parfois se promener.
// 4. Arrivée à « Comment se termine cette histoire ? », elle se pose sur son perchoir et bat des ailes sur place.
// 5. À la fin, elle se pose sous « Et vous ? », bien vivante : la toucher fait descendre vers les contacts.
(function () {
  var toile = document.querySelector('.esprit');
  var label = document.querySelector('.start-orb');
  var start = document.getElementById('start');
  if (!toile || !toile.getContext || !label || !start) return;
  var c = toile.getContext('2d');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tactile = window.matchMedia('(hover: none)').matches;

  // Survol de l'orbe (au départ) ou de la créature posée (à la fin) : elle grossit et rapetisse pour inviter au toucher.
  // Sur téléphone (pas de survol), la créature posée pulse doucement d'elle-même.
  var survolOrbe = false, pulsation = 0;
  label.addEventListener('pointerenter', function () { survolOrbe = true; });
  label.addEventListener('pointerleave', function () { survolOrbe = false; });
  // Ses perchoirs : celui des tarifs, puis celui sous « Et vous ? » (vif : elle s'agite pour qu'on ait envie de la toucher)
  var perchoirs = [
    { pt: document.querySelector('.scan .perchoir'), zone: document.querySelector('.scan'), vif: false,
      fini: function () { var r = document.getElementById('reveal'); return r && r.checked; } },
    { pt: document.querySelector('.ev-perche .perchoir'), zone: document.querySelector('.ev-perche'), vif: true,
      fini: function () { return document.documentElement.classList.contains('contact-ouvert'); } }
  ];
  perchoirs = perchoirs.filter(function (p) { return p.pt; });
  var perchActuel = null, descenteY = 0, attendEnBas = false, docY = 0;
  var racine = document.documentElement;
  // Fin de la lecture d'une scène : la lumière file vers le bas et sort de l'écran, vers l'écran suivant.
  // « Suivez-la ↓ » flotte alors en bas : en défilant, on la retrouve plus bas dans la page.
  var guideTexte = document.querySelector('.guide-bas span');
  var docCible = null;
  function partir(cibleDoc, texte) {
    mode = 'descente';
    attendEnBas = false;
    descenteY = window.scrollY;
    docCible = cibleDoc == null ? null : cibleDoc;
    if (guideTexte) guideTexte.textContent = texte || 'Suivez-la';
  }
  // Un clic sur « Suivez-la ↓ » emmène là où elle attend
  var guideBas = document.querySelector('.guide-bas');
  if (guideBas) guideBas.addEventListener('click', function () {
    if (!racine.classList.contains('guide-actif')) return;
    var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var y = attendEnBas ? docY - H * 0.45 : window.scrollY + H * 0.9;
    window.scrollTo({ top: Math.max(0, y), behavior: calme ? 'auto' : 'smooth' });
  });

  // Un mot différent à chaque départ, dans l'ordre
  var murmures = [
    'Suivez-la',
    'Elle a encore quelque chose à vous dire',
    'L’histoire ne s’arrête pas là',
    'Suivez sa lumière',
    'Elle vous attend un peu plus bas',
    'Là où elle va, la suite commence',
    'Descendez avec elle'
  ], nMurmure = 0;
  function murmure() { return murmures[nMurmure++ % murmures.length]; }
  document.addEventListener('lecture:fin', function () {
    if (mode !== 'compagnon' && mode !== 'guide') return;
    partir(null, murmure());
  });

  // Après les offres : quand le visiteur se met à défiler, elle attend 2,5 s puis s'en va vers « Et vous ? ».
  // « Suivez-la… si vous voulez » : on peut aussi rester regarder les offres.
  var revele = document.getElementById('reveal'), reveleA = 0, departPrevu = null;
  if (revele) revele.addEventListener('change', function () { if (revele.checked) reveleA = performance.now(); });
  window.addEventListener('scroll', function () {
    if (!revele || !revele.checked || departPrevu || perchoirs[0].quitte) return;
    if (performance.now() - reveleA < 5500) return;               // on ignore la descente automatique vers les offres
    departPrevu = setTimeout(function () {
      if (racine.classList.contains('contact-ouvert') || (mode !== 'perche' && mode !== 'compagnon')) return;
      perchoirs[0].quitte = true;
      var ev = perchoirs[1].pt, cible = ev ? ev.getBoundingClientRect().top + window.scrollY : null;
      partir(cible, 'Suivez-la… si vous voulez');
    }, 2500);
  }, { passive: true });
  perchoirs.forEach(function (p) {
    if (!p.zone) return;
    p.zone.addEventListener('pointerenter', function () { p.survol = true; });
    p.zone.addEventListener('pointerleave', function () { p.survol = false; });
  });
  var R = Math.random;

  var W, H, dpr;
  function taille() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    toile.width = W * dpr; toile.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  taille();
  window.addEventListener('resize', taille);

  var pos = { x: W * 0.5, y: H * 0.4 }, vel = { x: 0, y: 0 }, cible = { x: pos.x, y: pos.y };
  var souris = null, derniereSouris = -1e9, attirance = null;
  var pret = 0, tailleOrbe = 1;
  var mode = 'attente', debut = performance.now(), avant = debut, clic = 0;
  // L'orbe attend la fin de l'ouverture pour naître
  document.addEventListener('intro:fin', function () {
    if (mode !== 'attente') return;
    mode = 'naissance';
    debut = performance.now();
  });
  var prochainChoix = 0, finBalade = 0, prochainMurmure = 0;
  var particules = [], anneaux = [];

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rebond(x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function douce(x) { return x * x * (3 - 2 * x); }

  // ---------- Entrées ----------
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    souris = { x: e.clientX, y: e.clientY };
    derniereSouris = performance.now();
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) {
    if (mode === 'compagnon') attirance = { x: e.clientX, y: e.clientY, fin: performance.now() + 3000 };
  }, { passive: true });
  var dernierScroll = window.scrollY;
  window.addEventListener('scroll', function () {
    var d = window.scrollY - dernierScroll;
    dernierScroll = window.scrollY;
    if (mode === 'compagnon') vel.y = borne(vel.y - d * 0.2, -400, 400);
  }, { passive: true });

  // ---------- Le texte à éviter ----------
  var SELECTEUR = 'h1, h2, p, .card, .compteur, .contact-liens, .cue-row, .header, .note, .footer, .scan-cap';
  var elements = [], obstacles = [], majObstacles = 0;
  function lireObstacles(now) {
    if (now - majObstacles < 80) return;
    majObstacles = now;
    if (!elements.length) elements = Array.prototype.slice.call(document.querySelectorAll(SELECTEUR));
    obstacles = [];
    for (var i = 0; i < elements.length; i++) {
      var r = elements[i].getBoundingClientRect();
      if (!r.width || r.bottom < -40 || r.top > H + 40) continue;
      obstacles.push({ l: r.left - 22, r: r.right + 22, t: r.top - 18, b: r.bottom + 18 });
    }
  }
  function dans(p, o) { return p.x > o.l && p.x < o.r && p.y > o.t && p.y < o.b; }
  // Ramène un point hors du texte, par le côté le plus proche (sinon par-dessus ou par-dessous)
  function horsTexte(p) {
    var q = { x: p.x, y: p.y };
    for (var essai = 0; essai < 4; essai++) {
      var touche = null;
      for (var i = 0; i < obstacles.length; i++) if (dans(q, obstacles[i])) { touche = obstacles[i]; break; }
      if (!touche) return q;
      var x = q.x - touche.l < touche.r - q.x ? touche.l - 18 : touche.r + 18;
      if (x < 24) x = touche.r + 18;
      if (x > W - 24) x = touche.l - 18;
      if (x >= 24 && x <= W - 24) q.x = x;
      else q.y = q.y - touche.t < touche.b - q.y ? touche.t - 18 : touche.b + 18;
    }
    return q;
  }

  // ---------- Destinations ----------
  // L'orbe flâne dans une petite zone : un tiers d'espace libre au-dessus, la phrase fixe en dessous
  function auHasard() { return { x: W * (0.3 + R() * 0.4), y: H * (0.36 + R() * 0.08) }; }
  // Un bord de l'écran, plutôt celui de son côté (pour ne pas traverser le texte)
  // Si la souris a bougé récemment, le bord de la souris ; sinon gauche ou droite à pile ou face
  function surLesBords() {
    var gauche = souris && performance.now() - derniereSouris < 8000 ? souris.x < W / 2 : R() < 0.5;
    return { x: W * (gauche ? 0.04 + R() * 0.1 : 0.86 + R() * 0.1), y: H * (0.15 + R() * 0.7) };
  }
  function pointPerchoir() {
    for (var i = 0; i < perchoirs.length; i++) {
      var p = perchoirs[i];
      if (!p.pt || !p.pt.offsetParent || p.quitte) continue;
      var r = p.pt.getBoundingClientRect();
      if (r.top < H * 0.12 || r.top > H * 0.88) continue;
      perchActuel = p;
      return { x: r.left, y: r.top };
    }
    perchActuel = null;
    return null;
  }

  // ---------- La phrase sous l'orbe ----------
  // « Touchez l'écran, nous allons vous raconter une histoire. » naît lettre par lettre, puis respire.
  var suivez = document.querySelector('#hero .sc-p');
  // Écran « Mardi, 19 h » : le temps de lire (même calcul que les scènes, + 2,6 s d'apparition du texte), puis elle s'en va
  var heroMots = (document.querySelector('#hero .wrap') || { textContent: '' }).textContent.trim().split(/\s+/).length;
  var heroDuree = 4500, guideDebut = 0;      // le texte est entièrement là 5 s après le toucher ; la lumière part 1 s plus tard
  var invite = document.querySelector('.start-invite');
  if (invite) {
    var texte = invite.textContent;
    invite.textContent = '';
    // Les lettres sont groupées par mot : la phrase ne passe à la ligne qu'entre deux mots
    var n = 0;
    texte.split(' ').forEach(function (mot, k) {
      if (k) { invite.appendChild(document.createTextNode(' ')); n++; }
      var m = document.createElement('span');
      m.className = 'm';
      for (var c = 0; c < mot.length; c++) {
        var l = document.createElement('span');
        l.textContent = mot[c];
        l.style.setProperty('--i', n++);
        m.appendChild(l);
      }
      invite.appendChild(m);
    });
  }
  function invitations() {
    document.documentElement.classList.add('attend-toucher');
    setTimeout(function () { if (mode === 'orbe' && invite) invite.classList.add('invite'); }, calme ? 0 : 900);
  }

  // ---------- Le toucher de l'écran ----------
  // Un toucher n'importe où lance tout : l'éclosion, la musique, les sons (le geste autorise le son).
  // Sur l'orbe lui-même, c'est le label qui coche la case ; ailleurs, on la coche ici.
  document.addEventListener('click', function (e) {
    if (mode !== 'orbe' || start.checked || label.contains(e.target)) return;
    start.checked = true;
    start.dispatchEvent(new Event('change'));
  });
  function declencher() {
    if (!start.checked || mode !== 'orbe') return;
    if (window.Sons) {
      Sons.deverrouiller();
      Sons.ambiance();                       // pas de bruitage à l'éclosion : la musique démarre directement
    }
    mode = 'eclosion';
    document.documentElement.classList.remove('attend-toucher');
    clic = performance.now();
    vel = { x: 0, y: 0 };
    prochainMurmure = clic + 20000 + R() * 20000;
  }
  start.addEventListener('change', declencher);

  // ---------- Déplacements ----------
  function deplacer(dt, now) {
    var vmax = 35, ici = pointPerchoir();
    if (mode === 'orbe') {
      var proche = souris && now - derniereSouris < 4000 ? Math.hypot(souris.x - pos.x, souris.y - pos.y) : 1e9;
      if (proche < 95) { cible = { x: pos.x, y: pos.y }; vel.x *= 0.9; vel.y *= 0.9; }   // on l'approche : elle s'immobilise
      else if (now > prochainChoix) {
        cible = R() < 0.2 ? { x: pos.x, y: pos.y } : auHasard();
        prochainChoix = now + 3500 + R() * 4500;
      }
      vmax = 28;
    } else if (mode === 'guide') {
      // Juste après l'éclosion : elle flotte sous le texte le temps qu'on le lise, puis plonge hors de l'écran (« Suivez-la »)
      if (!guideDebut) guideDebut = now;
      var r = suivez ? suivez.getBoundingClientRect() : null;
      cible = r ? { x: W * 0.5 + Math.sin(now / 1300) * 40, y: Math.min(r.bottom + 70, H - 60) + Math.sin(now / 700) * 6 } : { x: W * 0.5, y: H * 0.8 };
      vmax = 90;
      if (!r || r.bottom < 0) { mode = 'compagnon'; prochainChoix = now + 1500; }
      else if (window.scrollY > 80 || now - guideDebut > heroDuree) partir(null, murmure());   // le visiteur a déjà bougé : elle part tout de suite, elle ne reste jamais là à attendre
    } else if (mode === 'descente' && ici) {
      // un perchoir est déjà à l'écran (par exemple après « Je veux mon site ») : elle y va tout de suite
      attendEnBas = false;
      racine.classList.remove('guide-actif');
      if (pos.y > H + 60) pos.y = H + 60;            // si elle attendait loin dans la page, elle remonte depuis le bas de l'écran
      mode = 'perche'; cible = ici; vmax = 220;
    } else if (mode === 'descente') {
      if (!attendEnBas) {
        // elle plonge vers le bas et sort de l'écran
        var bx = pos.x + (W / 2 - pos.x) * 0.4, by = H + 160;
        var ddx = bx - pos.x, ddy = by - pos.y, dd = Math.hypot(ddx, ddy) || 1;
        vel.x += ((ddx / dd) * 420 - vel.x) * Math.min(1, dt * 2.2);
        vel.y += ((ddy / dd) * 420 - vel.y) * Math.min(1, dt * 2.2);
        pos.x = borne(pos.x + vel.x * dt, 16, W - 16);
        pos.y += vel.y * dt;
        if (pos.y > H + 70) {
          // elle attend sur l'écran suivant, fixée dans la page : défiler la fait remonter dans le champ
          attendEnBas = true;
          // elle attend sur l'écran suivant, ou là où on lui a dit d'aller (sous « Et vous ? »), jamais au-dessus de l'écran
          docY = docCible != null ? Math.max(docCible, window.scrollY + H + 40) : window.scrollY + H * 1.3;
          racine.classList.add('guide-actif');
        }
      } else {
        pos.y = docY - window.scrollY;
        vel.x = 0; vel.y = -40;
        if (pos.y < H * 0.72 || window.scrollY < descenteY - 200) {     // retrouvée (ou le visiteur est remonté)
          if (pos.y > H - 30) pos.y = H - 30;
          mode = 'compagnon'; attendEnBas = false;
          racine.classList.remove('guide-actif');
          prochainChoix = now + 1500;
        }
      }
      return;
    } else if (mode === 'compagnon' || mode === 'perche') {
      if (ici) {
        mode = 'perche';
        cible = ici;
        vmax = 220;
      } else {
        mode = 'compagnon';
        if (attirance && now < attirance.fin) { cible = { x: attirance.x, y: attirance.y }; vmax = 120; }
        else if (souris && now - derniereSouris < 6000 && now > finBalade) {
          // elle suit la souris, à côté d'elle, du côté où elle se trouve ; de temps en temps une courte balade
          var cote = souris.x < W / 2 ? -1 : 1;
          cible = { x: souris.x + cote * 90, y: souris.y - 40 };
          vmax = 160;
          if (now > prochainChoix) {
            finBalade = now + 2000 + R() * 1500;
            cible = surLesBords();
            prochainChoix = finBalade + 14000 + R() * 10000;
          }
        } else if (now > prochainChoix) {
          cible = surLesBords();
          prochainChoix = now + 3500 + R() * 4000;
        }
        if (now < finBalade) vmax = 70;
        cible = horsTexte(cible);
      }
      // Réflexe : si elle est sur du texte, elle en sort vite, par le côté qui va vers sa destination
      if (mode === 'compagnon') {
        for (var i = 0; i < obstacles.length; i++) {
          var o = obstacles[i];
          if (!dans(pos, o)) continue;
          var x = cible.x < pos.x ? o.l - 30 : o.r + 30;
          if (x < 24 || x > W - 24) x = cible.x < pos.x ? o.r + 30 : o.l - 30;
          var fuite = (x >= 24 && x <= W - 24) ? { x: x, y: pos.y } : { x: pos.x, y: cible.y < pos.y ? o.t - 30 : o.b + 30 };
          var dxf = fuite.x - pos.x, dyf = fuite.y - pos.y, df = Math.hypot(dxf, dyf) || 1;
          vel.x += ((dxf / df) * 200 - vel.x) * Math.min(1, dt * 3);
          vel.y += ((dyf / df) * 200 - vel.y) * Math.min(1, dt * 3);
          pos.x = borne(pos.x + vel.x * dt, 16, W - 16);
          pos.y = borne(pos.y + vel.y * dt, 16, H - 16);
          return;
        }
      }
    } else {
      return;
    }
    cible.x = borne(cible.x, 24, W - 24);
    cible.y = borne(cible.y, 24, H - 24);
    var dx = cible.x - pos.x, dy = cible.y - pos.y, d = Math.hypot(dx, dy) || 1;
    var v = Math.min(vmax, d * (mode === 'perche' ? 2.5 : 1.1));
    var reactivite = Math.min(1, dt * (mode === 'perche' ? 4 : 1.6));
    vel.x += ((dx / d) * v - vel.x) * reactivite;
    vel.y += ((dy / d) * v - vel.y) * reactivite;
    pos.x = borne(pos.x + vel.x * dt, 16, W - 16);
    pos.y = borne(pos.y + vel.y * dt, 16, H - 16);

    // De temps en temps, un murmure
    if (window.Sons && now > prochainMurmure && (mode === 'compagnon' || mode === 'perche')) {
      Sons.murmure({ volume: 0.45, pan: borne((pos.x / W) * 2 - 1, -0.7, 0.7) });
      prochainMurmure = now + 25000 + R() * 35000;
    }
  }

  // ---------- Dessin ----------
  function point(x, y, r, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, 'rgba(245,254,215,' + a + ')');
    g.addColorStop(0.35, 'rgba(200,235,40,' + a * 0.6 + ')');
    g.addColorStop(1, 'rgba(180,220,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r * 3, 0, Math.PI * 2); c.fill();
  }

  function orbe(x, y, s, a, t) {
    if (s <= 0 || a <= 0) return;
    var r = 85 * s;
    // Un cœur diffus, sans point blanc net : la lumière se fond du centre vers les bords
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(232,250,140,' + 0.62 * a + ')');
    g.addColorStop(0.22, 'rgba(205,238,50,' + 0.42 * a + ')');
    g.addColorStop(0.55, 'rgba(150,185,20,' + 0.16 * a + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    // le halo qui respire : une onde de lumière large et très diffuse, sans contour net
    var e = (t % 4.2) / 4.2;
    var rayon = r * (0.9 + 1.6 * e), epais = r * (0.5 + 0.6 * e);
    var force = 0.07 * Math.pow(1 - e, 1.6) * Math.min(1, e * 6) * a;
    var ext = rayon + epais;
    var onde = c.createRadialGradient(x, y, Math.max(0, rayon - epais), x, y, ext);
    onde.addColorStop(0, 'rgba(210,240,80,0)');
    onde.addColorStop(0.5, 'rgba(210,240,80,' + force + ')');
    onde.addColorStop(1, 'rgba(210,240,80,0)');
    c.fillStyle = onde;
    c.beginPath(); c.arc(x, y, ext, 0, Math.PI * 2); c.fill();
  }

  function aile(cote, s, ouverture, battement, inclinaison) {
    c.save();
    c.scale(cote, 1);
    c.rotate(inclinaison * cote - 0.45 + battement * 0.75);
    c.scale(s * ouverture * 0.68, s * ouverture * 0.68 * (0.7 + 0.3 * battement));
    var g = c.createLinearGradient(0, 0, 38, -18);
    g.addColorStop(0, 'rgba(228,250,150,0.45)');
    g.addColorStop(1, 'rgba(160,200,10,0.04)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(2, 0);
    c.bezierCurveTo(10, -26, 34, -32, 39, -15);
    c.bezierCurveTo(41, -4, 22, 4, 2, 2);
    c.fill();
    c.fillStyle = 'rgba(214,240,70,0.22)';
    c.beginPath();
    c.moveTo(2, 3);
    c.bezierCurveTo(14, 6, 27, 15, 23, 22);
    c.bezierCurveTo(17, 27, 6, 15, 2, 5);
    c.fill();
    c.strokeStyle = 'rgba(238,252,190,0.35)';
    c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(20, -16, 36, -16); c.stroke();
    c.restore();
  }

  function creature(x, y, s, ouverture, t, eclat) {
    if (s <= 0) return;
    var halo = c.createRadialGradient(x, y, 0, x, y, 75 * s);
    halo.addColorStop(0, 'rgba(205,238,50,' + (0.32 + eclat * 0.4) + ')');
    halo.addColorStop(0.4, 'rgba(160,200,10,0.11)');
    halo.addColorStop(1, 'rgba(150,190,0,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(x, y, 75 * s, 0, Math.PI * 2); c.fill();
    if (ouverture > 0) {
      var battement = Math.sin(t * 6.5) * 0.5 + 0.5;
      var inclinaison = mode === 'perche' ? 0 : borne(vel.x / 400, -0.35, 0.35);
      c.save(); c.translate(x, y);
      aile(-1, s, ouverture, battement, inclinaison);
      aile(1, s, ouverture, battement, inclinaison);
      c.strokeStyle = 'rgba(236,252,170,' + 0.55 * ouverture + ')';
      c.lineWidth = 1;
      for (var k = -1; k <= 1; k += 2) {
        var ondule = Math.sin(t * 2.2 + k) * 3;
        c.beginPath();
        c.moveTo(k * 2 * s, -6 * s);
        c.quadraticCurveTo(k * 6 * s, -16 * s, (k * 10 + ondule) * s * ouverture, -21 * s * ouverture);
        c.stroke();
        point((k * 10 + ondule) * s * ouverture, -21 * s * ouverture, 0.9, 0.8 * ouverture);
      }
      c.restore();
    }
    var coeur = c.createRadialGradient(x, y, 0, x, y, 17 * s);
    coeur.addColorStop(0, 'rgba(255,255,255,1)');
    coeur.addColorStop(0.25, 'rgba(235,252,170,0.95)');
    coeur.addColorStop(0.6, 'rgba(195,232,20,' + (0.35 + eclat * 0.3) + ')');
    coeur.addColorStop(1, 'rgba(180,220,0,0)');
    c.fillStyle = coeur;
    c.beginPath(); c.arc(x, y, 17 * s, 0, Math.PI * 2); c.fill();
  }

  function trainee(dt, x, y, taux) {
    if (R() < taux) {
      particules.push({ x: x + (R() - 0.5) * 8, y: y + (R() - 0.5) * 8, vx: -vel.x * 0.15 + (R() - 0.5) * 22, vy: -vel.y * 0.15 + (R() - 0.5) * 22 - 6, vie: 0, max: 0.8 + R() * 1.1, taille: 0.6 + R() * 1.6 });
    }
    if (particules.length > 160) particules.splice(0, particules.length - 160);
    for (var i = particules.length - 1; i >= 0; i--) {
      var p = particules[i];
      p.vie += dt;
      if (p.vie > p.max) { particules.splice(i, 1); continue; }
      p.vx *= 0.97; p.vy *= 0.97;
      p.x += p.vx * dt; p.y += p.vy * dt;
      point(p.x, p.y, p.taille, (1 - p.vie / p.max) * (0.6 + 0.4 * Math.sin(p.vie * 18 + i)) * 0.8);
    }
  }

  function dessinerAnneaux(now) {
    for (var i = anneaux.length - 1; i >= 0; i--) {
      var a = anneaux[i], e = (now - a.t) / 1100;
      if (e >= 1) { anneaux.splice(i, 1); continue; }
      c.strokeStyle = 'rgba(222,246,90,' + (1 - e) * 0.45 + ')';
      c.lineWidth = 1.5 * (1 - e) + 0.5;
      c.beginPath(); c.arc(a.x, a.y, 10 + douce(e) * 150, 0, Math.PI * 2); c.stroke();
    }
  }

  // Taille qui grossit et rapetisse, avec une entrée et une sortie en douceur
  function echelle(dt, t, actif, ampleur) {
    var but = actif && !calme ? (ampleur || 0.24) : 0;
    pulsation += (but - pulsation) * Math.min(1, dt * 4);
    return 1 + pulsation * (0.5 + 0.5 * Math.sin(t * 5));
  }

  // ---------- Boucle ----------
  function image(now) {
    var dt = Math.min(0.05, (now - avant) / 1000);
    avant = now;
    var t = now / 1000;
    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    lireObstacles(now);
    if (!calme) deplacer(dt, now);

    // Posée sous « Et vous ? », elle s'agite : elle frétille et fait de petits bonds
    var vif = (mode === 'perche' && perchActuel && perchActuel.vif && !perchActuel.fini()) || mode === 'descente';
    // « Touchez-la » s'affiche à côté d'elle quand elle est posée sur un perchoir qui attend encore
    perchoirs.forEach(function (p) {
      var oui = mode === 'perche' && perchActuel === p && !p.fini();
      if (p.zone && p.zone.classList.contains('posee-ici') !== oui) p.zone.classList.toggle('posee-ici', oui);
    });
    var amplitude = mode === 'perche' ? (vif ? 1.3 : 0.3) : 1;
    var x = pos.x + (calme ? 0 : Math.sin(t * 1.3) * 5 * amplitude);
    var y = pos.y + (calme ? 0 : Math.sin(t * 1.9 + 1) * 7 * amplitude);
    if (vif && !calme) y -= Math.pow(Math.max(0, Math.sin(t * 2.6)), 6) * 18;

    if (mode === 'attente') {
      // rien : la phrase d'ouverture est à l'écran
    } else if (mode === 'naissance') {
      // Un point qui s'allume, puis la lumière enfle en deux respirations
      var tb = (now - debut) / 1000 - 0.4;
      if (tb > 0) {
        var p = calme ? 1 : borne(tb / 2.6, 0, 1);
        var respire = 1 + 0.1 * Math.sin(tb * 2.4) * (1 - p);
        orbe(x, y, Math.max(0.05, douce(p)) * respire, borne(tb / 0.7, 0, 1), t);
        if (tb > (calme ? 0.8 : 2.8)) { mode = 'orbe'; prochainChoix = now + 1200; label.classList.add('prete'); invitations(); declencher(); }
      }
    } else if (mode === 'orbe') {
      // Tant qu'on n'a pas touché, la lumière monte : elle grossit sans cesse, de plus en plus lentement,
      // jusqu'à frôler la phrase en dessous, puis continue de respirer
      if (!pret) pret = now;
      var tw = (now - pret) / 1000;
      tailleOrbe = (calme ? 1.6 : 1 + 1.25 * (1 - Math.exp(-tw / 12))) * (1 + 0.04 * Math.sin(t * 1.4));
      orbe(x, y, tailleOrbe * echelle(dt, t, survolOrbe), 1, t);
    } else if (mode === 'eclosion') {
      // L'orbe se resserre, un éclat doux, la créature déplie ses ailes
      var te = (now - clic) / 1000;
      var serre = douce(borne(te / 0.7, 0, 1));
      orbe(x, y, tailleOrbe * (1 - 0.8 * serre), 1 - douce(borne((te - 0.55) / 0.5, 0, 1)), t);
      if (te > 0.6 && !anneaux.eclos) {
        anneaux.push({ t: now, x: x, y: y }); anneaux.eclos = true;
        for (var k = 0; k < 14; k++) {
          var a = R() * Math.PI * 2, v = 25 + R() * 55;
          particules.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: 0, max: 1 + R() * 0.8, taille: 0.8 + R() * 1.4 });
        }
      }
      var s = rebond(borne((te - 0.6) / 0.6, 0, 1));
      var ouverture = rebond(borne((te - 0.9) / 0.8, 0, 1));
      trainee(dt, x, y, 0);
      dessinerAnneaux(now);
      if (te > 0.6) creature(x, y, s, ouverture, t, borne(1 - (te - 0.6) / 0.8, 0, 1));
      if (te > 1.8) { mode = 'guide'; }
    } else {
      // compagnon ou perché
      var visible = !calme || mode === 'perche';
      trainee(dt, x, y, visible ? (mode === 'perche' ? 0.15 : 0.35 + Math.hypot(vel.x, vel.y) / 90) : 0);
      dessinerAnneaux(now);
      if (calme) { var ici = pointPerchoir(); mode = ici ? 'perche' : 'compagnon'; if (ici) { x = ici.x; y = ici.y; } }
      var p = mode === 'perche' ? perchActuel : null;
      var survol = !!(p && p.survol);
      var invite = !!p && !p.fini() && (survol || tactile || p.vif);
      if (visible) creature(x, y, echelle(dt, t, invite, survol ? 0.26 : (p && p.vif ? 0.16 : 0.1)), 1, t, 0);
    }

    c.globalCompositeOperation = 'source-over';
    if (mode === 'orbe' || mode === 'naissance') label.style.transform = 'translate(' + (x - 65) + 'px,' + (y - 65) + 'px)';
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);
})();
