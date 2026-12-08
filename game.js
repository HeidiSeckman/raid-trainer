const canvas = document.getElementById("arena");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("start-btn");
let audioCtx = null;

const MODES = {
  normal: { hp: 850, spawnRate: 2.2, zoneTime: 2.1, castTime: 3.2, dmg: 22 },
  heroic: { hp: 1100, spawnRate: 1.75, zoneTime: 1.85, castTime: 2.7, dmg: 30 },
  mythic: { hp: 1450, spawnRate: 1.25, zoneTime: 1.55, castTime: 2.2, dmg: 38 }
};

const state = {
  diff: "heroic", running: false, lastTime: 0, elapsed: 0,
  bossHp: 1100, bossMax: 1100, dmgDealt: 0, dmgTaken: 0,
  interrupts: 0, reactTimes: [], castTimer: 0, castMax: 2.7, casting: false,
  spawnTimer: 0, castCooldown: 4.5,
  player: { x: 380, y: 260, r: 14, speed: 290, hp: 100, maxHp: 100, shield: 0 },
  gcd: 0, cd2: 0, cd3: 0, zones: [], effects: [], keys: {}
};

function playTone(freq, endFreq, dur, type = "sine", vol = 0.08) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + dur);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + dur);
}

document.querySelectorAll(".diff-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".diff-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    state.diff = btn.dataset.diff;
    document.getElementById("diff-badge").textContent = state.diff.toUpperCase();
  });
});

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  state.keys[k] = true;
  if (!state.running) return;
  if (k === "1") castStrike();
  if (k === "2") castInterrupt();
  if (k === "3") castShield();
});
window.addEventListener("keyup", e => { state.keys[e.key.toLowerCase()] = false; });

function castStrike() {
  if (state.gcd > 0) return;
  state.gcd = 1.5;
  const hit = 65;
  state.bossHp = Math.max(0, state.bossHp - hit);
  state.dmgDealt += hit;
  state.effects.push({ type: "beam", t: 0.45, max: 0.45 });
  playTone(720, 220, 0.16, "sawtooth", 0.06);
}

function castInterrupt() {
  if (state.cd2 > 0) return;
  state.cd2 = 10;
  if (state.casting) {
    state.casting = false;
    state.interrupts++;
    state.reactTimes.push(Math.round(state.castTimer * 1000));
    state.bossHp = Math.max(0, state.bossHp - 115);
    state.dmgDealt += 115;
    state.effects.push({ type: "ring", x: 380, y: 42, t: 0.70, max: 0.70 });
    playTone(520, 1040, 0.22, "triangle", 0.1);
  }
}

function castShield() {
  if (state.cd3 > 0) return;
  state.cd3 = 14;
  state.player.shield = 4.0;
  playTone(260, 480, 0.25, "sine", 0.09);
}
function endMatch(won) {
  state.running = false;
  overlay.style.display = "flex";
  document.getElementById("overlay-title").textContent = won ? `${state.diff.toUpperCase()} CLEARED!` : "RAID WIPED";
  document.getElementById("overlay-sub").textContent = "Combat Telemetry & Reaction Breakdown:";
  const dps = Math.round(state.dmgDealt / Math.max(1, state.elapsed));
  const avgReact = state.reactTimes.length
    ? Math.round(state.reactTimes.reduce((a, b) => a + b, 0) / state.reactTimes.length) + "ms"
    : "N/A";
  const box = document.getElementById("stats-box");
  box.style.display = "block";
  box.innerHTML = `Time: <strong>${state.elapsed.toFixed(1)}s</strong> • Avg DPS: <strong>${dps}</strong><br>` +
    `Interrupts: <strong>${state.interrupts}</strong> (Avg Reaction: <strong>${avgReact}</strong>) • Damage Taken: <strong>${state.dmgTaken}</strong>`;
  startBtn.textContent = "PULL AGAIN";
  playTone(won ? 440 : 180, won ? 880 : 75, 0.4, "triangle", 0.1);
}

function update(dt) {
  const cfg = MODES[state.diff];
  state.elapsed += dt;
  state.gcd = Math.max(0, state.gcd - dt);
  state.cd2 = Math.max(0, state.cd2 - dt);
  state.cd3 = Math.max(0, state.cd3 - dt);
  state.player.shield = Math.max(0, state.player.shield - dt);

  let dx = 0, dy = 0;
  if (state.keys["w"] || state.keys["arrowup"]) dy -= 1;
  if (state.keys["s"] || state.keys["arrowdown"]) dy += 1;
  if (state.keys["a"] || state.keys["arrowleft"]) dx -= 1;
  if (state.keys["d"] || state.keys["arrowright"]) dx += 1;
  if (dx && dy) { dx *= 0.707; dy *= 0.707; }
  state.player.x = Math.max(20, Math.min(740, state.player.x + dx * state.player.speed * dt));
  state.player.y = Math.max(70, Math.min(400, state.player.y + dy * state.player.speed * dt));

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = Math.max(0.7, cfg.spawnRate - state.elapsed * 0.012);
    state.zones.push({ x: 50 + Math.random() * 660, y: 85 + Math.random() * 295, r: 56, t: 0, max: cfg.zoneTime });
  }

  for (let i = state.zones.length - 1; i >= 0; i--) {
    const z = state.zones[i]; z.t += dt;
    if (z.t >= z.max) {
      if (Math.hypot(state.player.x - z.x, state.player.y - z.y) < z.r + state.player.r) {
        const hit = state.player.shield > 0 ? Math.round(cfg.dmg * 0.35) : cfg.dmg;
        state.player.hp = Math.max(0, state.player.hp - hit);
        state.dmgTaken += hit;
        playTone(140, 65, 0.18, "sawtooth", 0.08);
      }
      state.zones.splice(i, 1);
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].t -= dt;
    if (state.effects[i].t <= 0) state.effects.splice(i, 1);
  }

  if (!state.casting) {
    state.castCooldown -= dt;
    if (state.castCooldown <= 0) {
      state.casting = true; state.castTimer = 0; state.castMax = cfg.castTime; state.castCooldown = 6.0;
      playTone(300, 580, 0.22, "sine", 0.07);
    }
  } else {
    state.castTimer += dt;
    if (state.castTimer >= state.castMax) {
      state.casting = false;
      const hit = state.player.shield > 0 ? 15 : 42;
      state.player.hp = Math.max(0, state.player.hp - hit);
      state.dmgTaken += hit;
      playTone(120, 50, 0.28, "sawtooth", 0.1);
    }
  }

  if (state.player.hp <= 0) endMatch(false);
  else if (state.bossHp <= 0) endMatch(true);
}

