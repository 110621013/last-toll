import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** 兩種模式各有自己的網址，貼連結時顯示 public/og.jpg（遊戲不會載入它）。GitHub Pages 會分大小寫，所以常見的寫法都放一份 */
const SITE = 'https://110621013.github.io/last-toll/';
const ROUTES = [
  { paths: [''], title: '殘鐘 Last Toll', text: '同一個世界，兩種死法：拿劍的魂系模式，拿槍的射擊模式。打開瀏覽器就能玩。' },
  { paths: ['Soulslike', 'soulslike'], title: '殘鐘 Last Toll｜魂系模式', text: '打開瀏覽器就能玩的魂系動作遊戲。六關、六個頭目，每敲一聲鐘就忘掉一段。' },
  { paths: ['fps', 'FPS'], title: '殘鐘 Last Toll｜射擊模式', text: '在魂系世界裡拿 AK。十把槍、自由改裝、滑鏟，打開瀏覽器就能玩。' },
];
const routes = (): Plugin => {
  let out = 'dist';
  return {
    name: 'mode-routes', apply: 'build', enforce: 'post', configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      const html = readFileSync(`${out}/index.html`, 'utf8');
      for (const r of ROUTES) for (const p of r.paths) {
        const head = `<title>${r.title}</title>\n<meta name="description" content="${r.text}">\n<meta property="og:title" content="${r.title}">\n<meta property="og:description" content="${r.text}">\n<meta property="og:type" content="website">\n<meta property="og:url" content="${SITE}${r.paths[0] && `${r.paths[0]}/`}">\n<meta property="og:image" content="${SITE}og.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">`;
        mkdirSync(`${out}/${p}`, { recursive: true }); writeFileSync(`${out}/${p}/index.html`, html.replace('<title>殘鐘 Last Toll</title>', () => head));
      }
    },
  };
};

// 打包成單一 HTML：直接雙擊 dist/index.html 就能玩，也能放上 GitHub Pages
export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), routes()],
  build: { chunkSizeWarningLimit: 2000 },
});
