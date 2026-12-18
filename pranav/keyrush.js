/* "Key Rush": Pranav's first-page game. Pranav (his real face as a bobblehead on a little suited body) slides along
   the bottom of a Dubai skyline catching what falls: keys and SOLD signs earn commission, karak chai makes him fast,
   ghost clients and lowball offers cost a phone (life). Five catches in a row = BIG HEAD MODE (huge head, wider catch).
   45 seconds or 3 phones. Opened by any [data-keyrush] button. Mouse, finger drag or arrow keys. */
(() => {
  const KEY = "pranav-keyrush-best";
  let best = 0; try { best = +localStorage.getItem(KEY) || 0; } catch (_) {}
  const face = new Image(); face.src = "/avatar.jpg";
  const GOLD = "#d8b46a", GOLD2 = "#f3dca4";
  const GOOD = [
    { e: "🔑", v: 50, say: ["Keys handed! 🔑", "Another happy owner!", "Deal!"], w: 6 },
    { sold: true, v: 150, say: ["SOLD! 🎉", "Exclusive mandate!", "Top 1% energy!"], w: 2 },
    { e: "☕", chai: true, v: 0, say: ["Karak time ☕", "Turbo Pranav!"], w: 1 },
  ];
  const BAD = [
    { e: "👻", ghost: true, say: ["Seen. No reply 😭", "Ghosted again…"], w: 3 },
    { lowball: true, say: ["50% off?! No way 😤", "Lowball alert!"], w: 2 },
  ];
  const pick = l => { let t = l.reduce((a, b) => a + b.w, 0), r = Math.random() * t; for (const x of l) if ((r -= x.w) < 0) return x; return l[0]; };

  let ov, cv, ctx, W, H, dpr, raf = 0, state = "idle";
  let px, pv, target, keys, items, pops, score, lives, streak, big, chai, timeLeft, last, spawnT, bubble, bob, squash, hitFlash, sky;

  function css() {
    if (document.getElementById("kr-css")) return;
    const s = document.createElement("style"); s.id = "kr-css";
    s.textContent = `
.kr{position:fixed;inset:0;z-index:300;background:#070b14;touch-action:none;opacity:0;transition:opacity .25s}
.kr.on{opacity:1}.kr canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.kr-hud{position:absolute;left:0;right:0;top:0;display:flex;gap:10px;align-items:center;padding:calc(12px + env(safe-area-inset-top)) 14px 0;pointer-events:none;font-family:"Space Grotesk",sans-serif;color:#fff}
.kr-hud div{background:rgba(5,7,12,.55);border:1px solid rgba(216,180,106,.35);border-radius:12px;padding:6px 12px;backdrop-filter:blur(6px)}
.kr-hud small{display:block;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.6)}
.kr-hud b{font-size:17px;color:${GOLD2}}
.kr-x{margin-left:auto;pointer-events:auto;width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(5,7,12,.6);color:#fff;font-size:22px;cursor:pointer}
.kr-msg{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font-family:"Space Grotesk",sans-serif;color:#fff;background:radial-gradient(ellipse at center,rgba(5,7,12,.55),rgba(5,7,12,.85))}
.kr-msg[hidden]{display:none}
.kr-card{max-width:420px}
.kr-card img{width:96px;height:96px;border-radius:50%;border:3px solid ${GOLD};object-fit:cover;animation:krb 1.2s ease-in-out infinite alternate}
@keyframes krb{from{transform:rotate(-8deg) scale(1)}to{transform:rotate(8deg) scale(1.06)}}
.kr-card h3{font-size:34px;margin:14px 0 6px}.kr-card h3 span{color:${GOLD2}}
.kr-card p{color:rgba(255,255,255,.75);font-size:15px;line-height:1.5;margin:0 0 6px}
.kr-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;margin:14px 0 18px;font-size:13px;color:rgba(255,255,255,.8)}
.kr-btn{display:inline-block;margin:6px;padding:13px 22px;border-radius:999px;border:0;background:linear-gradient(140deg,${GOLD2},${GOLD});color:#1a1205;font:700 15px "Space Grotesk",sans-serif;cursor:pointer;text-decoration:none}
.kr-btn.ghost{background:none;border:1px solid rgba(255,255,255,.35);color:#fff}
.kr-open{display:inline-flex;align-items:center;gap:10px;margin-top:18px;padding:6px 16px 6px 6px;border-radius:999px;border:1px solid rgba(216,180,106,.55);background:rgba(5,7,12,.45);backdrop-filter:blur(8px);color:#fff;font:600 13.5px "Space Grotesk",sans-serif;cursor:pointer;transition:transform .25s,border-color .25s}
.kr-open img{width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid ${GOLD};animation:krb 1.4s ease-in-out infinite alternate}
.kr-open b{color:${GOLD2}}
.kr-open:hover{transform:translateY(-2px);border-color:${GOLD2}}
html.kr-lock,html.kr-lock body{overflow:hidden!important}
@media(prefers-reduced-motion:reduce){.kr-open img,.kr-card img{animation:none}}`;
    document.head.appendChild(s);
  }

  function build() {
    css();
    ov = document.createElement("div"); ov.className = "kr"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Key Rush, a game with Pranav"); ov.tabIndex = -1;
    ov.innerHTML = `<canvas></canvas>
      <div class="kr-hud"><div><small>Commission</small><b id="krS">AED 0</b></div><div><small>Time</small><b id="krT">45</b></div><div><small>Phones</small><b id="krL">📱📱📱</b></div><button type="button" class="kr-x" aria-label="Close">×</button></div>
      <div class="kr-msg" id="krMsg"><div class="kr-card">
        <img src="/avatar.jpg" alt="Pranav">
        <h3>Key <span>Rush</span></h3>
        <p>Slide Pranav left and right. Catch the deals, dodge the time-wasters.</p>
        <div class="kr-legend"><span>🔑 Keys +50K</span><span>🪧 SOLD +150K</span><span>☕ Karak = turbo</span><span>👻 Ghost client −📱</span><span>📉 Lowball −📱</span></div>
        <p style="font-size:13px">5 in a row = <b style="color:${GOLD2}">BIG HEAD MODE</b> 😎</p>
        <button type="button" class="kr-btn" id="krGo">Play</button>
        <p style="font-size:12px;margin-top:8px">Best: <b id="krBest">AED ${fmt(best)}</b></p>
      </div></div>`;
    document.body.appendChild(ov);
    cv = ov.querySelector("canvas"); ctx = cv.getContext("2d");
    ov.querySelector(".kr-x").onclick = close;
    ov.querySelector("#krGo").onclick = start;
    const move = x => { target = x; };
    ov.addEventListener("pointerdown", e => { if (state === "play") move(e.clientX); });
    ov.addEventListener("pointermove", e => { if (state === "play") move(e.clientX); });
    ["wheel", "touchstart", "touchmove"].forEach(t => ov.addEventListener(t, e => e.stopPropagation(), { passive: true }));
    addEventListener("keydown", e => {
      if (!ov.classList.contains("on")) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowLeft") keys.l = true; if (e.key === "ArrowRight") keys.r = true;
      if ((e.key === " " || e.key === "Enter") && state !== "play") { e.preventDefault(); start(); }
      e.stopPropagation();
    }, true);
    addEventListener("keyup", e => { if (e.key === "ArrowLeft") keys.l = false; if (e.key === "ArrowRight") keys.r = false; });
    addEventListener("resize", size);
  }
  function fmt(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 1 : 2).replace(/\.?0+$/, "") + "M" : n + "K"; }
  function size() {
    if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky = Array.from({ length: Math.ceil(W / 34) + 2 }, (_, i) => ({ x: i * 34, h: 60 + Math.random() * (H * .32), w: 22 + Math.random() * 16, lit: Math.random() }));
    // a Burj in the middle
    sky.push({ x: W * .5 - 9, h: H * .62, w: 18, burj: true });
  }
  function open() {
    if (!ov) build(); size(); keys = { l: false, r: false };
    ov.hidden = false; requestAnimationFrame(() => ov.classList.add("on")); document.documentElement.classList.add("kr-lock");
    ov.querySelector("#krMsg").hidden = false; state = "idle"; px = W / 2; target = px; items = []; pops = []; idle(); ov.focus();
  }
  function close() { state = "idle"; cancelAnimationFrame(raf); if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("kr-lock"); setTimeout(() => ov.hidden = true, 250); }
  function start() {
    ov.querySelector("#krMsg").hidden = true;
    px = W / 2; pv = 0; target = px; items = []; pops = []; score = 0; lives = 3; streak = 0; big = 0; chai = 0; timeLeft = 45; spawnT = 0;
    bubble = { t: "Let's close some deals!", life: 1.8 }; bob = 0; squash = 0; hitFlash = 0; last = performance.now(); state = "play"; hud();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function idle() { cancelAnimationFrame(raf); const f = t => { if (state !== "idle" || ov.hidden) return; bob = t / 1000; draw(0); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); bubble = { t: "Ready when you are!", life: 99 }; }
  function hud() {
    ov.querySelector("#krS").textContent = "AED " + fmt(score);
    ov.querySelector("#krT").textContent = Math.ceil(timeLeft);
    ov.querySelector("#krL").textContent = "📱".repeat(Math.max(0, lives)) || "—";
  }
  const headR = () => Math.min(W, H) * (W < 600 ? .085 : .06) * (big > 0 ? 1.75 : 1);
  function spawn() {
    const bad = Math.random() < Math.min(.42, .24 + (45 - timeLeft) * .005);
    const k = bad ? pick(BAD) : pick(GOOD);
    const sp = (H * .28 + Math.random() * H * .14) * (1 + (45 - timeLeft) / 60);
    items.push({ k, bad, x: 30 + Math.random() * (W - 60), y: -40, vy: sp, rot: Math.random() * 6, vr: (Math.random() - .5) * 3, s: W < 600 ? 34 : 40 });
  }
  function say(list) { bubble = { t: list[Math.floor(Math.random() * list.length)], life: 1.4 }; }
  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (state !== "play") return;
    timeLeft -= dt; big = Math.max(0, big - dt); chai = Math.max(0, chai - dt); hitFlash = Math.max(0, hitFlash - dt); squash *= Math.pow(.02, dt);
    if (bubble) { bubble.life -= dt; if (bubble.life <= 0) bubble = null; }
    // movement: follow the finger/mouse, or arrow keys
    const spd = (chai > 0 ? 1.9 : 1) * W * 1.25;
    if (keys.l) target = px - spd * .12; if (keys.r) target = px + spd * .12;
    const want = Math.max(20, Math.min(W - 20, target)), d = want - px;
    pv = Math.max(-spd, Math.min(spd, d * 14)); px += pv * dt; bob += dt * (3 + Math.abs(pv) / 200);
    // spawn
    spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = Math.max(.32, .8 - (45 - timeLeft) * .01) * (Math.random() * .6 + .7); }
    const R = headR(), hy = H - Math.max(90, H * .15) - R * .2;
    for (const it of items) {
      it.y += it.vy * dt; it.rot += it.vr * dt;
      if (!it.done && Math.hypot(it.x - px, it.y - hy) < R + it.s * .45) {
        it.done = true;
        if (it.bad) { lives--; streak = 0; big = 0; squash = 1; hitFlash = .35; say(it.k.say); pops.push({ x: it.x, y: it.y, t: "−📱", c: "#ff6b6b", life: 1 }); navigator.vibrate && navigator.vibrate(80); }
        else if (it.k.chai) { chai = 4; say(it.k.say); pops.push({ x: it.x, y: it.y, t: "TURBO", c: "#7fe3ff", life: 1 }); }
        else {
          const mult = big > 0 ? 2 : 1, v = it.k.v * mult; score += v; streak++;
          pops.push({ x: it.x, y: it.y, t: "+" + fmt(v), c: GOLD2, life: 1 });
          if (streak === 5) { big = 6; bubble = { t: "BIG HEAD MODE 😎", life: 1.8 }; } else if (Math.random() < .45) say(it.k.say);
        }
        hud();
      }
    }
    items = items.filter(it => !it.done && it.y < H + 60);
    pops.forEach(p => { p.y -= 50 * dt; p.life -= dt; }); pops = pops.filter(p => p.life > 0);
    if (Math.ceil(timeLeft) !== +ov.querySelector("#krT").textContent) hud();
    draw(dt);
    if (lives <= 0 || timeLeft <= 0) return end();
    raf = requestAnimationFrame(loop);
  }
  function end() {
    state = "over"; const nb = score > best; if (nb) { best = score; try { localStorage.setItem(KEY, best); } catch (_) {} }
    const m = ov.querySelector("#krMsg"); m.hidden = false;
    const line = score >= 2000 ? "Top 1% material. Pranav wants you on the team." : score >= 800 ? "Solid closer! Karak's on Pranav." : score > 0 ? "Not bad, but the ghosts got you." : "Ghosted by everyone… happens to the best 👻";
    m.querySelector(".kr-card").innerHTML = `<img src="/avatar.jpg" alt="Pranav">
      <h3>${lives <= 0 ? "Out of phones!" : "Time!"}</h3>
      <p>You closed <b style="color:${GOLD2}">AED ${fmt(score)}</b> in commission${nb ? " · new best! 🏆" : ""}.</p>
      <p>${line}</p>
      <p style="font-size:13px;margin-top:10px">Pranav has closed AED 1B+ for real.</p>
      <button type="button" class="kr-btn" id="krGo">Play again</button>
      <a href="#contact" class="kr-btn ghost" id="krReal">Close a real deal →</a>`;
    m.querySelector("#krGo").onclick = start;
    m.querySelector("#krReal").onclick = () => close();
  }
  function draw(dt) {
    const g = ctx; g.clearRect(0, 0, W, H);
    // sky: dusk gradient
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#0b1633"); gr.addColorStop(.55, "#3a2a4f"); gr.addColorStop(1, "#d8875a");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // skyline
    const base = H - Math.max(70, H * .11);
    g.fillStyle = "rgba(10,12,24,.85)";
    for (const b of sky) {
      if (b.burj) { g.beginPath(); g.moveTo(b.x, base); g.lineTo(b.x + b.w * .2, base - b.h * .55); g.lineTo(b.x + b.w * .4, base - b.h * .85); g.lineTo(b.x + b.w * .5, base - b.h); g.lineTo(b.x + b.w * .6, base - b.h * .85); g.lineTo(b.x + b.w * .8, base - b.h * .55); g.lineTo(b.x + b.w, base); g.fill(); continue; }
      g.fillRect(b.x, base - b.h, b.w, b.h);
      g.fillStyle = "rgba(243,220,164,.35)"; for (let y = base - b.h + 8; y < base - 6; y += 12) if (((y * 7 + b.x) % 5) < b.lit * 4) g.fillRect(b.x + 5, y, 4, 4);
      g.fillStyle = "rgba(10,12,24,.85)";
    }
    g.fillStyle = "#0a0c18"; g.fillRect(0, base, W, H - base);
    if (hitFlash > 0) { g.fillStyle = `rgba(255,80,80,${hitFlash * .6})`; g.fillRect(0, 0, W, H); }
    // falling things
    for (const it of items) {
      g.save(); g.translate(it.x, it.y); g.rotate(it.rot * .3);
      if (it.k.sold) {
        g.fillStyle = "#c8102e"; g.fillRect(-it.s * .7, -it.s * .38, it.s * 1.4, it.s * .76);
        g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(-it.s * .64, -it.s * .32, it.s * 1.28, it.s * .64);
        g.fillStyle = "#fff"; g.font = `800 ${it.s * .36}px "Space Grotesk",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("SOLD", 0, 1);
      } else if (it.k.lowball) {
        g.fillStyle = "#f4f1ea"; g.fillRect(-it.s * .45, -it.s * .55, it.s * .9, it.s * 1.1);
        g.fillStyle = "#c8102e"; g.font = `800 ${it.s * .34}px "Space Grotesk",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("-50%", 0, -it.s * .12);
        g.fillStyle = "#333"; g.font = `600 ${it.s * .16}px sans-serif`; g.fillText("OFFER", 0, it.s * .22);
      } else {
        g.font = `${it.s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(it.k.e, 0, 0);
      }
      g.restore();
    }
    // Pranav: little suited body + big bobbling real face
    const R = headR(), hy = H - Math.max(90, H * .15) - R * .2, tilt = Math.max(-.35, Math.min(.35, (pv || 0) / 1400)) + Math.sin(bob * 2) * .06;
    const bodyY = hy + R * .82;
    g.save(); g.translate(px, bodyY);
    // legs running
    const leg = Math.sin(bob * 6) * (Math.abs(pv || 0) > 30 ? 10 : 2);
    g.strokeStyle = "#1b2233"; g.lineWidth = Math.max(6, R * .16); g.lineCap = "round";
    g.beginPath(); g.moveTo(-R * .18, R * .55); g.lineTo(-R * .22 + leg, R * 1.05); g.moveTo(R * .18, R * .55); g.lineTo(R * .22 - leg, R * 1.05); g.stroke();
    // suit
    g.fillStyle = "#3b4256"; g.beginPath(); g.ellipse(0, R * .25, R * .5, R * .45, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-R * .12, -R * .15); g.lineTo(0, R * .25); g.lineTo(R * .12, -R * .15); g.fill();
    g.fillStyle = GOLD; g.fillRect(-R * .04, -R * .05, R * .08, R * .3);
    // phone in hand
    g.fillStyle = "#111"; g.save(); g.translate(R * .52, R * .05); g.rotate(-.3 + Math.sin(bob * 3) * .2); g.fillRect(-R * .08, -R * .16, R * .16, R * .3); g.restore();
    g.restore();
    // head (spring wobble + squash when hit)
    g.save(); g.translate(px, hy); g.rotate(tilt); g.scale(1 + squash * .25, 1 - squash * .3);
    if (chai > 0) { g.shadowColor = "#7fe3ff"; g.shadowBlur = 24; }
    if (big > 0) { g.shadowColor = GOLD2; g.shadowBlur = 30; }
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fillStyle = "#e9c9a6"; g.fill(); g.shadowBlur = 0;
    g.save(); g.clip();
    if (face.complete && face.naturalWidth) { const s = R * 2.6; g.drawImage(face, 56, 30, 144, 144, -s / 2, -s / 2 - R * .05, s, s); }
    g.restore();
    g.lineWidth = Math.max(3, R * .08); g.strokeStyle = big > 0 ? GOLD2 : GOLD; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    if (big > 0) { g.font = `${R * .5}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = "center"; g.fillText("😎", 0, -R * .05); }
    g.restore();
    // speech bubble
    if (bubble) {
      g.font = `700 ${W < 600 ? 14 : 16}px "Space Grotesk",sans-serif`; const tw = g.measureText(bubble.t).width + 22, bx = Math.max(8, Math.min(W - tw - 8, px - tw / 2)), by = hy - R - 52;
      g.globalAlpha = Math.min(1, (bubble.life || 1) * 3);
      g.fillStyle = "#fff"; round(g, bx, by, tw, 34, 17); g.fill();
      g.beginPath(); g.moveTo(px - 7, by + 33); g.lineTo(px, by + 44); g.lineTo(px + 7, by + 33); g.fill();
      g.fillStyle = "#11151d"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(bubble.t, bx + 11, by + 17); g.globalAlpha = 1;
    }
    // pops
    for (const p of pops) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.c; g.font = `800 ${W < 600 ? 18 : 22}px "Space Grotesk",sans-serif`; g.textAlign = "center"; g.fillText(p.t, p.x, p.y); }
    g.globalAlpha = 1;
    if (big > 0 && state === "play") { g.fillStyle = GOLD2; g.font = `800 ${W < 600 ? 15 : 18}px "Space Grotesk",sans-serif`; g.textAlign = "center"; g.fillText(`BIG HEAD MODE · x2 · ${Math.ceil(big)}s`, W / 2, Math.max(96, H * .14)); }
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  css();
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-keyrush]"); if (b) { e.preventDefault(); open(); } });
  window.PRANAV_KEYRUSH = { open, close };
})();
