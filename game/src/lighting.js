// lighting.js — night is a darkness map laid over the moor with the lights cut out of it: the hearth's
// pool (its size is its fuel), tallow lanterns, the torch in hand; then a warm additive glow, and the
// white flash of lightning when a storm is overhead.

let dark = null, dg = null;

export function lightRadius(l, t) {
  const fl = l.flicker * (Math.sin(t * 11 + l.x) * 0.025 + Math.sin(t * 23.7 + l.y) * 0.018);
  return l.r * (1 + fl);
}

/** Draw the darkness layer and the light pools over the scene already drawn in screen space. */
export function drawLighting(g, game, view, cam) {
  const c = game.clockNow;
  // a moonlit dark, not a black one: hounds and heather still read at the edge of the light
  const night = c.dark * 0.72;
  const t = game.time;
  if (!dark || dark.width !== Math.ceil(view.w / 2) || dark.height !== Math.ceil(view.h / 2)) {
    dark = document.createElement('canvas');
    dark.width = Math.ceil(view.w / 2); dark.height = Math.ceil(view.h / 2);
    dg = dark.getContext('2d');
  }
  const sx = (x) => (x - cam.x + view.w / 2) / 2, sy = (y) => (y - cam.y + view.h / 2) / 2;
  // tint: dawn gold, dusk ember, night ink
  const tint = c.tint;
  g.fillStyle = `rgba(${tint.c.map(Math.round).join(',')},${tint.a})`;
  g.fillRect(0, 0, view.w, view.h);
  if (night > 0.02) {
    dg.globalCompositeOperation = 'source-over';
    dg.clearRect(0, 0, dark.width, dark.height);
    dg.fillStyle = `rgba(10,16,40,${night})`;
    dg.fillRect(0, 0, dark.width, dark.height);
    dg.globalCompositeOperation = 'destination-out';
    for (const l of game.lights) {
      const r = lightRadius(l, t) / 2;
      const x = sx(l.x), y = sy(l.y);
      if (x < -r || y < -r || x > dark.width + r || y > dark.height + r) continue;
      const grd = dg.createRadialGradient(x, y, r * 0.05, x, y, r);
      grd.addColorStop(0, 'rgba(0,0,0,1)');
      grd.addColorStop(0.45, 'rgba(0,0,0,0.88)');
      grd.addColorStop(0.8, 'rgba(0,0,0,0.35)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      dg.fillStyle = grd;
      dg.beginPath(); dg.arc(x, y, r, 0, Math.PI * 2); dg.fill();
    }
    // the keeper's own faint sight radius, so the player is never lost in black
    const px = sx(game.player.x), py = sy(game.player.y);
    const pr = 34;
    const pg = dg.createRadialGradient(px, py, 0, px, py, pr);
    pg.addColorStop(0, 'rgba(0,0,0,0.45)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
    dg.fillStyle = pg; dg.beginPath(); dg.arc(px, py, pr, 0, Math.PI * 2); dg.fill();
    g.imageSmoothingEnabled = true;
    g.drawImage(dark, 0, 0, view.w, view.h);
  }
  // warm glow, added over everything near a flame
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const l of game.lights) {
    const r = lightRadius(l, t) * 0.85;
    const x = l.x - cam.x + view.w / 2, y = l.y - cam.y + view.h / 2;
    if (x < -r || y < -r || x > view.w + r || y > view.h + r) continue;
    const a = (0.12 + night * 0.22) * l.warm;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(255,170,80,${a * 1.4})`);
    grd.addColorStop(0.35, `rgba(255,120,40,${a * 0.6})`);
    grd.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  if (game.flash > 0) {
    g.fillStyle = `rgba(220,230,255,${game.flash * 0.5})`;
    g.fillRect(0, 0, view.w, view.h);
  }
}

/** Vignette and a cold edge that closes in as warmth runs out. */
export function drawVignette(g, game, view) {
  const cold = Math.max(0, 1 - game.player.warmth / 35);
  const hurt = game.player.hurt > 0 ? game.player.hurt : 0;
  const grd = g.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.35, view.w / 2, view.h / 2, view.h * 0.95);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, `rgba(${Math.round(10 + hurt * 160)},${Math.round(12 + cold * 40)},${Math.round(22 + cold * 90)},${0.5 + cold * 0.3 + hurt * 0.4})`);
  g.fillStyle = grd;
  g.fillRect(0, 0, view.w, view.h);
}
