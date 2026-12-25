import { FIXED_DT, VIEW_H, VIEW_W } from './engine/Constants';
import { Game } from './Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

canvas.width = VIEW_W;
canvas.height = VIEW_H;
ctx.imageSmoothingEnabled = false;

function resizeCanvas(): void {
  const isMobileEdition =
    document.body.dataset.mobile === '1' ||
    window.location.pathname.includes('/mobile') ||
    new URLSearchParams(window.location.search).get('mobile') === '1';
  const isPortraitPhone = isMobileEdition && window.innerHeight > window.innerWidth && window.innerWidth <= 900;
  const maxW = window.innerWidth;
  const maxH = isPortraitPhone ? window.innerHeight * 0.54 : window.innerHeight;
  const scaleX = maxW / VIEW_W;
  const scaleY = maxH / VIEW_H;
  const scale = Math.max(0.5, Math.min(scaleX, scaleY));
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const game = new Game(canvas);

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
