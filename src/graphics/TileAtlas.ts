import { BiomeId, TILE_SIZE } from '../engine/Constants';

interface BiomeTilePalette {
  outline: string;
  deep: string;
  dark: string;
  mid: string;
  light: string;
  capDark: string;
  capMid: string;
  capLight: string;
  accent: string;
}

const PALETTES: Record<BiomeId, BiomeTilePalette> = {
  mines: {
    outline: '#1a0e0a',
    deep: '#381e12',
    dark: '#57311d',
    mid: '#7a482b',
    light: '#9e623d',
    capDark: '#6b4228',
    capMid: '#96613a',
    capLight: '#c48652',
    accent: '#b89468',
  },
  jungle: {
    outline: '#0d170f',
    deep: '#242e21',
    dark: '#3b4a36',
    mid: '#526649',
    light: '#6c855e',
    capDark: '#1e5c29',
    capMid: '#378f3c',
    capLight: '#76cc54',
    accent: '#9ee86b',
  },
  ice: {
    outline: '#0d1b2e',
    deep: '#1f3b5c',
    dark: '#355e87',
    mid: '#5287b8',
    light: '#7bb5e3',
    capDark: '#7ec4eb',
    capMid: '#b5e6ff',
    capLight: '#ebf9ff',
    accent: '#ffffff',
  },
  temple: {
    outline: '#1f1208',
    deep: '#4d3014',
    dark: '#784f22',
    mid: '#a67432',
    light: '#cfa04c',
    capDark: '#9e6c24',
    capMid: '#d9a43b',
    capLight: '#ffe07d',
    accent: '#5ef28e',
  },
};

