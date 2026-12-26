import test from 'node:test';
import assert from 'node:assert/strict';
import { splitImports } from '../split.js';

const G = 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;700&display=swap';
const same = (css) => assert.deepEqual(splitImports(css), { imports: '', css });
const cut = (css, imports, rest) => assert.deepEqual(splitImports(css), { imports, css: rest });

test('网址里带分号也整句挪走', () => { cut(`@import url('${G}');body{}`, `@import url('${G}');\n`, 'body{}'); cut(`@import url(${G});a{}`, `@import url(${G});\n`, 'a{}'); });
test('前面有注释', () => cut('/* 作者 @import */\n@import "https://a/b.css";\n.a{}', '@import "https://a/b.css";\n', '/* 作者 @import */\n\n.a{}'));
test('好几句、带条件、大写', () => cut('@import url("a");@IMPORT URL("b") screen;x{}', '@import url("a");\n@IMPORT URL("b") screen;\n', 'x{}'));
test('最后一句没写分号', () => cut('@import url("a")', '@import url("a");\n', ''));
test('层的先后两边都留', () => cut('@layer a, b;@import url("x") layer(a);y{}', '@layer a, b;\n@import url("x") layer(a);\n', '@layer a, b;y{}'));
test('不该动的一个字都不动', () => ['', 'body{color:red}', 'x{}@import url("a");', '@layer a;\nx{}', '/*没写完 @import url("a");', '@import url("a" body{}', '@importx "a";', '@font-face{src:url("a")}'].forEach(same));
test('空值', () => { assert.deepEqual(splitImports(undefined), { imports: '', css: '' }); assert.deepEqual(splitImports(null), { imports: '', css: '' }); });
test('很长的怪内容不会卡', () => { const t = Date.now(); for (const s of ['/*'.repeat(2e5), `@import url(${'a'.repeat(1e6)}`, `@import "x" ${' '.repeat(2e5)}{`, `${'/**/'.repeat(5000)}x{}`]) splitImports(s); assert.ok(Date.now() - t < 1000, `${Date.now() - t} 毫秒`); });
