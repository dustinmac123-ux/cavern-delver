import { FIXED_DT, VIEW_H, VIEW_W } from './engine/Constants';
import { Game } from './Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

canvas.width = VIEW_W;
canvas.height = VIEW_H;
ctx.imageSmoothingEnabled = false;

function resizeCanvas(): void {
  const scaleX = window.innerWidth / VIEW_W;
  const scaleY = window.innerHeight / VIEW_H;
  const scale = Math.max(1, Math.min(scaleX, scaleY));
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const game = new Game();

let lastTime = performance.now();
let accumulator = 0;

function frame(now: number): void {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += rawDt;

  while (accumulator >= FIXED_DT) {
    game.update(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  ctx.imageSmoothingEnabled = false;
  game.render(ctx);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
