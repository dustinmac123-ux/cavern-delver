# Cavern Delver

A 16-bit SNES-style Spelunky-inspired roguelike platformer built with TypeScript, Vite, and HTML5 Canvas.

**Play Live:** https://dustinmac123-ux.github.io/cavern-delver/

## Features
- **Semi-Procedural Spelunky Level Generation**: 6×5 room grid with guaranteed solution paths, 4×3 micro-chunks, 2×1 Grand Halls, 2×2 Cathedral Caverns, Snake Pits, Shops, Golden Idols + Rolling Boulders, Kali Altars, Locked Chests + Udjat Eye, and buried gems.
- **4 Biomes + Boss**: The Mines (1-1..1-4), The Jungle (2-1..2-4), Ice Caves (3-1..3-4), The Temple (4-1..4-4), and **Olmec's Lair**.
- **16-Bit SNES Pixel Art & Audio**: 4-bit autotiled terrain, multi-layer parallax caverns, dynamic torch lighting, and procedural Web Audio SFX.
- **Keyboard, Gamepad (Steam Deck), & Phone Touch / PWA Support**: Automatically shows an ergonomic multi-touch virtual gamepad (sliding D-pad, Jump/Whip/Bomb/Rope diamond, Door/Buy button, toggleable Sprint lock) on mobile devices, with portrait handheld & landscape fullscreen layouts and Add-to-Home-Screen PWA manifest.

## Controls
| Action | Keyboard | Gamepad |
| :--- | :--- | :--- |
| Move / Climb / Look | `Arrow Keys` / `WASD` | D-Pad / Left Stick |
| Jump / Vault / Glide | `Z` / `Space` / `K` | `A` |
| Whip / Throw / Use Tool | `X` / `J` | `X` |
| Pick Up (Items & Stunned Enemies) | `Down + X` | `Down + X` |
| Bomb | `C` / `L` | `B` / `RB` |
| Rope (`Down + Rope` drops down) | `V` / `I` / `U` | `Y` / `LB` |
| Sprint | `Shift` | `LT` / `RT` |
| Enter Door / Buy / Open Chest | `E` / `Up` / `Enter` | `Up` / `Select` |
| Drop Held Tool | `Down + E` | `Down + Select` |
| Pause / Mute / New Seed | `Esc` / `M` / `R` | `Start` |
