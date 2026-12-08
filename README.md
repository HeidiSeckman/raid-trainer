# ⚔️ Raid Mechanics & Cooldown Trainer

A 60 FPS browser-playable MMO raid encounter and cooldown simulator built with HTML5 Canvas, CSS3, and vanilla JavaScript. Designed to demonstrate real-time delta-time game loops, Global Cooldown (GCD) state management, boss cast-bar interrupts, and telegraphed AoE collision detection.

🎮 **Play Live:** [heidiseckman.github.io/raid-trainer](https://github.io](https://heidiseckman.github.io/raid-trainer/)

---

## Key Engineering Features
* **60 FPS Delta-Time Loop:** Clamped `requestAnimationFrame` update cycle (`dt <= 0.05s`) with live FPS and millisecond frame-time telemetry.
* **MMO Combat State Machine:** Enforces a **1.5s Global Cooldown (GCD)** on primary damage abilities alongside off-GCD interrupt and defensive cooldown timers.
* **Telegraphed Boss AI & AoE Collision:** Dynamic hazard spawning with radial charge-up indicators, circle-to-circle distance checks, and interruptible boss cast bars.
* **Arcane Midnight HUD:** Zero-dependency UI featuring live boss health/cast bars, player mitigation frames, and real-time ability cooldown readouts.

---

## Controls & Mechanics
* **Move:** `W A S D` or `Arrow Keys` (normalized diagonal movement vector)
* **`[1]` Arcane Strike:** Deals instant damage to the boss (`1.5s GCD`)
* **`[2]` Counterspell:** Interrupts *Void Cataclysm* and deals bonus interrupt damage (`10s CD`, off-GCD)
* **`[3]` Aegis Shield:** Reduces incoming raid and void-zone damage for 4.0 seconds (`14s CD`, off-GCD)

---

## Tech Stack
* **Languages:** JavaScript (ES6+), HTML5 Canvas, CSS3
* **Hosting:** GitHub Pages
