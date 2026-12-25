import { BiomeId } from '../engine/Constants';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  bgTop: string;
  bgBottom: string;
  wallColor: string;
  rubbleA: string;
  rubbleB: string;
  enemies: string[];
  goldMult: number;
  darkChance: number;
}

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  mines: {
    id: 'mines',
    name: 'THE MINES',
    bgTop: '#241711',
    bgBottom: '#160d09',
    wallColor: '#362217',
    rubbleA: '#7a4d2f',
    rubbleB: '#5e3922',
    enemies: ['snake', 'bat', 'spider', 'caveman'],
    goldMult: 1,
    darkChance: 0.14,
  },
  jungle: {
    id: 'jungle',
    name: 'THE JUNGLE',
    bgTop: '#162619',
    bgBottom: '#0d1710',
    wallColor: '#213825',
    rubbleA: '#4d6b38',
    rubbleB: '#384f29',
    enemies: ['frog', 'fire_frog', 'mantrap', 'tikiman', 'bat'],
    goldMult: 1.4,
    darkChance: 0.16,
  },
  ice: {
    id: 'ice',
    name: 'ICE CAVES',
    bgTop: '#112236',
    bgBottom: '#091321',
    wallColor: '#1b3552',
    rubbleA: '#6e9bc2',
    rubbleB: '#a8d4f5',
    enemies: ['yeti', 'ufo', 'alien'],
    goldMult: 1.8,
    darkChance: 0.08,
  },
  temple: {
    id: 'temple',
    name: 'THE TEMPLE',
    bgTop: '#2b1e10',
    bgBottom: '#1a1108',
    wallColor: '#422e18',
    rubbleA: '#b88d4b',
    rubbleB: '#8f6932',
    enemies: ['mummy', 'anubis', 'hawkman', 'caveman'],
    goldMult: 2.3,
    darkChance: 0.18,
  },
};

export function getBiomeForStage(stage: number): BiomeId {
  // Stages 1..16 -> 1-1..4-4
  const idx = Math.min(3, Math.floor((stage - 1) / 4));
  return (['mines', 'jungle', 'ice', 'temple'] as BiomeId[])[idx];
}

export function getStageLabel(stage: number): string {
  const world = Math.min(4, Math.floor((stage - 1) / 4) + 1);
  const sub = ((stage - 1) % 4) + 1;
  return `${world}-${sub}`;
}
