// Fin de l'histoire : la petite lumière s'excite, grossit en fonçant vers l'écran, puis explose.
// Dessous, la zone de contact apparaît (événement « orbe:ouvre » écouté par main.js).
(function () {
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var R = Math.random;
  var VERT = '200,230,0', CLAIR = '245,255,170';
  var T_VOL = 1.7, T_BOOM = 1.75, T_FIN = 3.0;      // fin du vol, explosion, fin de l'effet (secondes)
  var lance = false;

  function ouvrir() { document.dispatchEvent(new Event('orbe:ouvre')); }

  // La page ne se recharge plus qu'à la fin de la musique, au moment où elle reboucle, et seulement si personne n'a rien touché depuis 15 secondes
  function armerRecharge() {
    var derniere = Date.now();
    ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown', 'scroll'].forEach(function (ev) {
      window.addEventListener(ev, function () { derniere = Date.now(); }, { passive: true });
    });
    var planifier = function () {
      var d = window.Sons && Sons.avantBoucle ? Sons.avantBoucle('musique') : null;
      if (d == null) return;                                   // pas de musique : on ne recharge jamais
      setTimeout(function () {
        if (Date.now() - derniere > 15000) { window.scrollTo(0, 0); location.reload(); }
        else planifier();                                      // quelqu'un est là : on attend le prochain tour de la musique
      }, Math.max(0, d * 1000 - 150));
    };
    planifier();
  }

  document.addEventListener('holo:start', function () {
    if (lance) return;
    lance = true;
    var perch = document.querySelector('.ev-perche .perchoir');
    var esprit = document.querySelector('canvas.esprit');
    if (calme || !perch) { ouvrir(); armerRecharge(); return; }

    // Calque plein écran
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50';
    document.body.appendChild(cv);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);

    var r0 = perch.getBoundingClientRect();
    var x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2;
    var cx = W / 2, cy = H * 0.46;
    var grosMax = Math.hypot(W, H) * 0.62;
    if (esprit) esprit.style.opacity = '0';           // la vraie lumière cède la place à celle-ci

    if (window.Sons) {
      [0.05, 0.7, 1.3].forEach(function (d) {
        setTimeout(function () { if (Sons.murmure) Sons.murmure({ volume: 0.4, pan: (Math.random() - 0.5) * 1.2 }); }, d * 1000);
      });
      [0.05, 0.6, 1.2].forEach(function (d) {
        setTimeout(function () { if (Sons.gresille) Sons.gresille({ volume: 0.3 }); }, d * 1000);
      });
      setTimeout(function () {
        if (Sons.mystere) Sons.mystere();
        if (Sons.jouer) Sons.jouer('parlons-en', { volume: 0.25, delai: 0.8 });
      }, T_BOOM * 1000);
    }

    var grains = [], etincelles = [], depart = null, ouvert = false, fini = false;
    for (var i = 0; i < 170; i++) {
      var a = R() * 6.2832, v = 120 + R() * 900;
      grains.push({ a: a, v: v, vie: 0.7 + R() * 1.0, r: 0.8 + R() * 2.2, clair: R() < 0.25 });
    }

    function lumiere(x, y, rayon, force, bat) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, rayon * 3.2);
      g.addColorStop(0, 'rgba(' + CLAIR + ',' + (0.95 * force) + ')');
      g.addColorStop(0.18, 'rgba(' + VERT + ',' + (0.55 * force) + ')');
      g.addColorStop(1, 'rgba(' + VERT + ',0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rayon * 3.2, 0, 6.2832); ctx.fill();
      // les ailes, qui battent de plus en plus vite
      ctx.save(); ctx.translate(x, y);
      [-1, 1].forEach(function (s) {
        ctx.save(); ctx.scale(s, 1); ctx.rotate(-0.5 + 0.55 * Math.sin(bat));
        ctx.fillStyle = 'rgba(' + CLAIR + ',' + (0.28 * force) + ')';
        ctx.beginPath(); ctx.ellipse(rayon * 1.5, -rayon * 0.35, rayon * 1.5, rayon * 0.5, 0.2, 0, 6.2832); ctx.fill();
        ctx.restore();
      });
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,230,' + force + ')';
      ctx.beginPath(); ctx.arc(x, y, rayon * 0.5, 0, 6.2832); ctx.fill();
    }

    function image(now) {
      if (depart === null) depart = now;
      var t = (now - depart) / 1000;
      ctx.clearRect(0, 0, W, H);
      if (t < T_BOOM) {
        var p = Math.min(1, t / T_VOL), e = p * p * p * p;                    // part doucement, fonce à la fin
        var agit = (6 + 60 * p) * (0.4 + 0.6 * Math.sin(t * 17) * Math.sin(t * 5.3));
        var x = x0 + (cx - x0) * (1 - Math.pow(1 - p, 2)) + Math.sin(t * 11) * agit + Math.sin(t * 23) * agit * 0.4;
        var y = y0 + (cy - y0) * (1 - Math.pow(1 - p, 2)) + Math.cos(t * 13) * agit + Math.cos(t * 29) * agit * 0.4;
        var rayon = 9 + (grosMax - 9) * e;
        // traînée d'étincelles
        if (R() < 0.8) etincelles.push({ x: x + (R() - 0.5) * rayon, y: y + (R() - 0.5) * rayon, t: t, r: 0.8 + R() * 1.8 });
        etincelles = etincelles.filter(function (s) { return t - s.t < 0.7; });
        etincelles.forEach(function (s) {
          ctx.globalAlpha = 1 - (t - s.t) / 0.7;
          ctx.fillStyle = 'rgba(' + CLAIR + ',1)'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
        });
        ctx.globalAlpha = 1;
        lumiere(x, y, rayon, 1, t * (20 + 70 * p));
      } else {
        var e2 = t - T_BOOM;
        if (!ouvert && e2 > 0.12) { ouvert = true; ouvrir(); }          // pendant le flash, la page se prépare dessous
        var flash = Math.max(0, 1 - e2 / 0.7);
        if (flash > 0) { ctx.fillStyle = 'rgba(' + CLAIR + ',' + (0.95 * flash * flash) + ')'; ctx.fillRect(0, 0, W, H); }
        ctx.save();
        ctx.shadowColor = 'rgba(' + VERT + ',0.9)'; ctx.shadowBlur = 10;
        grains.forEach(function (g) {
          var a = 1 - e2 / g.vie;
          if (a <= 0) return;
          var k = 1 - Math.exp(-e2 * 2.4);
          ctx.globalAlpha = a;
          ctx.fillStyle = 'rgba(' + (g.clair ? CLAIR : VERT) + ',1)';
          ctx.beginPath(); ctx.arc(cx + Math.cos(g.a) * g.v * k, cy + Math.sin(g.a) * g.v * k + 60 * e2 * e2, g.r, 0, 6.2832); ctx.fill();
        });
        ctx.restore();
      }
      if (t < T_FIN) requestAnimationFrame(image);
      else { cv.remove(); if (!fini) { fini = true; armerRecharge(); } }
    }
    requestAnimationFrame(image);
  });
})();
