/* "Top it out": Pranav's tower game. A crane swings each new floor across; tap (or press space) to drop it.
   What overhangs the floor below is cut off and falls; a near-perfect drop keeps the full width.
   Stack as high as you can, then "Build it for real with Pranav". Opened by any [data-topitout] button. */
(() => {
  const KEY = "pranav-topitout-best";
  let ov, cv, ctx, W, H, dpr, raf = 0, state = "idle";
  let floors, cur, chips, cam, camT, score, best = 0, streak, flash, t0, speedK;
  try { best = +localStorage.getItem(KEY) || 0; } catch (_) {}
  const FH = () => Math.max(22, Math.min(32, H * .045));
  const GOLD = "#d8b46a", GOLD2 = "#f3dca4";

  function build() {
    ov = document.createElement("div"); ov.className = "tio"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Top it out, a tower game"); ov.tabIndex = -1;
    ov.innerHTML = `<canvas></canvas>
      <div class="tio-hud"><div><small>Floors</small><b id="tioS">0</b></div><div><small>Best</small><b id="tioB">${best}</b></div><button type="button" class="tio-x" aria-label="Close">×</button></div>
      <div class="tio-msg" id="tioMsg"><span class="eyebrow">Pranav's site game</span><h3>Top it out</h3><p>The crane swings each floor across. Tap to drop it right on the one below. Whatever hangs over is cut off, so stay straight and build tall.</p><button type="button" class="btn btn-gold" data-act="go">Start building</button></div>
      <div class="tio-end" id="tioEnd" hidden></div>`;
    document.body.appendChild(ov);
    cv = ov.querySelector("canvas"); ctx = cv.getContext("2d");
    ov.querySelector(".tio-x").onclick = close;
    ["wheel", "touchmove"].forEach(t => ov.addEventListener(t, e => { e.stopPropagation(); }, {passive: true}));
    ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); if (e.key === " " || e.key === "Enter") { if (state === "play") { e.preventDefault(); drop(); } } });
    ov.addEventListener("pointerdown", e => { if (e.target.closest("button,a")) return; if (state === "play") drop(); });
    ov.addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act;
      if (a === "go" || a === "again") start();
      if (a === "real") { close(); if (window.prefillContact) window.prefillContact("Off-plan investment", score ? `I just topped out a ${score}-floor tower on your site. Let's build a real one: I'd like to talk about new projects.` : "I played Top it out on your site. Let's build a real one: I'd like to talk about new projects."); } });
    addEventListener("resize", () => { if (ov.classList.contains("on")) size(); });
  }
  function size() { dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }

  function start() {
    size(); ov.querySelector("#tioMsg").hidden = true; ov.querySelector("#tioEnd").hidden = true;
    const w0 = Math.min(W * .5, 300);
    floors = [{x: W / 2 - w0 / 2, w: w0}]; chips = []; cam = camT = 0; score = 0; streak = 0; flash = 0; speedK = 1;
    next(); state = "play"; ov.querySelector("#tioS").textContent = "0"; t0 = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); ov.focus({preventScroll: true});
  }
  function next() { const top = floors[floors.length - 1], from = Math.random() < .5 ? -1 : 1;
    cur = {w: top.w, x: from < 0 ? -top.w * .35 : W - top.w * .65, dir: -from, v: Math.min(W * .9, (W * .32 + floors.length * 9)) }; }
  function drop() {
    const top = floors[floors.length - 1]; let x = cur.x, w = cur.w;
    const L = Math.max(x, top.x), R = Math.min(x + w, top.x + top.w), over = R - L;
    if (over <= 0) { chips.push({x, w, y: floors.length, vy: 0, a: 0, va: (Math.random() - .5) * .1}); return end(); }
    if (Math.abs(x - top.x) <= Math.max(3, top.w * .025)) { x = top.x; w = top.w; streak++; flash = 1;
      if (streak >= 3 && w < Math.min(W * .5, 300)) { w = Math.min(Math.min(W * .5, 300), w + 10); x = top.x - 5; } }   // a perfect run widens the tower again
    else { streak = 0;
      if (x < top.x) chips.push({x, w: top.x - x, y: floors.length, vy: 0, a: 0, va: -.04});
      if (x + w > top.x + top.w) chips.push({x: top.x + top.w, w: x + w - top.x - top.w, y: floors.length, vy: 0, a: 0, va: .04});
      x = L; w = over; }
    floors.push({x, w}); score = floors.length - 1; ov.querySelector("#tioS").textContent = score;
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {}
    next();
  }
  function end() {
    state = "over"; if (score > best) { best = score; try { localStorage.setItem(KEY, best); } catch (_) {} ov.querySelector("#tioB").textContent = best; }
    const lines = score >= 30 ? "A real skyscraper. Dubai would approve." : score >= 15 ? "A proper tower. Straight lines, solid floors." : score >= 6 ? "A good start: the base is there." : "Every tower starts with a single floor.";
    const e = ov.querySelector("#tioEnd");
    setTimeout(() => { e.innerHTML = `<span class="eyebrow">Topped out</span><h3>${score} floor${score === 1 ? "" : "s"}</h3><p>${lines}${score && score >= best ? " New best!" : ` Best: ${best}.`}</p>
      <div class="tio-btns"><button type="button" class="btn btn-gold" data-act="real">Build it for real with Pranav →</button><button type="button" class="btn btn-ghost" data-act="again">Play again</button></div>`; e.hidden = false; }, 700);
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    const fh = FH(), base = H - 70, dt = 1 / 60;
    if (state === "play") { cur.x += cur.dir * cur.v * dt; if (cur.x < -cur.w * .6) cur.dir = 1; if (cur.x > W - cur.w * .4) cur.dir = -1; }
    camT = Math.max(0, floors.length * fh - H * .45); cam += (camT - cam) * .08;
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#05070c"); g.addColorStop(1, "#141a26"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const hi = Math.min(1, cam / (H * 3)); ctx.fillStyle = `rgba(216,180,106,${.05 + hi * .08})`; ctx.beginPath(); ctx.arc(W * .82, H * .2 + cam * .05, 60, 0, 7); ctx.fill();
    // far skyline (moves slower: depth)
    ctx.fillStyle = "rgba(255,255,255,.04)"; for (let i = 0; i < 16; i++) { const bx = (i * 97) % W, bh = 60 + (i * 53) % 160; ctx.fillRect(bx, base - bh + cam * .3, 40, bh + 80); }
    // ground
    ctx.fillStyle = "#0b0f18"; ctx.fillRect(0, base + cam, W, H);
    ctx.strokeStyle = "rgba(216,180,106,.35)"; ctx.beginPath(); ctx.moveTo(0, base + cam + .5); ctx.lineTo(W, base + cam + .5); ctx.stroke();
    const y = i => base - (i + 1) * fh + cam;
    floors.forEach((f, i) => slab(f.x, y(i), f.w, fh, i));
    if (state === "play") {
      const cy = y(floors.length) - 40;   // crane cable and hook
      ctx.strokeStyle = "rgba(243,220,164,.55)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cur.x + cur.w / 2, -10); ctx.lineTo(cur.x + cur.w / 2, cy + 40); ctx.stroke();
      slab(cur.x, cy + 40 - fh * 0 , cur.w, fh, floors.length, true); }
    chips.forEach(c => { c.vy += .5; c.a += c.va; const cy = y(c.y) + (c.dy = (c.dy || 0) + c.vy);
      ctx.save(); ctx.translate(c.x + c.w / 2, cy + fh / 2); ctx.rotate(c.a); ctx.globalAlpha = Math.max(0, 1 - c.dy / 500); slab(-c.w / 2, -fh / 2, c.w, fh, 0, false, true); ctx.restore(); });
    chips = chips.filter(c => c.dy < 700);
    if (flash > 0) { ctx.fillStyle = `rgba(243,220,164,${flash * .9})`; ctx.font = `600 ${Math.round(18 + flash * 6)}px "Space Grotesk",sans-serif`; ctx.textAlign = "center";
      ctx.fillText(streak >= 3 ? `Perfect ×${streak}` : "Perfect", W / 2, y(floors.length - 1) - 16); flash -= .02; }
  }
  function slab(x, y, w, h, i, live, chip) {
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, live ? "#2a3244" : "#1d2433"); g.addColorStop(1, "#121722");
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h - 2);
    ctx.fillStyle = live ? GOLD2 : GOLD; ctx.globalAlpha *= .9; ctx.fillRect(x, y + h - 3, w, 2); ctx.globalAlpha = chip ? ctx.globalAlpha : 1;
    // windows, some lit
    const n = Math.floor((w - 8) / 12); for (let k = 0; k < n; k++) { const lit = ((i * 7 + k * 3) % 5) < 2; ctx.fillStyle = lit ? "rgba(243,220,164,.75)" : "rgba(255,255,255,.08)"; ctx.fillRect(x + 6 + k * 12, y + h * .28, 6, h * .38); }
  }

  function open() { if (!ov) build(); size(); ov.classList.add("on"); document.documentElement.classList.add("tio-open-html"); state = "idle";
    ov.querySelector("#tioMsg").hidden = false; ov.querySelector("#tioEnd").hidden = true; floors = [{x: W / 2 - Math.min(W * .5, 300) / 2, w: Math.min(W * .5, 300)}]; chips = []; cam = camT = 0; score = 0; flash = 0;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); ov.focus({preventScroll: true}); }
  function close() { if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("tio-open-html"); cancelAnimationFrame(raf); state = "idle"; }
  document.addEventListener("click", e => { const b = e.target.closest("[data-topitout]"); if (!b) return; e.preventDefault(); e.stopPropagation(); open(); }, true);
  window.TopItOut = { open, close, peek: () => state === "play" ? {cx: cur.x, cw: cur.w, tx: floors[floors.length - 1].x} : null };

  const css = document.createElement("style");
  css.textContent = `.tio{position:fixed;inset:0;z-index:130;display:none;touch-action:none;user-select:none;-webkit-user-select:none}.tio.on{display:block}
  .tio canvas{position:absolute;inset:0;display:block}
  .tio-hud{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:22px;padding:18px max(20px,calc(50% - 560px));pointer-events:none}
  .tio-hud div{display:flex;flex-direction:column}.tio-hud small{font:600 11px "Space Grotesk",sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#8b93a7}.tio-hud b{font:700 28px "Space Grotesk",sans-serif;color:#f3dca4}
  .tio-x{margin-left:auto;pointer-events:auto;width:46px;height:46px;border-radius:50%;border:1px solid rgba(216,180,106,.55);background:rgba(5,7,12,.6);color:#f3dca4;font-size:26px;cursor:pointer}
  .tio-msg,.tio-end{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100% - 40px));padding:30px 28px;border-radius:22px;background:rgba(5,7,12,.86);backdrop-filter:blur(10px);border:1px solid rgba(216,180,106,.35);text-align:center;animation:fin .4s}
  .tio-msg[hidden],.tio-end[hidden]{display:none}
  .tio-msg h3,.tio-end h3{font:700 clamp(32px,6vw,44px) "Space Grotesk",sans-serif;color:#f3dca4;margin:10px 0 8px}.tio-msg p,.tio-end p{color:#c9d0dc;font-size:15px;margin-bottom:20px}
  .tio-btns{display:flex;flex-direction:column;gap:10px;align-items:center}
  html.tio-open-html #nav{visibility:hidden}`;
  document.head.appendChild(css);
})();
