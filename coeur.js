// Scène 05 : la ligne d'horizon devient le tracé d'un moniteur cardiaque.
// Un point lumineux balaie la courbe de gauche à droite et écrit les battements ; derrière lui le tracé s'efface.
// À chaque pic, un battement de cœur feutré (après les trois coups du théâtre).
(function () {
  var toile = document.querySelector('.ecg');
  if (!toile) return;
  var scene = toile.closest('section');
  var c = toile.getContext('2d');
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, Hc = 0, dpr = 1, visible = false, audible = false, enCours = false, depuis = 0, avant = 0, tete = 0;
  var HAUT_ARC = 100;          // la ligne d'horizon est à 100 px du haut de la toile (voir styles.css)
  var VITESSE = 300;           // px par seconde
  var ECART = 250;             // px entre deux battements : 72 battements par minute

  function taille() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = toile.clientWidth; Hc = toile.clientHeight;
    toile.width = W * dpr; toile.height = Hc * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sur téléphone, la toile est étroite : battements plus rapprochés et tracé plus lent, pour qu'on en entende plusieurs
    ECART = W < 640 ? 130 : 250;
    VITESSE = W < 640 ? 150 : 300;
  }
  window.addEventListener('resize', taille);
  taille();

  // La courbe de l'horizon : le haut d'une ellipse large de 160 % de la scène et haute de 600 px
  function base(x) {
    var a = W * 0.8, b = 300, u = (x - W / 2) / a;
    return HAUT_ARC + b - b * Math.sqrt(Math.max(0, 1 - u * u));
  }
  function bosse(u, centre, largeur, hauteur) { var d = (u - centre) / largeur; return hauteur * Math.exp(-d * d); }
  // Un battement : onde P, complexe QRS (le pic), onde T. u va de 0 à 1, le pic est à 0,5.
  function onde(u) {
    return bosse(u, 0.3, 0.035, 0.12) + bosse(u, 0.47, 0.01, -0.12) + bosse(u, 0.5, 0.009, 1)
         + bosse(u, 0.53, 0.012, -0.28) + bosse(u, 0.7, 0.05, 0.24);
  }

  function dessiner(now) {
    var dt = Math.min(0.05, (now - avant) / 1000); avant = now;
    c.clearRect(0, 0, W, Hc);
    var L = W + 200;                                   // la tête repart à gauche après être sortie à droite
    var precedente = tete;
    if (!calme) tete = (tete + VITESSE * dt) % L;
    else tete = W * 0.62;
    var amp = W < 640 ? 26 : 42;

    // Un battement sonore quand la tête franchit un pic
    // le cœur ne bat que lorsque la scène 05 occupe le milieu de l'écran, après les trois coups
    // vérifié à chaque image : la scène 05 doit occuper le milieu de l'écran
    var rs = scene.getBoundingClientRect(), mid = window.innerHeight / 2;
    var auMilieu = rs.top < mid && rs.bottom > mid;
    if (auMilieu && !audible) depuis = now;
    audible = auMilieu;
    if (!calme && audible && window.Sons && now - depuis > 1300) {
      var k1 = Math.floor(precedente / ECART), k2 = Math.floor(tete / ECART);   // les pics sont à x = ECART, 2 ECART…
      if (tete >= precedente && k2 > k1 && tete <= W) Sons.coeur({ volume: 0.9 });
    }

    c.lineWidth = 1.6;
    c.lineJoin = 'round';
    var pas = 3, x, y, d, fondu;
    for (x = 0; x < W; x += pas) {
      d = ((tete - x) % L + L) % L;                     // distance derrière la tête
      fondu = calme ? 0.8 : Math.exp(-d / (L * 0.38));
      var u = (((x - ECART / 2) % ECART) + ECART) % ECART / ECART;
      var y1 = base(x) - amp * onde(u) * fondu;
      var x2 = x + pas, u2 = (((x2 - ECART / 2) % ECART) + ECART) % ECART / ECART;
      var d2 = ((tete - x2) % L + L) % L, f2 = calme ? 0.8 : Math.exp(-d2 / (L * 0.38));
      var y2 = base(x2) - amp * onde(u2) * f2;
      c.strokeStyle = 'rgba(214,242,70,' + (0.22 + 0.7 * fondu) + ')';
      c.beginPath(); c.moveTo(x, y1); c.lineTo(x2, y2); c.stroke();
    }
    // la tête du tracé : un point lumineux
    if (!calme && tete <= W) {
      var yt = base(tete) - amp * onde((((tete - ECART / 2) % ECART) + ECART) % ECART / ECART);
      var g = c.createRadialGradient(tete, yt, 0, tete, yt, 14);
      g.addColorStop(0, 'rgba(245,254,215,0.9)');
      g.addColorStop(0.4, 'rgba(200,235,40,0.35)');
      g.addColorStop(1, 'rgba(180,220,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(tete, yt, 14, 0, Math.PI * 2); c.fill();
    }
    if (visible && !calme) requestAnimationFrame(dessiner);
    else enCours = false;                                // une seule boucle à la fois : sinon deux cœurs battent ensemble
  }

  // On ne dessine que lorsque la scène est à l'écran
  new IntersectionObserver(function (entries) {
    var e = entries[0];
    visible = e.isIntersecting;
    if (!visible) audible = false;
    if (visible && !enCours) {
      enCours = true;
      avant = performance.now(); tete = 0;
      if (toile.width !== Math.round(toile.clientWidth * dpr)) taille();
      requestAnimationFrame(dessiner);
    }
  }, { threshold: 0 }).observe(scene);
})();
