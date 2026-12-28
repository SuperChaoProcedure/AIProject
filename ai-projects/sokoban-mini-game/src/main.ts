import { App, Scene } from './app';
import { loadProgress } from './core/progress';
import rawLevels from './data/levels.json';
import { createPlatform } from './platform';
import { PlayScene } from './scenes/play';
import { SelectScene } from './scenes/select';

const platform = createPlatform();
const progress = loadProgress(platform.getStorage, rawLevels.length);
const app = new App(platform, progress, rawLevels.length);

// 浏览器预览时可以用 index.html?level=12 直接打开某一关
let start: Scene = new SelectScene(app);
if (typeof location !== 'undefined') {
  const n = parseInt(new URLSearchParams(location.search).get('level') ?? '', 10);
  if (n >= 1 && n <= rawLevels.length) start = new PlayScene(app, n - 1);
}
app.go(start);
app.start();
