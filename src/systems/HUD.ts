import { GHOST_SPAWN_SECONDS, VIEW_H, VIEW_W } from '../engine/Constants';
import { SpriteRenderer } from '../graphics/SpriteAtlas';
import { BIOMES, getBiomeForStage, getStageLabel } from '../world/Biomes';
import { HighScore, RunState } from './RunState';

export class HUD {
  static renderInGame(
    ctx: CanvasRenderingContext2D,
    run: RunState,
    exitPos: { x: number; y: number },
    playerPos: { x: number; y: number },
    ox: number,
    oy: number,
    bannerText: string,
    bannerTimer: number,
    muted: boolean
  ): void {
    // Top translucent bar
    ctx.fillStyle = 'rgba(12, 8, 6, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, 18);
    ctx.fillStyle = 'rgba(242, 182, 61, 0.28)';
    ctx.fillRect(0, 18, VIEW_W, 1);

    ctx.font = 'bold 8px monospace';
    ctx.textBaseline = 'middle';

    // Hearts / HP
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(6, 5, 7, 7);
    ctx.fillStyle = '#ff7b89';
    ctx.fillRect(7, 6, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${run.hp}`, 16, 9);

    // Bombs
    ctx.fillStyle = '#5a6988';
    ctx.fillRect(36, 5, 6, 7);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(39, 3, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${run.bombs}`, 45, 9);

    // Ropes
    ctx.fillStyle = '#d9b573';
    ctx.fillRect(64, 5, 6, 7);
    ctx.fillStyle = '#8c6230';
    ctx.fillRect(65, 8, 4, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${run.ropes}`, 73, 9);

    // Gold
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`$${run.gold}`, 94, 9);

    // Passive item badges
    let ix = 148;
    const drawBadge = (label: string, bg: string) => {
      if (ix > VIEW_W - 125) return;
      ctx.fillStyle = bg;
      ctx.fillRect(ix, 4, 11, 9);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 6px monospace';
      ctx.fillText(label, ix + 1, 9);
      ix += 13;
    };
    if (run.springShoes) drawBadge('SP', '#38b764');
    if (run.spikeShoes) drawBadge('SK', '#738299');
    if (run.climbingGloves) drawBadge('GL', '#d96b27');
    if (run.cape) drawBadge('CP', '#b81d2c');
    if (run.jetpack) drawBadge('JP', '#5a8bbd');
    if (run.paste) drawBadge('PS', '#88c9e8');
    if (run.compass) drawBadge('CM', '#c99a3b');
    if (run.spectacles) drawBadge('EY', '#4982c9');
    if (run.udjatEye) drawBadge('UE', '#d99b1e');
    if (run.kapala) drawBadge(`K${run.kapalaBlood}`, '#b81d38');
    if (run.heldTool === 'shotgun') drawBadge('SG', '#6e4c30');
    if (run.heldTool === 'mattock') drawBadge(`M${run.mattockUses}`, '#8c7a6b');
    if (run.heldTool === 'boomerang') drawBadge('BM', '#b57b47');

    // Stage + Biome + Timer on right
    const biome = BIOMES[getBiomeForStage(run.stage)];
    const stageStr = `${getStageLabel(run.stage)} ${biome.name}`;
    const mins = Math.floor(run.levelTime / 60);
    const secs = Math.floor(run.levelTime % 60);
    const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
    const ghostSoon = run.levelTime > GHOST_SPAWN_SECONDS - 20;

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(stageStr, VIEW_W - 36, 9);
    ctx.fillStyle = ghostSoon ? '#ff4d4d' : '#c9b393';
    ctx.fillText(timeStr, VIEW_W - 6, 9);
    ctx.textAlign = 'left';

    if (muted) {
      ctx.fillStyle = '#888';
      ctx.fillText('MUTE', VIEW_W - 32, 26);
    }

    // Compass arrow pointing toward exit door
    if (run.compass) {
      const ex = exitPos.x - ox;
      const ey = exitPos.y - oy;
      if (ex < 0 || ex > VIEW_W || ey < 18 || ey > VIEW_H) {
        const ang = Math.atan2(exitPos.y - playerPos.y, exitPos.x - playerPos.x);
        const ax = Math.max(14, Math.min(VIEW_W - 14, VIEW_W / 2 + Math.cos(ang) * 145));
        const ay = Math.max(28, Math.min(VIEW_H - 14, VIEW_H / 2 + Math.sin(ang) * 84));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Center announcement banner
    if (bannerTimer > 0 && bannerText) {
      const alpha = Math.min(1, bannerTimer * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      const bw = Math.min(VIEW_W - 24, Math.max(180, bannerText.length * 6 + 20));
      ctx.fillStyle = 'rgba(10, 6, 4, 0.78)';
      ctx.fillRect(VIEW_W / 2 - bw / 2, 30, bw, 20);
      ctx.strokeStyle = '#f2b63d';
      ctx.lineWidth = 1;
      ctx.strokeRect(VIEW_W / 2 - bw / 2, 30, bw, 20);
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe58f';
      ctx.fillText(bannerText, VIEW_W / 2, 40);
      ctx.restore();
      ctx.textAlign = 'left';
    }
  }

  static renderTitle(
    ctx: CanvasRenderingContext2D,
    seed: string,
    highScore: HighScore,
    time: number
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#24140d');
    grad.addColorStop(1, '#0d0705');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Decorative cave silhouette blocks
    ctx.fillStyle = '#331d13';
    for (let x = 0; x < VIEW_W; x += 24) {
      const h = 14 + Math.round(Math.sin(x * 0.2) * 6);
      ctx.fillRect(x, 0, 24, h);
      ctx.fillRect(x, VIEW_H - 16, 24, 16);
    }

    // Torches flanking title
    SpriteRenderer.drawTorch(ctx, 76, 52, time);
    SpriteRenderer.drawTorch(ctx, VIEW_W - 76, 52, time);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Title
    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = '#4a240e';
    ctx.fillText('CAVERN DELVER', VIEW_W / 2 + 2, 48);
    ctx.fillStyle = '#f2b63d';
    ctx.fillText('CAVERN DELVER', VIEW_W / 2, 46);

    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#d9b589';
    ctx.fillText('4 BIOMES • SHOPS & RELICS • OLMEC BOSS', VIEW_W / 2, 66);

    // Explorer preview
    SpriteRenderer.drawExplorer(ctx, VIEW_W / 2 - 24, 92, 1, time, 'run', true, false, false, false, false);
    SpriteRenderer.drawPickup(ctx, VIEW_W / 2 + 24, 92, 'idol', time);

    // Start prompt
    if (Math.sin(time * 5) > -0.2) {
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#ffe566';
      ctx.fillText('PRESS [SPACE / Z / ENTER / A] TO DELVE', VIEW_W / 2, 122);
    }

    ctx.font = '7px monospace';
    ctx.fillStyle = '#b8a28c';
    ctx.fillText(`SEED: ${seed}  (Press [R] for New Seed)`, VIEW_W / 2, 140);
    ctx.fillText(
      `BEST GOLD: $${highScore.bestGold}  •  FURTHEST: ${getStageLabel(highScore.bestStage)}  •  WINS: ${highScore.wins}`,
      VIEW_W / 2,
      154
    );

    // Compact controls reference
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(20, 166, VIEW_W - 40, 34);
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText('MOVE: Arrows/WASD  JUMP: Z/Space  WHIP: X/J  BOMB: C/L  ROPE: V/I', VIEW_W / 2, 177);
    ctx.fillText('PICK UP: Down+X  DOOR/BUY: E/Up  SPRINT: Shift  PAUSE: Esc  MUTE: M', VIEW_W / 2, 190);

    ctx.textAlign = 'left';
  }

  static renderLevelClear(ctx: CanvasRenderingContext2D, run: RunState, time: number): void {
    ctx.fillStyle = 'rgba(12, 8, 6, 0.9)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#ffe066';
    ctx.fillText(`STAGE ${getStageLabel(run.stage)} CLEARED!`, VIEW_W / 2, 46);

    const nextBiome = BIOMES[getBiomeForStage(Math.min(16, run.stage + 1))];
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#d9b589';
    ctx.fillText(`NEXT: ${getStageLabel(Math.min(16, run.stage + 1))} ${nextBiome.name}`, VIEW_W / 2, 68);

    ctx.font = '9px monospace';
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(`LEVEL GOLD:  +$${run.levelGold}`, VIEW_W / 2, 98);
    ctx.fillText(`TOTAL GOLD:   $${run.gold}`, VIEW_W / 2, 114);
    if (run.companionRescued) {
      ctx.fillStyle = '#ff6b8b';
      ctx.fillText('COMPANION RESCUED!  +1 HP', VIEW_W / 2, 134);
    }

    if (Math.sin(time * 5) > -0.2) {
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#ffe566';
      ctx.fillText('PRESS [SPACE / Z / ENTER] TO CONTINUE', VIEW_W / 2, 172);
    }
    ctx.textAlign = 'left';
  }

  static renderEndScreen(
    ctx: CanvasRenderingContext2D,
    run: RunState,
    highScore: HighScore,
    victory: boolean,
    time: number
  ): void {
    ctx.fillStyle = victory ? 'rgba(24, 18, 6, 0.92)' : 'rgba(20, 6, 6, 0.9)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = victory ? '#ffe066' : '#ff4d4d';
    ctx.fillText(victory ? 'VICTORY! OLMEC DEFEATED!' : 'YOU PERISHED', VIEW_W / 2, 46);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(
      victory ? 'You escaped the Temple with the treasure!' : `Cause: ${run.causeOfDeath || 'Cavern Hazard'}`,
      VIEW_W / 2,
      70
    );

    ctx.font = '9px monospace';
    ctx.fillStyle = '#d9b589';
    ctx.fillText(`STAGE REACHED: ${getStageLabel(run.stage)}  •  SEED: ${run.seed}`, VIEW_W / 2, 98);
    ctx.fillText(`FINAL GOLD: $${run.gold}  (BEST: $${highScore.bestGold})`, VIEW_W / 2, 114);
    ctx.fillText(`ENEMIES DEFEATED: ${run.kills}  •  TIME: ${Math.floor(run.totalTime)}s`, VIEW_W / 2, 130);

    if (Math.sin(time * 5) > -0.2) {
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#ffe566';
      ctx.fillText('PRESS [SPACE / R] NEW RUN  •  [ESC] TITLE', VIEW_W / 2, 174);
    }
    ctx.textAlign = 'left';
  }

  static renderPause(ctx: CanvasRenderingContext2D, run: RunState): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#ffe066';
    ctx.fillText('PAUSED', VIEW_W / 2, 78);
    ctx.font = '9px monospace';
    ctx.fillStyle = '#f4e6c8';
    ctx.fillText(`SEED: ${run.seed}`, VIEW_W / 2, 102);
    ctx.fillText('[ESC / P] Resume  •  [R] Restart  •  [M] Mute', VIEW_W / 2, 126);
    ctx.textAlign = 'left';
  }
}