function drawAndHud(dt) {
  ctx.fillStyle = "#070A12"; ctx.fillRect(0, 0, 760, 420);
  ctx.beginPath(); ctx.arc(380, 42, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#DC2626"; ctx.fill();
  ctx.strokeStyle = "#F8B700"; ctx.lineWidth = 2.5; ctx.stroke();

  state.zones.forEach(z => {
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(220, 38, 38, 0.16)"; ctx.fill();
    ctx.strokeStyle = "#EF4444"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (z.t / z.max), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(248, 183, 0, 0.28)"; ctx.fill();
  });

  state.effects.forEach(ef => {
    const alpha = Math.max(0, ef.t / ef.max);
    ctx.save(); ctx.globalAlpha = alpha;
    if (ef.type === "beam") {
      ctx.beginPath(); ctx.moveTo(state.player.x, state.player.y); ctx.lineTo(380, 42);
      ctx.strokeStyle = "#00AEFF"; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 4; ctx.stroke();
    } else if (ef.type === "ring") {
      ctx.beginPath(); ctx.arc(ef.x, ef.y, (ef.max - ef.t) * 240 + 24, 0, Math.PI * 2);
      ctx.strokeStyle = "#F8B700"; ctx.lineWidth = 6; ctx.stroke();
    }
    ctx.restore();
  });

  ctx.beginPath(); ctx.arc(state.player.x, state.player.y, state.player.r, 0, Math.PI * 2);
  ctx.fillStyle = "#00AEFF"; ctx.fill();
  if (state.player.shield > 0) { ctx.strokeStyle = "#F8B700"; ctx.lineWidth = 3; ctx.stroke(); }

  document.getElementById("fps-val").textContent = Math.round(1 / Math.max(0.001, dt));
  document.getElementById("ms-val").textContent = (dt * 1000).toFixed(1) + "ms";
  document.getElementById("dps-val").textContent = Math.round(state.dmgDealt / Math.max(0.5, state.elapsed));
  document.getElementById("time-val").textContent = state.elapsed.toFixed(1) + "s";
  const bPct = Math.ceil((state.bossHp / state.bossMax) * 100);
  document.getElementById("boss-hp-text").textContent = bPct + "%";
  document.getElementById("boss-hp-fill").style.width = bPct + "%";
  document.getElementById("player-hp-text").textContent = `${state.player.hp} / ${state.player.maxHp}`;
  document.getElementById("player-hp-fill").style.width = state.player.hp + "%";
  const castWrap = document.getElementById("cast-wrap");
  castWrap.style.display = state.casting ? "flex" : "none";
  if (state.casting) document.getElementById("cast-fill").style.width = ((state.castTimer / state.castMax) * 100) + "%";
  setCd("ab-1", "cd-1", state.gcd); setCd("ab-2", "cd-2", state.cd2); setCd("ab-3", "cd-3", state.cd3);
}

function setCd(boxId, textId, val) {
  document.getElementById(boxId).classList.toggle("on-cd", val > 0);
  document.getElementById(textId).textContent = val > 0 ? val.toFixed(1) + "s" : "READY";
}

function loop(now) {
  if (!state.running) return;
  const dt = Math.min(0.05, (now - state.lastTime) / 1000);
  state.lastTime = now;
  update(dt); drawAndHud(dt);
  requestAnimationFrame(loop);
}

startBtn.addEventListener("click", () => {
  const cfg = MODES[state.diff];
  Object.assign(state, {
    running: true, lastTime: performance.now(), elapsed: 0,
    bossHp: cfg.hp, bossMax: cfg.hp, dmgDealt: 0, dmgTaken: 0,
    interrupts: 0, reactTimes: [], casting: false, castTimer: 0, castCooldown: 4, spawnTimer: 0.5,
    gcd: 0, cd2: 0, cd3: 0, zones: [], effects: []
  });
  Object.assign(state.player, { x: 380, y: 260, hp: 100, shield: 0 });
  document.getElementById("stats-box").style.display = "none";
  overlay.style.display = "none";
  requestAnimationFrame(loop);
});
