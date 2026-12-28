// 把 src/ 下的 CommonJS 模块拼成一个浏览器能直接加载的 web/bundle.js，不依赖第三方包
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const files = ['config.js', 'game.js', 'render.js', 'platform.js', 'main.js'];

const parts = files.map((file) => {
  const code = readFileSync(join(root, 'src', file), 'utf8');
  return `__defs[${JSON.stringify(file)}] = function (module, exports, require) {\n${code}\n};`;
});

const bundle = `(function () {
  var __defs = {};
  var __cache = {};
  function __req(name) {
    if (__cache[name]) return __cache[name].exports;
    var m = { exports: {} };
    __cache[name] = m;
    __defs[name](m, m.exports, function (id) { return __req(id.slice(2) + '.js'); });
    return m.exports;
  }
${parts.join('\n')}
  __req('main.js').boot();
})();
`;

writeFileSync(join(root, 'web', 'bundle.js'), bundle);
console.log('web/bundle.js written, ' + files.length + ' modules');
