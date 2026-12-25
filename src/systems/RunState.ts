export interface RunState {
  seed: string;
  stage: number; // 1..16 (1-1 to 4-4)
  hp: number;
  maxHp: number;
  bombs: number;
  ropes: number;
  gold: number;
  levelGold: number;
  kills: number;
  totalTime: number;
  levelTime: number;
  shopkeeperAggro: boolean;
  companionRescued: boolean;
  olmecDefeated: boolean;
  causeOfDeath: string;

  // Passive items
  springShoes: boolean;
  spikeShoes: boolean;
  climbingGloves: boolean;
  cape: boolean;
  jetpack: boolean;
  paste: boolean;
  compass: boolean;
  spectacles: boolean;
  udjatEye: boolean;
  kapala: boolean;
  kapalaBlood: number; // 0..7 -> heals +1 HP at 7
  kaliFavor: number;
  kaliRewardTier: number; // 0 = none, 1 = item granted (8+), 2 = kapala granted (16+)

  // Active held weapon/tool (persists across levels!)
  heldTool: 'shotgun' | 'mattock' | 'boomerang' | null;
  mattockUses: number;
}

export function createNewRun(seed: string): RunState {
  return {
    seed,
    stage: 1,
    hp: 4,
    maxHp: 12,
    bombs: 4,
    ropes: 4,
    gold: 0,
    levelGold: 0,
    kills: 0,
    totalTime: 0,
    levelTime: 0,
    shopkeeperAggro: false,
    companionRescued: false,
    olmecDefeated: false,
    causeOfDeath: '',

    springShoes: false,
    spikeShoes: false,
    climbingGloves: false,
    cape: false,
    jetpack: false,
    paste: false,
    compass: false,
    spectacles: false,
    udjatEye: false,
    kapala: false,
    kapalaBlood: 0,
    kaliFavor: 0,
    kaliRewardTier: 0,

    heldTool: null,
    mattockUses: 0,
  };
}

export interface HighScore {
  bestGold: number;
  bestStage: number;
  wins: number;
}

const SCORE_KEY = 'cavern_delver_scores_v1';

export function loadHighScore(): HighScore {
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bestGold: Number(parsed.bestGold) || 0,
        bestStage: Number(parsed.bestStage) || 1,
        wins: Number(parsed.wins) || 0,
      };
    }
  } catch {
    // ignore
  }
  return { bestGold: 0, bestStage: 1, wins: 0 };
}

export function saveHighScore(run: RunState, won: boolean): HighScore {
  const cur = loadHighScore();
  const next: HighScore = {
    bestGold: Math.max(cur.bestGold, run.gold),
    bestStage: Math.max(cur.bestStage, run.stage),
    wins: cur.wins + (won ? 1 : 0),
  };
  try {
    localStorage.setItem(SCORE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
