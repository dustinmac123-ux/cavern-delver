import { BiomeId, TILE_SIZE } from '../engine/Constants';
import { TileAtlas } from './TileAtlas';

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  color?: string;
}

const tileAtlas = new TileAtlas();

// Helper for crisp 1px SNES outlined rectangles
function oRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#140c14'
): void {
  ctx.fillStyle = outline;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export class SpriteRenderer {
  static drawExplorer(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    animTimer: number,
    state: 'idle' | 'run' | 'jump' | 'fall' | 'climb' | 'ledge' | 'duck' | 'stun',
    hasCape: boolean,
    hasJetpack: boolean,
    hasSpringShoes: boolean,
    hasSpikeShoes: boolean,
    invulnBlink: boolean
  ): void {
    if (invulnBlink) return;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);

    const bob = state === 'run' ? Math.round(Math.abs(Math.sin(animTimer * 18)) * -1.4) : 0;
    const duckOff = state === 'duck' ? 3 : 0;
    const legSwing = state === 'run' ? Math.round(Math.sin(animTimer * 18) * 2.5) : 0;
    const scarfFlutter = Math.round(Math.sin(animTimer * 14) * 1.2);

    // Subtle ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-5, 7, 10, 2);

    // Cape or Jetpack behind player (with 1px dark outline & multi-tone shading)
    if (hasJetpack) {
      oRect(ctx, -7, -3 + duckOff, 4, 8, '#6e7e99');
      ctx.fillStyle = '#b8c8e0';
      ctx.fillRect(-6, -2 + duckOff, 2, 5);
      ctx.fillStyle = '#e43b44';
      ctx.fillRect(-7, 4 + duckOff, 4, 2);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(-6, 5 + duckOff, 2, 1);
    } else if (hasCape) {
      const flutter = state === 'fall' || state === 'jump' ? 3 : state === 'run' ? 2 : 0;
      oRect(ctx, -7 - flutter, -2 + duckOff, 5 + flutter, 8, '#8c1424');
      ctx.fillStyle = '#d92638';
      ctx.fillRect(-6 - flutter, -1 + duckOff, 3 + flutter, 6);
      ctx.fillStyle = '#ff6b7a';
      ctx.fillRect(-5 - flutter, -1 + duckOff, 1, 5);
    }

    // Fluttering red bandana tail
    oRect(ctx, -6, -3 + bob + duckOff + scarfFlutter, 3, 2, '#d92638');

    // Legs & Boots (outlined & shaded)
    const bootMid = hasSpikeShoes ? '#9aa8bd' : hasSpringShoes ? '#2ea853' : '#5c361e';
    const bootHi = hasSpikeShoes ? '#e8f0fa' : hasSpringShoes ? '#7ef08a' : '#8f5834';
    // Back leg
    oRect(ctx, -3 - legSwing, 3, 3, 4, '#293d5c');
    ctx.fillStyle = bootMid;
    ctx.fillRect(-3 - legSwing, 5, 3, 2);
    // Front leg
    oRect(ctx, 1 + legSwing, 3, 3, 4, '#3d5a80');
    ctx.fillStyle = bootMid;
    ctx.fillRect(1 + legSwing, 5, 3, 2);
    ctx.fillStyle = bootHi;
    ctx.fillRect(1 + legSwing, 5, 2, 1);
    if (hasSpikeShoes) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3 - legSwing, 7, 1, 1);
      ctx.fillRect(2 + legSwing, 7, 1, 1);
    }

    // Torso (16-bit shaded explorer jacket + leather belt + buckle)
    oRect(ctx, -4, -2 + bob + duckOff, 8, 6 - (duckOff > 0 ? 1 : 0), '#b8824d');
    ctx.fillStyle = '#e0ab72'; // chest highlight
    ctx.fillRect(-3, -2 + bob + duckOff, 6, 2);
    ctx.fillStyle = '#825229'; // lower shadow
    ctx.fillRect(-4, 2 + bob + duckOff, 8, 2);
    // Belt & gold buckle
    ctx.fillStyle = '#472814';
    ctx.fillRect(-4, 2 + bob + duckOff, 8, 1);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(0, 2 + bob + duckOff, 2, 2);
    // Red bandana neck wrap
    ctx.fillStyle = '#b81d2c';
    ctx.fillRect(-4, -3 + bob + duckOff, 8, 2);
    ctx.fillStyle = '#ff4d5a';
    ctx.fillRect(-2, -3 + bob + duckOff, 5, 1);

    // Swinging front arm
    const armOff = state === 'run' ? -legSwing : 0;
    oRect(ctx, -1 + Math.round(armOff * 0.5), -1 + bob + duckOff, 3, 4, '#d9a066');
    ctx.fillStyle = '#f5cfa8';
    ctx.fillRect(0 + Math.round(armOff * 0.5), 2 + bob + duckOff, 2, 1);

    // Head (shaded skin ramp + expressive eye)
    oRect(ctx, -3, -7 + bob + duckOff, 7, 5, '#e8b384');
    ctx.fillStyle = '#ffd9b3'; // cheek/forehead highlight
    ctx.fillRect(-2, -7 + bob + duckOff, 5, 2);
    ctx.fillStyle = '#bf8256'; // jaw shadow
    ctx.fillRect(-3, -3 + bob + duckOff, 7, 1);
    // Eye (white sclera + dark pupil)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, -6 + bob + duckOff, 2, 2);
    ctx.fillStyle = '#18101c';
    ctx.fillRect(2, -6 + bob + duckOff, 1, 2);

    // Classic Shaded Fedora Hat
    oRect(ctx, -6, -8 + bob + duckOff, 12, 2, '#5c361e'); // brim
    ctx.fillStyle = '#8f5834';
    ctx.fillRect(-5, -8 + bob + duckOff, 10, 1);
    oRect(ctx, -4, -11 + bob + duckOff, 8, 3, '#6e4225'); // crown
    ctx.fillStyle = '#a86b3e';
    ctx.fillRect(-3, -11 + bob + duckOff, 6, 1);
    ctx.fillStyle = '#d92638'; // hat ribbon
    ctx.fillRect(-4, -9 + bob + duckOff, 8, 1);
    ctx.fillStyle = '#ff6b7a';
    ctx.fillRect(-2, -9 + bob + duckOff, 4, 1);

    // Stun stars
    if (state === 'stun') {
      const a = animTimer * 9;
      oRect(ctx, Math.round(Math.cos(a) * 5) - 1, -14, 2, 2, '#ffe566');
      oRect(ctx, Math.round(Math.cos(a + Math.PI) * 5) - 1, -14, 2, 2, '#fff4b8');
    }

    ctx.restore();
  }

  static drawWhip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    phase: 'back' | 'front'
  ): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    if (phase === 'back') {
      // Motion arc behind head
      ctx.fillStyle = 'rgba(255, 240, 180, 0.45)';
      ctx.fillRect(-16, -9, 12, 4);
      oRect(ctx, -13, -7, 9, 2, '#9e623d');
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(-16, -7, 4, 2);
    } else {
      // Snappy forward crack with bright motion trail
      ctx.fillStyle = 'rgba(255, 235, 160, 0.35)';
      ctx.fillRect(5, -4, 20, 6);
      oRect(ctx, 4, -1, 16, 2, '#8a522b');
      ctx.fillStyle = '#d99e62';
      ctx.fillRect(6, -1, 14, 1);
      oRect(ctx, 19, -2, 5, 2, '#ffe58f');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(22, -2, 3, 2);
    }
    ctx.restore();
  }

  static drawDoor(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isExit: boolean,
    biome: string,
    time = 0,
    playerNear = false
  ): void {
    const px = Math.round(x);
    const py = Math.round(y);
    const colDark = isExit
      ? '#6e4914'
      : biome === 'temple'
        ? '#6e4918'
        : biome === 'ice'
          ? '#2c4d6e'
          : biome === 'jungle'
            ? '#244524'
            : '#3d271a';
    const colMid = isExit
      ? '#c98e2c'
      : biome === 'temple'
        ? '#b88332'
        : biome === 'ice'
          ? '#5889b5'
          : biome === 'jungle'
            ? '#42703d'
            : '#6e4830';
    const colHi = isExit
      ? '#ffe066'
      : biome === 'temple'
        ? '#f2cc72'
        : biome === 'ice'
          ? '#9fd4f5'
          : biome === 'jungle'
            ? '#74ad63'
            : '#a8724b';

    // Outer carved stone archway with dark outline
    oRect(ctx, px - 12, py - 22, 24, 22, colMid);
    // Bevel highlights & brick mortar
    ctx.fillStyle = colHi;
    ctx.fillRect(px - 12, py - 22, 24, 2);
    ctx.fillRect(px - 12, py - 22, 2, 22);
    ctx.fillStyle = colDark;
    ctx.fillRect(px + 10, py - 22, 2, 22);
    ctx.fillRect(px - 12, py - 14, 24, 1);
    ctx.fillRect(px - 12, py - 7, 24, 1);

    // Carved keystone at top center
    oRect(ctx, px - 5, py - 25, 10, 4, colHi);
    ctx.fillStyle = isExit ? '#5ef28e' : colDark;
    ctx.fillRect(px - 2, py - 24, 4, 2);

    // Deep recessed doorway interior
    ctx.fillStyle = '#0a0708';
    ctx.fillRect(px - 8, py - 17, 16, 17);

    if (isExit) {
      // Unmistakable glowing golden exit archway with shimmering stairs & emerald pillar gems
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.fillStyle = '#2e1e0c';
      ctx.fillRect(px - 6, py - 15, 12, 15);

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#f2b63d';
      ctx.fillRect(px - 5, py - 14, 10, 14);
      ctx.fillStyle = '#fff08a';
      ctx.fillRect(px - 3, py - 13, 6, 11);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, py - 11, 2, 6);
      ctx.restore();

      // Glowing emerald runes on archway pillars
      ctx.fillStyle = '#38d973';
      ctx.fillRect(px - 11, py - 12, 2, 3);
      ctx.fillRect(px + 9, py - 12, 2, 3);

      // Crisp floating EXIT plaque + bobbing down-arrow above archway
      const bob = Math.round(Math.sin(time * 5) * 1.5);
      oRect(ctx, px - 13, py - 37 + bob, 26, 9, '#1a120a', '#ffe066');
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe566';
      ctx.fillText(playerNear ? 'E / UP' : 'EXIT', px, py - 32 + bob);
      ctx.textAlign = 'left';
      // Small downward pointer triangle
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(px - 2, py - 27 + bob, 4, 1);
      ctx.fillRect(px - 1, py - 26 + bob, 2, 1);
    } else {
      // Entrance arch (subdued dark cavern entry)
      ctx.fillStyle = '#181210';
      ctx.fillRect(px - 6, py - 15, 12, 15);
    }
  }

  static drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    // Iron wall bracket
    oRect(ctx, px - 2, py - 1, 4, 2, '#5a6988');
    oRect(ctx, px - 1, py - 2, 2, 7, '#6e4225');
    // Multi-layer animated flame
    const f1 = Math.sin(time * 24 + x) > 0 ? 1 : 0;
    const f2 = Math.cos(time * 18 + y) > 0 ? 1 : 0;
    ctx.fillStyle = '#d9381e';
    ctx.fillRect(px - 3, py - 7 - f1, 6, 5 + f1);
    ctx.fillStyle = '#ff8c24';
    ctx.fillRect(px - 2, py - 6 - f2, 4, 4 + f2);
    ctx.fillStyle = '#fff08a';
    ctx.fillRect(px - 1, py - 5, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py - 4, 1, 1);
  }

  static drawBomb(ctx: CanvasRenderingContext2D, x: number, y: number, fuseRatio: number, sticky: boolean): void {
    const px = Math.round(x);
    const py = Math.round(y);
    const flash = fuseRatio < 0.35 && Math.floor(fuseRatio * 40) % 2 === 0;
    oRect(ctx, px - 4, py - 4, 8, 8, flash ? '#e43b44' : '#262b44');
    ctx.fillStyle = flash ? '#ff8a80' : '#4a5678';
    ctx.fillRect(px - 3, py - 3, 5, 5);
    ctx.fillStyle = flash ? '#ffffff' : '#9aa8bd';
    ctx.fillRect(px - 3, py - 3, 2, 2);
    if (sticky) {
      ctx.fillStyle = '#b8ebff';
      ctx.fillRect(px - 4, py + 2, 8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 3, py + 2, 4, 1);
    }
    // Fuse & sizzling spark
    ctx.fillStyle = '#d9a066';
    ctx.fillRect(px, py - 6, 2, 2);
    ctx.fillStyle = Math.random() < 0.5 ? '#ffe566' : '#ff6b2b';
    ctx.fillRect(px + 1, py - 8, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + 2, py - 7, 1, 1);
  }

  static drawPickup(ctx: CanvasRenderingContext2D, x: number, y: number, kind: string, time: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    const glint = Math.sin(time * 7 + x * 0.1) > 0.65;
    switch (kind) {
      case 'gold_bar':
        oRect(ctx, px - 5, py - 2, 10, 5, '#c98816');
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(px - 4, py - 2, 8, 3);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(px - 4, py - 2, 6, 1);
        if (glint) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 2, py - 2, 2, 2);
        }
        break;
      case 'gold_pile':
        oRect(ctx, px - 6, py - 1, 12, 4, '#c98816');
        oRect(ctx, px - 4, py - 4, 8, 4, '#f2c94c');
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(px - 3, py - 3, 5, 1);
        ctx.fillRect(px - 5, py, 3, 1);
        break;
      case 'emerald':
        oRect(ctx, px - 3, py - 4, 6, 8, '#147a40');
        ctx.fillStyle = '#38d973';
        ctx.fillRect(px - 2, py - 3, 4, 6);
        ctx.fillStyle = glint ? '#ffffff' : '#b8ffcf';
        ctx.fillRect(px - 2, py - 3, 2, 2);
        break;
      case 'sapphire':
        oRect(ctx, px - 3, py - 4, 6, 8, '#1b47a3');
        ctx.fillStyle = '#47a8ff';
        ctx.fillRect(px - 2, py - 3, 4, 6);
        ctx.fillStyle = glint ? '#ffffff' : '#c4ebff';
        ctx.fillRect(px - 2, py - 3, 2, 2);
        break;
      case 'ruby':
        oRect(ctx, px - 4, py - 4, 8, 8, '#9e1632');
        ctx.fillStyle = '#f23d5e';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = glint ? '#ffffff' : '#ffb8c6';
        ctx.fillRect(px - 2, py - 3, 2, 2);
        break;
      case 'diamond':
        oRect(ctx, px - 4, py - 4, 8, 8, '#47a8ff');
        ctx.fillStyle = '#b8f4ff';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 2, py - 2, 3, 3);
        break;
      case 'rock':
        oRect(ctx, px - 4, py - 3, 8, 6, '#5c5854');
        ctx.fillStyle = '#8f8a84';
        ctx.fillRect(px - 3, py - 2, 6, 3);
        ctx.fillStyle = '#bdb8b1';
        ctx.fillRect(px - 3, py - 2, 3, 1);
        break;
      case 'pot':
        oRect(ctx, px - 5, py - 4, 10, 9, '#8c4226');
        ctx.fillStyle = '#c46a42';
        ctx.fillRect(px - 4, py - 3, 6, 6);
        ctx.fillStyle = '#e8996b';
        ctx.fillRect(px - 3, py - 3, 2, 4);
        oRect(ctx, px - 3, py - 6, 6, 2, '#a85230');
        break;
      case 'crate':
        oRect(ctx, px - 6, py - 6, 12, 12, '#7a4528');
        ctx.fillStyle = '#b87644';
        ctx.fillRect(px - 5, py - 5, 10, 10);
        ctx.fillStyle = '#e0a46b';
        ctx.fillRect(px - 5, py - 5, 10, 1);
        ctx.fillStyle = '#5c311a';
        ctx.fillRect(px - 5, py - 1, 10, 2);
        ctx.fillRect(px - 1, py - 5, 2, 10);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 1, py - 1, 2, 2);
        break;
      case 'chest':
        oRect(ctx, px - 6, py - 5, 12, 10, '#6e3b1e');
        ctx.fillStyle = '#9e5a32';
        ctx.fillRect(px - 5, py - 4, 10, 4);
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(px - 6, py - 1, 12, 2);
        ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(px - 1, py - 1, 2, 2);
        break;
      case 'idol':
        oRect(ctx, px - 5, py - 6, 10, 12, '#b87c14');
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(px - 4, py - 5, 8, 10);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(px - 3, py - 5, 6, 2);
        ctx.fillStyle = '#5c2e00';
        ctx.fillRect(px - 3, py - 3, 2, 2);
        ctx.fillRect(px + 1, py - 3, 2, 2);
        ctx.fillRect(px - 2, py + 1, 4, 2);
        if (glint) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 2, py - 5, 2, 2);
        }
        break;
      case 'bomb_bag':
        oRect(ctx, px - 5, py - 4, 10, 9, '#6e4c30');
        ctx.fillStyle = '#9e7048';
        ctx.fillRect(px - 4, py - 3, 8, 5);
        oRect(ctx, px - 2, py - 1, 4, 4, '#262b44');
        break;
      case 'bomb_box':
        oRect(ctx, px - 6, py - 5, 12, 10, '#9e261e');
        ctx.fillStyle = '#d93d32';
        ctx.fillRect(px - 5, py - 4, 10, 8);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 3, py - 2, 6, 4);
        break;
      case 'rope_pile':
        oRect(ctx, px - 5, py - 3, 10, 7, '#c49652');
        ctx.fillStyle = '#f0cf8b';
        ctx.fillRect(px - 4, py - 2, 8, 2);
        ctx.fillRect(px - 4, py + 1, 8, 2);
        break;
      case 'spring_shoes':
        oRect(ctx, px - 5, py - 3, 4, 7, '#2ea853');
        oRect(ctx, px + 1, py - 3, 4, 7, '#2ea853');
        ctx.fillStyle = '#9eff8a';
        ctx.fillRect(px - 5, py + 2, 4, 2);
        ctx.fillRect(px + 1, py + 2, 4, 2);
        break;
      case 'spike_shoes':
        oRect(ctx, px - 5, py - 3, 4, 6, '#6e7e99');
        oRect(ctx, px + 1, py - 3, 4, 6, '#6e7e99');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 5, py + 3, 2, 2);
        ctx.fillRect(px + 2, py + 3, 2, 2);
        break;
      case 'climbing_gloves':
        oRect(ctx, px - 5, py - 4, 4, 7, '#d96b27');
        oRect(ctx, px + 1, py - 4, 4, 7, '#d96b27');
        ctx.fillStyle = '#ffd9b3';
        ctx.fillRect(px - 4, py - 3, 2, 3);
        ctx.fillRect(px + 2, py - 3, 2, 3);
        break;
      case 'cape':
        oRect(ctx, px - 5, py - 5, 10, 10, '#a81828');
        ctx.fillStyle = '#e43b44';
        ctx.fillRect(px - 4, py - 3, 7, 7);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 4, py - 5, 8, 2);
        break;
      case 'jetpack':
        oRect(ctx, px - 5, py - 5, 4, 10, '#7b8aa1');
        oRect(ctx, px + 1, py - 5, 4, 10, '#7b8aa1');
        ctx.fillStyle = '#c8d6eb';
        ctx.fillRect(px - 4, py - 4, 2, 7);
        ctx.fillRect(px + 2, py - 4, 2, 7);
        ctx.fillStyle = '#e43b44';
        ctx.fillRect(px - 4, py - 4, 8, 2);
        break;
      case 'paste':
        oRect(ctx, px - 4, py - 4, 8, 8, '#b8ebff');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 3, py - 3, 5, 3);
        break;
      case 'compass':
        oRect(ctx, px - 4, py - 4, 8, 8, '#d99b1e');
        ctx.fillStyle = '#fff4e0';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = '#e43b44';
        ctx.fillRect(px, py - 2, 2, 3);
        break;
      case 'spectacles':
        oRect(ctx, px - 6, py - 2, 5, 4, '#2d2d3a');
        oRect(ctx, px + 1, py - 2, 5, 4, '#2d2d3a');
        ctx.fillStyle = '#6ec8ff';
        ctx.fillRect(px - 5, py - 1, 3, 2);
        ctx.fillRect(px + 2, py - 1, 3, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 5, py - 1, 1, 1);
        ctx.fillRect(px + 2, py - 1, 1, 1);
        break;
      case 'shotgun':
        oRect(ctx, px - 7, py - 1, 5, 3, '#6e4225');
        oRect(ctx, px - 2, py - 2, 9, 3, '#5a6988');
        ctx.fillStyle = '#b8c8e0';
        ctx.fillRect(px - 2, py - 2, 9, 1);
        break;
      case 'mattock':
        oRect(ctx, px - 1, py - 4, 2, 10, '#7a4c28');
        oRect(ctx, px - 6, py - 5, 12, 3, '#8b9bb4');
        ctx.fillStyle = '#dce8f5';
        ctx.fillRect(px - 5, py - 5, 10, 1);
        break;
      case 'boomerang':
        oRect(ctx, px - 5, py - 4, 8, 3, '#c48352');
        oRect(ctx, px + 1, py - 2, 3, 6, '#c48352');
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 4, py - 3, 2, 1);
        break;
      case 'key':
        oRect(ctx, px - 5, py - 2, 4, 4, '#f2c94c');
        ctx.fillStyle = '#18101c';
        ctx.fillRect(px - 4, py - 1, 2, 2);
        oRect(ctx, px - 1, py - 1, 7, 2, '#f2c94c');
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(px - 4, py - 2, 9, 1);
        oRect(ctx, px + 3, py + 1, 2, 2, '#d99b1e');
        break;
      case 'locked_chest':
        oRect(ctx, px - 6, py - 5, 12, 10, '#8c5a14');
        ctx.fillStyle = '#d9a43b';
        ctx.fillRect(px - 5, py - 4, 10, 4);
        ctx.fillStyle = '#ffe566';
        ctx.fillRect(px - 6, py - 1, 12, 2);
        oRect(ctx, px - 2, py - 2, 4, 4, '#38d973');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 1, py - 1, 1, 1);
        break;
      case 'udjat_eye':
        oRect(ctx, px - 5, py - 4, 10, 8, '#f2c94c');
        ctx.fillStyle = '#2458b8';
        ctx.fillRect(px - 3, py - 2, 6, 4);
        ctx.fillStyle = '#6ec8ff';
        ctx.fillRect(px - 2, py - 1, 4, 2);
        ctx.fillStyle = glint ? '#ffffff' : '#ffe566';
        ctx.fillRect(px - 1, py - 1, 2, 2);
        break;
      case 'kapala':
        oRect(ctx, px - 5, py - 4, 10, 7, '#d9d4c7');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 4, py - 3, 8, 3);
        ctx.fillStyle = '#d92638';
        ctx.fillRect(px - 4, py - 3, 8, 2); // crimson chalice
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(px - 2, py + 2, 4, 2); // gold pedestal
        break;
      default:
        oRect(ctx, px - 3, py - 3, 6, 6, '#ffe066');
        break;
    }
  }

  static drawKaliAltar(ctx: CanvasRenderingContext2D, x: number, y: number, intact: boolean, time: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (!intact) {
      // Cracked desecrated rubble
      oRect(ctx, px - 14, py + 2, 28, 6, '#4a3d4f');
      ctx.fillStyle = '#2a2230';
      ctx.fillRect(px - 8, py + 4, 16, 2);
      return;
    }
    // Ornate 2-tile wide blood-stone Kali Altar with skull emblem & flickering candles
    oRect(ctx, px - 15, py - 4, 30, 12, '#5e4b66');
    ctx.fillStyle = '#877094';
    ctx.fillRect(px - 14, py - 4, 28, 2);
    // Crimson draped altar cloth
    ctx.fillStyle = '#a81828';
    ctx.fillRect(px - 12, py - 2, 24, 8);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(px - 11, py - 2, 22, 3);
    // Golden skull relief in center
    oRect(ctx, px - 3, py - 1, 6, 5, '#f2c94c');
    ctx.fillStyle = '#18101c';
    ctx.fillRect(px - 2, py, 1, 2);
    ctx.fillRect(px + 1, py, 1, 2);
    // Twin glowing ritual candles on altar ends
    const flick = Math.sin(time * 18) > 0 ? 1 : 0;
    ctx.fillStyle = '#f2ecdc';
    ctx.fillRect(px - 13, py - 8, 2, 4);
    ctx.fillRect(px + 11, py - 8, 2, 4);
    ctx.fillStyle = '#ff6b2b';
    ctx.fillRect(px - 13, py - 10 - flick, 2, 2 + flick);
    ctx.fillRect(px + 11, py - 10 - flick, 2, 2 + flick);
    ctx.fillStyle = '#ffe566';
    ctx.fillRect(px - 13, py - 9, 1, 1);
    ctx.fillRect(px + 11, py - 9, 1, 1);
  }

  static drawCompanion(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, time: number): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    const hop = Math.round(Math.abs(Math.sin(time * 6)) * 1.4);
    const tailWag = Math.sin(time * 16) > 0 ? 1 : 0;
    // Tail
    oRect(ctx, -7, -3 - hop - tailWag, 2, 2, '#c49668');
    // Body
    oRect(ctx, -5, -2 - hop, 10, 6, '#e0bc8e');
    ctx.fillStyle = '#f5dcba';
    ctx.fillRect(-4, -2 - hop, 7, 2);
    // Head
    oRect(ctx, 2, -6 - hop, 6, 5, '#e0bc8e');
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(6, -4 - hop, 2, 3); // snout
    ctx.fillRect(2, -6 - hop, 2, 3); // floppy ear
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, -5 - hop, 2, 2);
    ctx.fillStyle = '#18101c';
    ctx.fillRect(5, -5 - hop, 1, 1);
    // Red collar
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(1, -2 - hop, 5, 1);
    // Paws
    oRect(ctx, -4, 4 - hop, 2, 2, '#b88d5e');
    oRect(ctx, 2, 4 - hop, 2, 2, '#b88d5e');
    // Heart icon
    if (Math.sin(time * 4) > 0.45) {
      oRect(ctx, -1, -12, 3, 2, '#ff4d6d');
      ctx.fillStyle = '#ffb8c6';
      ctx.fillRect(-1, -12, 1, 1);
    }
    ctx.restore();
  }

  static drawShopkeeper(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    animTimer: number,
    angry: boolean
  ): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    const bob = Math.round(Math.sin(animTimer * 16) * (angry ? 1.5 : 0.6));
    oRect(ctx, -3, 4, 3, 4, '#292c3d');
    oRect(ctx, 1, 4, 3, 4, '#292c3d');
    oRect(ctx, -4, -2 + bob, 8, 6, '#4d7394');
    ctx.fillStyle = '#f0f4f8';
    ctx.fillRect(-3, -1 + bob, 6, 5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-3, 3 + bob, 6, 1);
    // Head + bald shine + thick mustache
    oRect(ctx, -3, -8 + bob, 7, 6, '#e8b384');
    ctx.fillStyle = '#ffe0bd';
    ctx.fillRect(-2, -8 + bob, 4, 2);
    ctx.fillStyle = '#5c361e';
    ctx.fillRect(1, -4 + bob, 5, 2);
    ctx.fillStyle = angry ? '#ff2a2a' : '#18101c';
    ctx.fillRect(2, -6 + bob, 2, 2);
    if (angry) {
      oRect(ctx, 0, 0 + bob, 4, 2, '#6e4225');
      oRect(ctx, 4, -1 + bob, 8, 2, '#7b8aa1');
      ctx.fillStyle = '#dce8f5';
      ctx.fillRect(4, -1 + bob, 8, 1);
    }
    ctx.restore();
  }

  static drawEnemy(
    ctx: CanvasRenderingContext2D,
    kind: string,
    x: number,
    y: number,
    facing: number,
    time: number,
    state: string
  ): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    const w = Math.sin(time * 12);

    switch (kind) {
      case 'snake':
        oRect(ctx, -6, 1, 12, 4, '#298f3f');
        ctx.fillStyle = '#6be065';
        ctx.fillRect(-5, 1, 10, 2);
        oRect(ctx, 2, -4, 5, 6, '#34a84d');
        ctx.fillStyle = '#8ef57d';
        ctx.fillRect(3, -4, 3, 2);
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(7, -1, w > 0 ? 3 : 1, 1);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(5, -3, 1, 2);
        break;
      case 'bat': {
        const wing = w > 0 ? -3 : 2;
        oRect(ctx, -8, -1 + wing, 5, 3, '#4f3066');
        oRect(ctx, 3, -1 + wing, 5, 3, '#4f3066');
        ctx.fillStyle = '#8252a3';
        ctx.fillRect(-7, -1 + wing, 3, 1);
        ctx.fillRect(4, -1 + wing, 3, 1);
        oRect(ctx, -3, -3, 6, 6, '#3b214d');
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(-2, -1, 1, 2);
        ctx.fillRect(1, -1, 1, 2);
        break;
      }
      case 'spider':
        // Articulated legs
        ctx.fillStyle = '#140c14';
        ctx.fillRect(-8, -3 + (w > 0 ? 1 : 0), 4, 2);
        ctx.fillRect(4, -3 + (w > 0 ? 0 : 1), 4, 2);
        ctx.fillRect(-8, 1 + (w > 0 ? 0 : 1), 4, 2);
        ctx.fillRect(4, 1 + (w > 0 ? 1 : 0), 4, 2);
        oRect(ctx, -4, -3, 8, 6, '#2e2238');
        ctx.fillStyle = '#544066';
        ctx.fillRect(-3, -2, 4, 2);
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(-2, -1, 1, 1);
        ctx.fillRect(1, -1, 1, 1);
        ctx.fillRect(0, 0, 1, 1);
        break;
      case 'caveman':
        oRect(ctx, -3, 5, 3, 3, '#7a4424');
        oRect(ctx, 1, 5, 3, 3, '#7a4424');
        oRect(ctx, -4, -1, 8, 6, '#b56c3b');
        ctx.fillStyle = '#e09658';
        ctx.fillRect(-3, 0, 4, 3);
        ctx.fillStyle = '#4a2812';
        ctx.fillRect(0, 1, 2, 2); // leopard spot
        oRect(ctx, -3, -6, 7, 5, '#e8b384');
        oRect(ctx, -4, -9, 8, 3, '#3b2214'); // wild caveman hair
        ctx.fillStyle = '#18101c';
        ctx.fillRect(2, -4, 2, 2);
        break;
      case 'frog':
      case 'fire_frog': {
        const dark = kind === 'fire_frog' ? '#9e2614' : '#1f702c';
        const mid = kind === 'fire_frog' ? '#e44b24' : '#3ca84b';
        const hi = kind === 'fire_frog' ? '#ffaa47' : '#8ef57d';
        oRect(ctx, -5, -2, 10, 7, mid);
        ctx.fillStyle = dark;
        ctx.fillRect(-5, 3, 10, 2);
        oRect(ctx, -3, -5, 3, 3, hi);
        oRect(ctx, 1, -5, 3, 3, hi);
        ctx.fillStyle = '#18101c';
        ctx.fillRect(2, -4, 1, 2);
        break;
      }
      case 'mantrap':
        oRect(ctx, -5, 0, 10, 6, '#247834');
        oRect(ctx, -5, -6, 10, 6, '#b81d42');
        ctx.fillStyle = '#ff6b8b';
        ctx.fillRect(-4, -5, 8, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, -1, 2, 2);
        ctx.fillRect(1, -1, 2, 2);
        break;
      case 'tikiman':
        oRect(ctx, -4, -1, 8, 8, '#6e4228');
        oRect(ctx, -5, -8, 10, 7, '#d98a36');
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(-4, -7, 8, 1);
        ctx.fillRect(-3, -5, 2, 2);
        ctx.fillRect(2, -5, 2, 2);
        oRect(ctx, 4, -4, 2, 10, '#8c5228'); // spear
        ctx.fillStyle = '#ff4d4d';
        ctx.fillRect(4, -5, 2, 2);
        break;
      case 'yeti':
        oRect(ctx, -6, -7, 12, 14, '#c4d8ed');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -6, 10, 4);
        oRect(ctx, -3, -5, 8, 5, '#7696b8');
        ctx.fillStyle = '#18101c';
        ctx.fillRect(1, -4, 2, 2);
        break;
      case 'ufo':
        oRect(ctx, -4, -6, 8, 4, '#5ec2ff');
        ctx.fillStyle = '#d4f5ff';
        ctx.fillRect(-3, -5, 3, 2);
        oRect(ctx, -8, -2, 16, 4, '#8b9bb4');
        ctx.fillStyle = '#dce8f5';
        ctx.fillRect(-7, -2, 14, 1);
        ctx.fillStyle = w > 0 ? '#ff3b30' : '#ffe066';
        ctx.fillRect(-5, 0, 2, 2);
        ctx.fillRect(3, 0, 2, 2);
        break;
      case 'alien':
        oRect(ctx, -3, -6, 6, 5, '#47d978');
        oRect(ctx, -2, -1, 4, 7, '#2ea853');
        ctx.fillStyle = '#18101c';
        ctx.fillRect(0, -5, 2, 2);
        break;
      case 'mummy':
        oRect(ctx, -5, -8, 10, 16, '#d9cfb8');
        ctx.fillStyle = '#f2ecdc';
        ctx.fillRect(-4, -7, 8, 2);
        ctx.fillStyle = '#8c7e65';
        ctx.fillRect(-5, -4, 10, 1);
        ctx.fillRect(-5, 0, 10, 1);
        ctx.fillRect(-5, 4, 10, 1);
        ctx.fillStyle = '#73ff4f';
        ctx.fillRect(1, -6, 2, 2);
        break;
      case 'anubis':
        oRect(ctx, -5, -6, 10, 13, '#262336');
        oRect(ctx, -6, -11, 3, 6, '#e0ad38');
        oRect(ctx, 2, -11, 3, 6, '#e0ad38');
        ctx.fillStyle = '#ffe58f';
        ctx.fillRect(-5, -1, 10, 2);
        ctx.fillStyle = '#ff3b30';
        ctx.fillRect(1, -5, 2, 2);
        break;
      case 'hawkman':
        oRect(ctx, -5, -3, 10, 9, '#8c4b27');
        oRect(ctx, -4, -7, 8, 4, '#5c2e14');
        oRect(ctx, 3, -5, 4, 3, '#f2c94c');
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(1, -6, 1, 1);
        break;
      default:
        oRect(ctx, -5, -5, 10, 10, '#e43b44');
        break;
    }

    if (state === 'stun') {
      oRect(ctx, -3, -12, 2, 2, '#ffe566');
      oRect(ctx, 2, -12, 2, 2, '#fff4b8');
    }
    ctx.restore();
  }

  static drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const px = Math.round(x);
    const py = Math.round(y + Math.sin(time * 5) * 3);
    ctx.save();
    ctx.globalAlpha = 0.82;
    oRect(ctx, px - 10, py - 12, 20, 20, '#c8f0ff', '#3a6a8a');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 8, py - 14, 16, 4);
    ctx.fillRect(px - 8, py - 10, 6, 14);
    const wave = Math.round(Math.sin(time * 10) * 2);
    ctx.fillStyle = '#c8f0ff';
    ctx.fillRect(px - 10, py + 8, 5, 4 + wave);
    ctx.fillRect(px - 2, py + 8, 5, 4 - wave);
    ctx.fillRect(px + 5, py + 8, 5, 4 + wave);
    ctx.fillStyle = '#140c1c';
    ctx.fillRect(px - 6, py - 6, 4, 5);
    ctx.fillRect(px + 2, py - 6, 4, 5);
    ctx.fillRect(px - 4, py + 2, 8, 4);
    ctx.restore();
  }

  static drawOlmec(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angry: boolean): void {
    const left = Math.round(x - w / 2);
    const top = Math.round(y - h / 2);
    // Giant carved Mayan golden-stone monolith with deep bevels
    oRect(ctx, left, top, w, h, '#8c6e3d');
    ctx.fillStyle = '#d4b068';
    ctx.fillRect(left + 2, top + 2, w - 4, h - 4);
    ctx.fillStyle = '#f5da94';
    ctx.fillRect(left + 2, top + 2, w - 4, 3);
    ctx.fillRect(left + 2, top + 2, 3, h - 4);
    ctx.fillStyle = '#5c4420';
    ctx.fillRect(left + 2, top + h - 4, w - 4, 2);
    ctx.fillRect(left + w - 4, top + 2, 2, h - 4);
    // Heavy carved brow & headdress
    oRect(ctx, left + 5, top + 6, w - 10, 6, '#6e5226');
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(left + 7, top + 8, w - 14, 2);
    // Glowing eyes
    oRect(ctx, left + 9, top + 16, 10, 7, angry ? '#ff3b30' : '#ffe066');
    oRect(ctx, left + w - 19, top + 16, 10, 7, angry ? '#ff3b30' : '#ffe066');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left + 11, top + 18, 3, 2);
    ctx.fillRect(left + w - 17, top + 18, 3, 2);
    // Sculpted nose & frowning mouth
    oRect(ctx, left + w / 2 - 5, top + 18, 10, 15, '#9e7c44');
    ctx.fillStyle = '#f5da94';
    ctx.fillRect(left + w / 2 - 4, top + 19, 3, 12);
    oRect(ctx, left + 11, top + h - 13, w - 22, 6, '#382712');
    // Emerald crown jewel
    oRect(ctx, left + w / 2 - 4, top + 1, 8, 5, '#29cc66');
    ctx.fillStyle = '#b8ffcf';
    ctx.fillRect(left + w / 2 - 2, top + 2, 3, 2);
  }

  static drawTile(
    ctx: CanvasRenderingContext2D,
    tile: number,
    px: number,
    py: number,
    biome: BiomeId,
    mask: number,
    variant: number,
    hasTopAir: boolean,
    time: number
  ): void {
    const s = TILE_SIZE;
    switch (tile) {
      case 1:
        ctx.drawImage(tileAtlas.getTerrainTile(biome, mask, variant, false), px, py);
        break;
      case 2:
        ctx.drawImage(tileAtlas.getSpecialTile('border', biome, variant), px, py);
        break;
      case 3:
        ctx.drawImage(tileAtlas.getSpecialTile('platform', biome), px, py);
        break;
      case 4:
        ctx.drawImage(tileAtlas.getSpecialTile('ladder', biome), px, py);
        break;
      case 5:
        ctx.drawImage(tileAtlas.getSpecialTile('spikes', biome), px, py);
        break;
      case 6:
        ctx.drawImage(tileAtlas.getSpecialTile('arrow_l', biome), px, py);
        break;
      case 7:
        ctx.drawImage(tileAtlas.getSpecialTile('arrow_r', biome), px, py);
        break;
      case 8:
        ctx.drawImage(tileAtlas.getSpecialTile('push_block', biome), px, py);
        break;
      case 9:
        ctx.drawImage(tileAtlas.getTerrainTile(biome, mask, variant, true), px, py);
        break;
      case 10:
        ctx.drawImage(tileAtlas.getSpecialTile('spring', biome), px, py);
        break;
      case 11: {
        // Animated SNES translucent water
        ctx.save();
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = '#1b5eb8';
        ctx.fillRect(px, py, s, s);
        ctx.fillStyle = '#2d82e0';
        ctx.fillRect(px, py + 2, s, s - 4);
        if (hasTopAir) {
          const wave = Math.round(Math.sin(time * 5 + px * 0.15));
          ctx.fillStyle = '#9ee8ff';
          ctx.fillRect(px, py + Math.max(0, wave), s, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + ((Math.floor(time * 12) + px) % 12), py + Math.max(0, wave), 4, 1);
        }
        ctx.restore();
        break;
      }
      case 12: {
        // Animated glowing SNES molten lava
        const wave = Math.sin(time * 5 + px * 0.2) > 0 ? 1 : 0;
        ctx.fillStyle = '#a81e0e';
        ctx.fillRect(px, py, s, s);
        ctx.fillStyle = '#e8481d';
        ctx.fillRect(px, py + 1, s, 9);
        if (hasTopAir) {
          ctx.fillStyle = '#ff9d24';
          ctx.fillRect(px, py + wave, s, 4);
          ctx.fillStyle = '#fff078';
          ctx.fillRect(px + 2, py + wave, 6, 2);
          ctx.fillRect(px + 10, py + wave + 1, 4, 1);
        }
        break;
      }
      case 13:
        ctx.drawImage(tileAtlas.getSpecialTile('web', biome), px, py);
        break;
      case 14:
        ctx.drawImage(tileAtlas.getSpecialTile('shop_brick', biome), px, py);
        break;
      case 15:
        ctx.drawImage(tileAtlas.getSpecialTile(hasTopAir ? 'rope_top' : 'rope', biome), px, py);
        break;
    }
  }
}
