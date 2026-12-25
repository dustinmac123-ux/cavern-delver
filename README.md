# Cavern Delver

A 16-bit SNES-style Spelunky-inspired roguelike platformer built with TypeScript, Vite, and HTML5 Canvas.

## Playable Links
| Edition | Play Live | Notes |
| :--- | :--- | :--- |
| **Desktop / Browser Version** | https://dustinmac123-ux.github.io/cavern-delver/ | Keyboard + Gamepad (Steam Deck) |
| **Mobile / Phone Version (PWA)** | https://dustinmac123-ux.github.io/cavern-delver/mobile/ | Dedicated Touch Gamepad, Portrait & Landscape modes, Add-to-Home-Screen PWA |

## Repository Structure
- `src/` — Core TypeScript game engine, 4×4/6×5 semi-procedural generator, SNES pixel-art renderer, and `src/engine/TouchControls.ts`
- `docs/` — Published **Desktop / Browser** build (`https://dustinmac123-ux.github.io/cavern-delver/`)
- `docs/mobile/` — Published **Mobile / Phone** build (`https://dustinmac123-ux.github.io/cavern-delver/mobile/`)

## Features
- **Semi-Procedural Spelunky Level Generation**: 6×5 room grid with guaranteed solution paths, 4×3 micro-chunks, 2×1 Grand Halls, 2×2 Cathedral Caverns, Snake Pits, Shops, Golden Idols + Rolling Boulders, Kali Altars, Locked Chests + Udjat Eye, pre-hung ropes, and buried gems.
- **4 Biomes + Boss**: The Mines (1-1..1-4), The Jungle (2-1..2-4), Ice Caves (3-1..3-4), The Temple (4-1..4-4), and **Olmec's Lair**.
- **16-Bit SNES Pixel Art & Audio**: 4-bit autotiled terrain, multi-layer parallax caverns, dynamic torch lighting, and procedural Web Audio SFX.

## Controls
| Action | Keyboard | Gamepad | Phone Touch |
| :--- | :--- | :--- | :--- |
| Move / Climb / Look | `Arrow Keys` / `WASD` | D-Pad / Left Stick | Sliding Left D-Pad |
| Jump / Vault / Glide | `Z` / `Space` / `K` | `A` | `JUMP` |
| Whip / Throw / Use Tool | `X` / `J` | `X` | `WHIP` |
| Pick Up (Items & Stunned Enemies) | `Down + X` | `Down + X` | `Down + WHIP` |
| Bomb | `C` / `L` | `B` / `RB` | `BOMB` |
| Rope (`Down + Rope` drops down) | `V` / `I` / `U` | `Y` / `LB` | `ROPE` |
| Sprint | `Shift` | `LT` / `RT` | `RUN` (toggle lock) |
| Enter Door / Buy / Open Chest | `E` / `Up` / `Enter` | `Up` / `Select` | `DOOR / BUY` |
| Drop Held Tool | `Down + E` | `Down + Select` | `Down + DOOR` |
| Pause / Mute / New Seed | `Esc` / `M` / `R` | `Start` | `PAUSE` / `NEW` |
