# STEEL VIPER — Run & Gun Arcade

A retro 2D Contra-inspired run-and-gun arcade game built with HTML5 Canvas, procedural pixel art, and Web Audio chiptune music/SFX. Zero external dependencies or build steps required.

## Features
- **3 Full Stages & Multi-Part Bosses**
  - **Stage 1: Jungle Bridge** — Sunset parallax jungle, waterfalls, river wading, exploding suspension bridges, and the **Iron Gate Wall** boss.
  - **Stage 2: Red Steel Base** — Stormy steel fortress, searchlights, elevated catwalks, and the **Omega Core** reactor boss.
  - **Stage 3: Xeno Lair** — Alien hive cavern, hovering bio-drones, and the **Xeno Heart** final boss.
- **1P Solo & Local 2P Co-Op** — Toggle directly on the Title screen (`Tab` or click).
- **Stage Select** — Jump into Stage `1`, `2`, or `3` directly from the Title screen.
- **Classic Arsenal** — Machine Gun (`M`), 5-way Spread Gun (`S`), piercing Laser (`L`), spiraling Fireball (`F`), Rapid upgrade (`R`), and Shield Barrier (`B`).
- **Arcade Extras** — Checkpoints, kill combo multiplier, CRT scanline toggle, persistent high score, mobile touch controls, and the classic Konami Code (`↑ ↑ ↓ ↓ ← → ← → B A`) for 30 lives.

## Controls
### 1P Solo
- **Move / Aim:** `WASD` or `Arrow Keys`
- **Jump:** `Space` / `Z` / `K`
- **Drop Through Platform:** `S` (or `↓`) + `Jump`
- **Fire:** `J` / `X` / `F` / Left Click
- **Aim Lock:** `Shift` / `L`
- **Pause / Mute / CRT:** `P` (or `Esc`) / `M` / `C`

### 2P Co-Op
- **P1:** `WASD` + `Space` (jump) + `F` (fire) + `Left Shift`/`Q` (aim lock)
- **P2:** `Arrow Keys` + `K`/`Numpad 0` (jump) + `L`/`Numpad 1`/`/` (fire) + `Right Shift` (aim lock)

## Play Locally
Open `index.html` in a browser or serve the folder statically:

```bash
python -m http.server 8765
```
