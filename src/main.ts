import { Game } from './game';
import { LEVELS } from './levels';

const game = new Game(document.getElementById('view') as HTMLCanvasElement);
const q = new URLSearchParams(location.search);
// 開發用：?level=2 直接從第二關開始（不影響存檔以外的資料）
if (q.has('level')) game.save.level = Math.min(LEVELS.length - 1, Math.max(0, Number(q.get('level')) - 1));
if (import.meta.env.DEV || q.has('debug')) (window as unknown as { game: Game }).game = game;
game.init();
