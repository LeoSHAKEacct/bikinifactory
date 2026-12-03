/* "Sketch the Skyline": tap the pencil sketch on Projects to play.
   Empty plots wait on a sheet. Rub the pencil (finger or mouse) over a plot and its building is drawn stroke by stroke;
   a finished building fills with glass and light and scores points (taller = more). 60 seconds; bonus for a full street. */
(() => {
  const trigger = document.getElementById("sketch"); if (!trigger) return;
  trigger.style.cursor = "pointer"; trigger.setAttribute("role", "button"); trigger.setAttribute("tabindex", "0"); trigger.setAttribute("aria-label", "Play: sketch the skyline");
  trigger.insertAdjacentHTML("beforeend", `<span class="g-hint">✏️ Tap to play</span>`);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ov, cv, x, W, H, DPR, plots, score, best, timeLeft, state, active, last, floats, t0, raf;
  try { best = +localStorage.getItem("lase-skyline-best") || 0; } catch (_) { best = 0; }
  const rnd = (a, b) => a + Math.random() * (b - a);

  function build() {
    ov = document.createElement("div"); ov.className = "gm"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Sketch the skyline game"); ov.tabIndex = -1;
    ov.innerHTML = `<div class="gm-bar"><div><span class="eyebrow">LASE · Game</span><b>Sketch the skyline</b></div>
      <div class="gm-hud"><span>Score <b id="gmS">0</b></span><span>Time <b id="gmT">60</b></span><span>Best <b id="gmB">${best}</b></span></div>
      <button class="gm-x" type="button" aria-label="Close game">×</button></div>
      <canvas class="gm-cv"></canvas>
      <div class="gm-msg" id="gmMsg"></div>`;
    document.body.appendChild(ov);
    cv = ov.querySelector("canvas"); x = cv.getContext("2d");
    ov.querySelector(".gm-x").onclick = close;
    ov.addEventListener("wheel", e => { e.stopPropagation(); e.preventDefault(); }, {passive: false});
    ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); last = pos(e); pick(last); if (state === "ready") start(); rub(8); });
    cv.addEventListener("pointermove", e => { if (!last) return; const p = pos(e), d = Math.hypot(p.x - last.x, p.y - last.y); last = p; pick(p); rub(d); });
    const up = () => { last = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    ov.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "play") { ov.querySelector("#gmMsg").classList.remove("win"); reset(true); }
      if (b.dataset.act === "more" && state === "win") { msg(""); ov.querySelector("#gmMsg").classList.remove("win"); layout(); t0 += performance.now() - celebrate.t; state = "play"; }
      if (b.dataset.act === "real") { close(); const r = document.querySelector('#lead [name=goal][value="Off-plan investment"]'); if (r) r.checked = true;
        const m = document.querySelector("#lead [name=msg]"); if (m) m.value = `I just built a ${score}-point skyline in your game. Let's talk about building something real.`;
        const a = document.createElement("a"); a.href = "#contact"; document.body.appendChild(a); a.click(); a.remove(); } });
    addEventListener("resize", () => { if (ov.classList.contains("on")) { size(); layout(true); } });
  }
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function size() { DPR = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; x.setTransform(DPR, 0, 0, DPR, 0, 0); }

  // ---- plots and their buildings (front face + a little depth), drawn as a list of pencil strokes
  function layout(keep) {
    const n = W < 560 ? 4 : W < 900 ? 5 : 6, G = H * .82, gap = W * .025, side = W * .05, pw = (W - side * 2 - gap * (n - 1)) / n;
    const old = keep && plots ? plots : null;
    plots = Array.from({length: n}, (_, i) => {
      const x0 = side + i * (pw + gap), bw = pw * rnd(.62, .78), bx = x0 + (pw - bw) / 2, d = Math.min(26, bw * .2);
      const kind = ["tower", "slab", "twin", "tower", "spire"][Math.floor(Math.random() * 5)], h = H * rnd(kind === "slab" ? .2 : .32, kind === "slab" ? .34 : .6);
      return mk({ i, x0, x1: x0 + pw, G, bx, bw, h, d, kind, prog: 0, done: false, ...(old && old[i] ? { prog: 0 } : {}) });
    });
  }
  function mk(p) {
    const S = [], L = (a, b, c, e, k = "o") => S.push([a, b, c, e, k]);
    const box = (bx, top, bw, bot, fl) => {
      L(bx, bot, bx, top); L(bx, top, bx + bw, top); L(bx + bw, top, bx + bw, bot);                       // front
      L(bx + bw, top, bx + bw + p.d, top - p.d * .6); L(bx + bw + p.d, top - p.d * .6, bx + bw + p.d, bot - p.d * .6); L(bx, top, bx + p.d, top - p.d * .6); L(bx + p.d, top - p.d * .6, bx + bw + p.d, top - p.d * .6);
      for (let y = top + fl; y < bot - 6; y += fl) L(bx, y, bx + bw, y, "d");
      const cols = Math.max(2, Math.round(bw / 16)); for (let c = 1; c < cols; c++) L(bx + bw * c / cols, top, bx + bw * c / cols, bot, "d");
      return [bx, top, bw, bot];
    };
    const G = p.G, faces = [];
    if (p.kind === "twin") { const w2 = p.bw * .44; faces.push(box(p.bx, G - p.h, w2, G, 11)); faces.push(box(p.bx + p.bw - w2, G - p.h * .82, w2, G, 11)); L(p.bx + w2, G - p.h * .55, p.bx + p.bw - w2, G - p.h * .55); L(p.bx + w2, G - p.h * .5, p.bx + p.bw - w2, G - p.h * .5); }
    else if (p.kind === "slab") faces.push(box(p.bx, G - p.h, p.bw, G, 9));
    else { faces.push(box(p.bx, G - p.h * .72, p.bw, G, 12)); faces.push(box(p.bx + p.bw * .18, G - p.h, p.bw * .64, G - p.h * .72, 12));
      if (p.kind === "spire") L(p.bx + p.bw / 2, G - p.h, p.bx + p.bw / 2, G - p.h - p.h * .25); }
    p.segs = S.map(([a, b, c, e, k]) => ({ a, b, c, e, k, len: Math.hypot(c - a, e - b), j: [rnd(-.8, .8), rnd(-.8, .8), rnd(-.8, .8), rnd(-.8, .8)] }));
    p.total = p.segs.reduce((s, q) => s + q.len, 0); p.faces = faces;
    p.points = Math.round(p.h / H * 300 / 10) * 10 + (p.kind === "spire" ? 20 : 0);
    p.lit = Array.from({length: 60}, () => Math.random() < .45);
    return p;
  }
  const pick = p => { const q = plots.find(pl => p.x >= pl.x0 && p.x <= pl.x1 && !pl.done); active = q || null; };
  function rub(d) {
    if (state !== "play" || !active) return;
    active.prog = Math.min(active.total, active.prog + d * 2.2 + 6);
    if (active.prog >= active.total && !active.done) {
      active.done = true; score += active.points; floats.push({ x: active.bx + active.bw / 2, y: active.G - active.h - 20, t: 0, s: `+${active.points}` });
      if (plots.every(pl => pl.done)) { score += 150; celebrate(); }
      ov.querySelector("#gmS").textContent = score;
    }
  }
  // every plot built: a gold laurel wreath with the points collected, then a thumbs up; the clock waits meanwhile
  const LAUREL = (() => {
    // two curved branches of pointed leaves, each leaf following its branch and tilted outwards, tips meeting at the top
    const leaf = (cx, cy, rot, d) => `<path d="M0 -15 C6 -7 6 7 0 15 C-6 7 -6 -7 0 -15Z" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot.toFixed(0)})" style="animation-delay:${d}ms"/>`;
    let leaves = "";
    for (const sd of [-1, 1]) for (let i = 0; i < 10; i++) {
      const deg = 115 - i * 16, a = deg * Math.PI / 180, R = 74;
      for (const off of [-9, 9]) {   // a leaf on each side of the branch
        const r = R + off, cx = 100 + sd * Math.cos(a) * r, cy = 100 + Math.sin(a) * r;
        const tangent = sd > 0 ? deg : 180 - deg, tilt = off * sd * 2.2;
        leaves += leaf(cx, cy, tangent + tilt, i * 55);
      }
    }
    return `<svg class="gm-laurel" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3b0"/><stop offset=".55" stop-color="#d4af6a"/><stop offset="1" stop-color="#9c7636"/></linearGradient>
      <radialGradient id="ld"><stop offset=".55" stop-color="#05070c" stop-opacity=".92"/><stop offset="1" stop-color="#05070c" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="100" r="98" fill="url(#ld)"/>
      <path d="M93 178 A74 74 0 0 1 30 76 M107 178 A74 74 0 0 0 170 76" fill="none" stroke="url(#lg)" stroke-width="2.2" stroke-linecap="round"/>
      <g fill="url(#lg)" stroke="#7a5a28" stroke-width=".5">${leaves}</g>
      <path d="M84 184 L100 176 L116 184 L110 196 L100 189 L90 196Z" fill="url(#lg)"/></svg>`;
  })();
  function celebrate() {
    state = "win"; const t = performance.now(), streets = (celebrate.n = (celebrate.n || 0) + 1);
    msg(`<div class="gm-win">${LAUREL}<div class="gm-pts"><small>Full street${streets > 1 ? " ×" + streets : ""} · +150</small><b>${score}</b><span>points</span></div></div><div class="gm-thumb" aria-hidden="true">👍</div>`);
    ov.querySelector("#gmMsg").classList.add("win");
    celebrate.t = t;
    // then the words and the choice: keep building (clock resumes), play again, or build it for real
    setTimeout(() => { if (state !== "win") return;
      ov.querySelector("#gmMsg").insertAdjacentHTML("beforeend", `<div class="gm-after"><h3>A full street, built!</h3><p>Every plot is standing. Keep the city growing, start over, or let's build one for real.</p>
        <div class="gm-btns"><button data-act="more" class="btn btn-gilt">Keep building →</button><button data-act="play" class="btn btn-ghost">Play again</button><button data-act="real" class="btn btn-ghost">Build it for real →</button></div></div>`); }, 1900);
  }
  function reset(go) { celebrate.n = 0; score = 0; floats = []; active = null; timeLeft = 60; layout(); ov.querySelector("#gmS").textContent = 0; ov.querySelector("#gmT").textContent = 60;
    state = "ready"; msg(`<h3>Sketch the skyline</h3><p>Rub your pencil over an empty plot to draw its building. Finish as many as you can in 60 seconds: taller buildings score more, a full street scores a bonus.</p><button data-act="play" class="btn btn-gilt">Start drawing →</button>`);
    if (go) { msg(""); start(); } }
  function start() { state = "play"; t0 = performance.now(); msg(""); }
  function end() { state = "over"; const nb = score > best; if (nb) { best = score; try { localStorage.setItem("lase-skyline-best", best); } catch (_) {} ov.querySelector("#gmB").textContent = best; }
    msg(`<h3>${nb ? "New best! " : ""}${score} points</h3><p>${plots.filter(p => p.done).length ? "Nice skyline." : "Rub faster over a plot to raise its building."} Best: ${best}.</p><div class="gm-btns"><button data-act="play" class="btn btn-ghost">Play again</button><button data-act="real" class="btn btn-gilt">Build it for real →</button></div>`); }
  const msg = h => { const m = ov.querySelector("#gmMsg"); m.innerHTML = h; m.classList.toggle("on", !!h); };

  // ---- drawing
  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (state === "play") { const tl = Math.max(0, 60 - (now - t0) / 1000); if (Math.ceil(tl) !== timeLeft) { timeLeft = Math.ceil(tl); ov.querySelector("#gmT").textContent = timeLeft; } if (tl <= 0) end(); }
    x.clearRect(0, 0, W, H);
    // sheet: faint grid fading out, ground line
    x.strokeStyle = "rgba(233,223,200,.05)"; x.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 28) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
    for (let gy = 0; gy < H; gy += 28) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
    const G = plots[0].G;
    x.strokeStyle = "rgba(233,223,200,.55)"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(W * .02, G); x.lineTo(W * .98, G); x.stroke();
    x.font = "600 15px Caveat, cursive"; x.textAlign = "center";
    let tip = null;
    for (const p of plots) {
      // the plot outline on the ground and its label
      x.setLineDash([5, 5]); x.strokeStyle = p === active && state === "play" ? "rgba(212,175,106,.85)" : "rgba(233,223,200,.28)";
      x.beginPath(); x.moveTo(p.x0, G + 4); x.lineTo(p.x1, G + 4); x.lineTo(p.x1 - 10, G + 22); x.lineTo(p.x0 + 10, G + 22); x.closePath(); x.stroke(); x.setLineDash([]);
      x.fillStyle = p.done ? "#d4af6a" : "rgba(233,223,200,.55)"; x.fillText(p.done ? `★ ${p.points}` : `plot ${String.fromCharCode(65 + p.i)} · ${p.points}`, (p.x0 + p.x1) / 2, G + 42);
      // a faint blueprint of what goes there
      if (!p.done) { x.strokeStyle = "rgba(127,214,255,.10)"; x.lineWidth = .8; for (const s of p.segs) if (s.k === "o") { x.beginPath(); x.moveTo(s.a, s.b); x.lineTo(s.c, s.e); x.stroke(); } }
      // the finished building: glass, light, glow
      if (p.done) for (const [bx, top, bw, bot] of p.faces) {
        const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, "rgba(40,52,78,.95)"); g.addColorStop(1, "rgba(14,18,30,.95)");
        x.fillStyle = g; x.fillRect(bx, top, bw, bot - top);
        x.fillStyle = "rgba(10,13,22,.95)"; x.beginPath(); x.moveTo(bx + bw, top); x.lineTo(bx + bw + p.d, top - p.d * .6); x.lineTo(bx + bw + p.d, bot - p.d * .6); x.lineTo(bx + bw, bot); x.fill();
        let k = 0; for (let y = top + 6; y < bot - 6; y += 12) for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) { if (p.lit[k++ % 60]) { x.fillStyle = `rgba(243,220,164,${.45 + .35 * Math.sin(now / 900 + k)})`; x.fillRect(wx, y, 4, 5); } }
      }
      // pencil strokes drawn so far
      let acc = 0;
      for (const s of p.segs) {
        const f = Math.max(0, Math.min(1, (p.prog - acc) / s.len)); acc += s.len; if (f <= 0) break;
        const ex = s.a + (s.c - s.a) * f, ey = s.b + (s.e - s.b) * f;
        x.strokeStyle = p.done ? "rgba(243,220,164,.75)" : s.k === "o" ? "rgba(239,231,212,.95)" : "rgba(239,231,212,.55)"; x.lineWidth = s.k === "o" ? 1.3 : .7;
        for (let r = 0; r < 2; r++) { x.beginPath(); x.moveTo(s.a + s.j[r * 2], s.b + s.j[r * 2 + 1]); x.lineTo(ex + s.j[r * 2 + 1], ey + s.j[r * 2]); x.stroke(); }
        if (f < 1 && p === active) tip = [ex, ey];
      }
    }
    // the pencil at the tip of the stroke being drawn
    if (tip && state === "play") { x.save(); x.translate(tip[0], tip[1]); x.rotate(-Math.PI / 4);
      x.fillStyle = "#2b2b2b"; x.beginPath(); x.moveTo(0, 0); x.lineTo(-3, -7); x.lineTo(3, -7); x.fill();
      x.fillStyle = "#f3dcb0"; x.beginPath(); x.moveTo(-3, -7); x.lineTo(-6, -16); x.lineTo(6, -16); x.lineTo(3, -7); x.fill();
      x.fillStyle = "#e8b64c"; x.fillRect(-6, -52, 12, 36); x.fillStyle = "#b9b9b9"; x.fillRect(-6, -55, 12, 3); x.fillStyle = "#d98c8c"; x.fillRect(-6, -61, 12, 6); x.restore(); }
    // points floating up
    x.font = "700 18px 'Space Grotesk', sans-serif";
    floats = floats.filter(f => (f.t += 1 / 60) < 1.3);
    for (const f of floats) { x.fillStyle = `rgba(243,220,164,${1 - f.t / 1.3})`; x.fillText(f.s, f.x, f.y - f.t * 40); }
  }
  function open() {
    if (!ov) build();
    ov.classList.add("on"); document.documentElement.classList.add("gm-open");
    requestAnimationFrame(() => { size(); reset(false); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); ov.focus(); });
  }
  function close() { if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("gm-open"); cancelAnimationFrame(raf); state = "closed"; }
  trigger.addEventListener("click", open);
  trigger.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  window.LASE_GAME = { open, close };
})();