// Deterministic hash for per-tile pixel noise
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class TileAtlas {
  private cache = new Map<string, HTMLCanvasElement>();

  /**
   * Returns a cached 16x16 SNES-style autotiled terrain block.
   * mask bits: 1=top solid, 2=right solid, 4=bottom solid, 8=left solid
   */
  getTerrainTile(biome: BiomeId, mask: number, variant: number, isIceBlock = false): HTMLCanvasElement {
    const key = `t_${biome}_${mask}_${variant}_${isIceBlock ? 1 : 0}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = TILE_SIZE;
    c.height = TILE_SIZE;
    const ctx = c.getContext('2d')!;
    const p = isIceBlock ? PALETTES.ice : PALETTES[biome];

    const topOpen = (mask & 1) === 0;
    const rightOpen = (mask & 2) === 0;
    const botOpen = (mask & 4) === 0;
    const leftOpen = (mask & 8) === 0;

    // 1. Base fill
    ctx.fillStyle = p.mid;
    ctx.fillRect(0, 0, 16, 16);

    // 2. Sculpted stone/earth brick & strata texture (16-bit dithering + pebbles)
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const n = hash2(x, y, variant * 17 + (isIceBlock ? 99 : 1));
        // Subtle horizontal strata or carved masonry
        if (biome === 'temple' && !isIceBlock) {
          if (y === 0 || y === 8 || (y < 8 && x === 7) || (y >= 8 && x === 15)) {
            ctx.fillStyle = p.dark;
            ctx.fillRect(x, y, 1, 1);
          } else if (y === 1 || y === 9) {
            ctx.fillStyle = p.light;
            ctx.fillRect(x, y, 1, 1);
          } else if (n < 0.16) {
            ctx.fillStyle = p.dark;
            ctx.fillRect(x, y, 1, 1);
          }
        } else if (isIceBlock) {
          // Glossy diagonal ice sheen
          if ((x + y) % 8 === 0 || (x + y) % 8 === 1) {
            ctx.fillStyle = p.capMid;
            ctx.fillRect(x, y, 1, 1);
          } else if (n < 0.2) {
            ctx.fillStyle = p.light;
            ctx.fillRect(x, y, 1, 1);
          } else if (n > 0.85) {
            ctx.fillStyle = p.dark;
            ctx.fillRect(x, y, 1, 1);
          }
        } else {
          // Organic rocky chunks & mottled earth
          const cx = Math.floor((x + (y >= 8 ? 3 : 0)) / 5);
          const cy = Math.floor(y / 5);
          const chunkN = hash2(cx, cy, variant * 31);
          if (chunkN < 0.32) {
            ctx.fillStyle = p.dark;
            ctx.fillRect(x, y, 1, 1);
          } else if (chunkN > 0.72) {
            ctx.fillStyle = p.light;
            ctx.fillRect(x, y, 1, 1);
          }
          if (n < 0.12) {
            ctx.fillStyle = p.deep;
            ctx.fillRect(x, y, 1, 1);
          } else if (n > 0.92) {
            ctx.fillStyle = p.accent;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // Embedded 2x2 / 3x2 highlighted pebbles or gold flecks
    for (let i = 0; i < 3; i++) {
      const px = Math.floor(hash2(i, 1, variant) * 11) + 2;
      const py = Math.floor(hash2(i, 2, variant) * 9) + 4;
      ctx.fillStyle = p.deep;
      ctx.fillRect(px, py + 1, 3, 2);
      ctx.fillStyle = p.light;
      ctx.fillRect(px, py, 2, 1);
    }

    // 3. Exposed Edge Bevels, Overhanging Caps & 1px Dark SNES Outlines
    if (botOpen) {
      ctx.fillStyle = p.deep;
      ctx.fillRect(0, 13, 16, 2);
      ctx.fillStyle = p.outline;
      ctx.fillRect(0, 15, 16, 1);
      // Organic rocky underside dips
      for (let x = 1; x < 15; x += 3) {
        if (hash2(x, 14, variant) > 0.45) {
          ctx.fillStyle = p.deep;
          ctx.fillRect(x, 12, 2, 2);
        }
      }
    }

    if (leftOpen) {
      ctx.fillStyle = p.outline;
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = p.light;
      ctx.fillRect(1, 1, 1, 14);
    }

    if (rightOpen) {
      ctx.fillStyle = p.outline;
      ctx.fillRect(15, 0, 1, 16);
      ctx.fillStyle = p.deep;
      ctx.fillRect(14, 1, 1, 14);
    }

    if (topOpen) {
      // Rich beveled top cap (overhanging grass in Jungle, snow in Ice, gold trim in Temple, crust in Mines)
      ctx.fillStyle = p.outline;
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillStyle = p.capLight;
      ctx.fillRect(leftOpen ? 1 : 0, 1, 16 - (leftOpen ? 1 : 0) - (rightOpen ? 1 : 0), 1);
      ctx.fillStyle = p.capMid;
      ctx.fillRect(leftOpen ? 1 : 0, 2, 16 - (leftOpen ? 1 : 0) - (rightOpen ? 1 : 0), 2);
      ctx.fillStyle = p.capDark;
      ctx.fillRect(leftOpen ? 1 : 0, 4, 16 - (leftOpen ? 1 : 0) - (rightOpen ? 1 : 0), 1);

      // Organic overhanging tufts (moss / snow / dirt overhang)
      for (let x = 1; x < 15; x += 2) {
        const drop = Math.floor(hash2(x, 3, variant) * 3);
        if (drop > 0) {
          ctx.fillStyle = p.capDark;
          ctx.fillRect(x, 4, 2, drop + 1);
          ctx.fillStyle = p.capMid;
          ctx.fillRect(x, 3, 2, drop);
        }
      }
      // Rounded corners when both top and side are open
      if (leftOpen) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = p.outline;
        ctx.fillRect(1, 1, 1, 1);
      }
      if (rightOpen) {
        ctx.clearRect(15, 0, 1, 1);
        ctx.fillStyle = p.outline;
        ctx.fillRect(14, 1, 1, 1);
      }
    }

    this.cache.set(key, c);
    return c;
  }

  getSpecialTile(kind: string, biome: BiomeId, variant = 0): HTMLCanvasElement {
    const key = `s_${kind}_${biome}_${variant}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = TILE_SIZE;
    c.height = TILE_SIZE;
    const ctx = c.getContext('2d')!;

    if (kind === 'border') {
      // Heavy 16-bit volcanic obsidian masonry
      ctx.fillStyle = '#18141f';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#2d2738';
      ctx.fillRect(1, 1, 14, 6);
      ctx.fillRect(1, 9, 6, 6);
      ctx.fillRect(9, 9, 6, 6);
      ctx.fillStyle = '#453e54';
      ctx.fillRect(1, 1, 14, 1);
      ctx.fillRect(1, 9, 6, 1);
      ctx.fillRect(9, 9, 6, 1);
      ctx.fillStyle = '#110e17';
      ctx.fillRect(1, 6, 14, 1);
      ctx.fillRect(1, 14, 6, 1);
      ctx.fillRect(9, 14, 6, 1);
    } else if (kind === 'shop_brick') {
      // Carved purple-slate shop stone with mortar & highlight
      ctx.fillStyle = '#231f2e';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#534d66';
      ctx.fillRect(1, 1, 6, 6);
      ctx.fillRect(9, 1, 6, 6);
      ctx.fillRect(1, 9, 14, 6);
      ctx.fillStyle = '#7e7696';
      ctx.fillRect(1, 1, 6, 1);
      ctx.fillRect(9, 1, 6, 1);
      ctx.fillRect(1, 9, 14, 1);
      ctx.fillStyle = '#383347';
      ctx.fillRect(1, 6, 6, 1);
      ctx.fillRect(9, 6, 6, 1);
      ctx.fillRect(1, 14, 14, 1);
    } else if (kind === 'platform') {
      const topCol = biome === 'temple' ? '#f0c76e' : biome === 'ice' ? '#a8d8f0' : '#d4945a';
      const midCol = biome === 'temple' ? '#b88332' : biome === 'ice' ? '#6b9ec2' : '#945a32';
      const darkCol = biome === 'temple' ? '#6e4918' : biome === 'ice' ? '#3a5d7a' : '#4f2c17';
      // Outline
      ctx.fillStyle = '#18100d';
      ctx.fillRect(0, 0, 16, 6);
      // Plank body
      ctx.fillStyle = topCol;
      ctx.fillRect(0, 1, 16, 1);
      ctx.fillStyle = midCol;
      ctx.fillRect(0, 2, 16, 2);
      ctx.fillStyle = darkCol;
      ctx.fillRect(0, 4, 16, 1);
      // Plank seam & rivets
      ctx.fillStyle = '#18100d';
      ctx.fillRect(7, 1, 1, 4);
      ctx.fillStyle = '#f4e6c8';
      ctx.fillRect(2, 2, 1, 1);
      ctx.fillRect(13, 2, 1, 1);
      // Diagonal wooden support struts
      ctx.fillStyle = '#18100d';
      ctx.fillRect(1, 6, 3, 4);
      ctx.fillRect(12, 6, 3, 4);
      ctx.fillStyle = darkCol;
      ctx.fillRect(2, 6, 1, 3);
      ctx.fillRect(13, 6, 1, 3);
    } else if (kind === 'ladder') {
      if (biome === 'jungle') {
        // Lush leafy SNES vine
        ctx.fillStyle = '#0e2912';
        ctx.fillRect(6, 0, 4, 16);
        ctx.fillStyle = '#2c8a36';
        ctx.fillRect(7, 0, 2, 16);
        ctx.fillStyle = '#73db58';
        ctx.fillRect(7, 1, 1, 14);
        // Leaves
        ctx.fillStyle = '#0e2912';
        ctx.fillRect(2, 2, 5, 4);
        ctx.fillRect(9, 9, 5, 4);
        ctx.fillStyle = '#3ca842';
        ctx.fillRect(3, 3, 3, 2);
        ctx.fillRect(10, 10, 3, 2);
        ctx.fillStyle = '#9ee86b';
        ctx.fillRect(3, 3, 2, 1);
        ctx.fillRect(11, 10, 2, 1);
      } else {
        // Shaded wooden ladder with rope lashings
        ctx.fillStyle = '#1f120b';
        ctx.fillRect(2, 0, 4, 16);
        ctx.fillRect(10, 0, 4, 16);
        ctx.fillStyle = '#8a522b';
        ctx.fillRect(3, 0, 2, 16);
        ctx.fillRect(11, 0, 2, 16);
        ctx.fillStyle = '#c4834b';
        ctx.fillRect(3, 0, 1, 16);
        ctx.fillRect(11, 0, 1, 16);
        // Rungs
        for (const ry of [2, 10]) {
          ctx.fillStyle = '#1f120b';
          ctx.fillRect(3, ry, 10, 4);
          ctx.fillStyle = '#d49a62';
          ctx.fillRect(4, ry + 1, 8, 1);
          ctx.fillStyle = '#8a522b';
          ctx.fillRect(4, ry + 2, 8, 1);
          // Lashings
          ctx.fillStyle = '#e8cf9b';
          ctx.fillRect(3, ry + 1, 2, 2);
          ctx.fillRect(11, ry + 1, 2, 2);
        }
      }
    } else if (kind === 'spikes') {
      // 3 detailed metallic beveled spears with blood-tipped glint
      for (let i = 0; i < 3; i++) {
        const bx = i * 5 + 1;
        // Dark outline
        ctx.fillStyle = '#14141c';
        ctx.fillRect(bx + 1, 4, 2, 3);
        ctx.fillRect(bx, 7, 4, 9);
        // Metallic left light / right shadow
        ctx.fillStyle = '#d9e3f0';
        ctx.fillRect(bx + 1, 6, 1, 9);
        ctx.fillStyle = '#7b8aa1';
        ctx.fillRect(bx + 2, 6, 1, 9);
        // Crimson tip
        ctx.fillStyle = '#d92638';
        ctx.fillRect(bx + 1, 5, 2, 2);
        ctx.fillStyle = '#ff7b89';
        ctx.fillRect(bx + 1, 5, 1, 1);
      }
      // Stone base strip
      ctx.fillStyle = '#2d2738';
      ctx.fillRect(0, 14, 16, 2);
    } else if (kind === 'arrow_l' || kind === 'arrow_r') {
      const left = kind === 'arrow_l';
      // Carved Aztec/Mayan stone face trap
      ctx.fillStyle = '#1c1816';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#6e655c';
      ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = '#998e82';
      ctx.fillRect(1, 1, 14, 2);
      ctx.fillStyle = '#47403a';
      ctx.fillRect(1, 13, 14, 2);
      // Carved brow & mouth firing slit
      const slitX = left ? 0 : 12;
      ctx.fillStyle = '#38322c';
      ctx.fillRect(left ? 1 : 9, 3, 6, 3);
      ctx.fillStyle = '#120d0c';
      ctx.fillRect(slitX, 6, 4, 5);
      // Glinting arrow tip inside the slit
      ctx.fillStyle = '#e8cf9b';
      ctx.fillRect(left ? 2 : 12, 8, 2, 1);
      // Carved eye
      ctx.fillStyle = '#c49645';
      ctx.fillRect(left ? 6 : 8, 4, 2, 2);
    } else if (kind === 'push_block') {
      // Heavy chiseled stone crate/block with beveled X relief
      ctx.fillStyle = '#1c1816';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#786e65';
      ctx.fillRect(1, 1, 14, 14);
      ctx.fillStyle = '#aba095';
      ctx.fillRect(1, 1, 14, 2);
      ctx.fillRect(1, 1, 2, 14);
      ctx.fillStyle = '#4d453f';
      ctx.fillRect(1, 13, 14, 2);
      ctx.fillRect(13, 1, 2, 14);
      // Recessed center emblem
      ctx.fillStyle = '#5c534c';
      ctx.fillRect(4, 4, 8, 8);
      ctx.fillStyle = '#8f8479';
      ctx.fillRect(5, 5, 6, 6);
      ctx.fillStyle = '#38322c';
      ctx.fillRect(7, 7, 2, 2);
    } else if (kind === 'spring') {
      // Metallic bounce pad with glowing red top cushion
      ctx.fillStyle = '#181425';
      ctx.fillRect(2, 6, 12, 10);
      // Coiled spring
      ctx.fillStyle = '#9aa8bd';
      ctx.fillRect(4, 10, 8, 2);
      ctx.fillRect(5, 13, 6, 2);
      ctx.fillStyle = '#4a5568';
      ctx.fillRect(4, 12, 8, 1);
      // Red cushioned top
      ctx.fillStyle = '#d92638';
      ctx.fillRect(3, 7, 10, 3);
      ctx.fillStyle = '#ff7b89';
      ctx.fillRect(3, 7, 10, 1);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(6, 8, 4, 1);
    } else if (kind === 'web') {
      // Delicate radial pixel-art cobweb
      ctx.strokeStyle = 'rgba(220, 232, 242, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(16, 16);
      ctx.moveTo(16, 0); ctx.lineTo(0, 16);
      ctx.moveTo(8, 0); ctx.lineTo(8, 16);
      ctx.moveTo(0, 8); ctx.lineTo(16, 8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 248, 255, 0.45)';
      ctx.strokeRect(3.5, 3.5, 9, 9);
      ctx.strokeRect(6.5, 6.5, 3, 3);
    } else if (kind === 'rope' || kind === 'rope_top') {
      // 16-bit SNES braided hemp rope with dark outline & knotted anchor at top
      ctx.fillStyle = '#1f120b';
      ctx.fillRect(6, 0, 4, 16);
      ctx.fillStyle = '#a87638';
      ctx.fillRect(7, 0, 2, 16);
      // Twisted braided rope highlights
      for (let y = 0; y < 16; y += 4) {
        ctx.fillStyle = '#f2d394';
        ctx.fillRect(7, y, 2, 2);
        ctx.fillStyle = '#754d20';
        ctx.fillRect(8, y + 2, 1, 2);
      }
      if (kind === 'rope_top') {
        // Coiled anchor knot / iron piton at top of rope shaft
        ctx.fillStyle = '#1f120b';
        ctx.fillRect(4, 0, 8, 5);
        ctx.fillStyle = '#d9a85b';
        ctx.fillRect(5, 1, 6, 3);
        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(6, 1, 4, 1);
      }
    }

    this.cache.set(key, c);
    return c;
  }
}
