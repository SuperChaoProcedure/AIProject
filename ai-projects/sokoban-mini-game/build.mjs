// 构建脚本：同一份源码打出两个产物
// - game.js          微信小游戏入口，和 game.json 一起放在项目根目录，微信开发者工具直接打开本项目目录
// - web/preview.js   浏览器预览页，不开开发者工具也能看效果
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const common = { entryPoints: [root + 'src/main.ts'], bundle: true, target: 'es2017', logLevel: 'info' };

await esbuild.build({ ...common, outfile: root + 'game.js', format: 'iife', minify: true });
await esbuild.build({ ...common, outfile: root + 'web/preview.js', format: 'iife', minify: true });

console.log('build done: game.js (小游戏)  web/preview.js (浏览器预览)');
