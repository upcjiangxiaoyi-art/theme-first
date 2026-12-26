// 把美化 CSS 开头的 @import 和正文分开。
// 只认开头那几句：写在正文后面的 @import 浏览器本来就不理，不能因为挪动反而生效。
const SKIP = /^(?:\s+|\/\*[\s\S]*?\*\/|@charset\s+(?:"[^"]*"|'[^']*')\s*;)/i;
const LAYER = /^@layer\s+[\w\s.,-]+;/i;
const IMPORT = /^@import\s+(?:url\(\s*(?:"[^"]*"|'[^']*'|[^)"']*)\s*\)|"[^"]*"|'[^']*')[^;"'{}]*(?:;|$)/i;

/**
 * @param {string} css 美化的「自定义 CSS」原文
 * @returns {{ imports: string, css: string }} imports 是要单独去拉的那几句，没有就是空字符串
 */
export function splitImports(css) {
    let rest = String(css ?? '');
    let kept = '';
    let moved = '';
    let found = false;
    for (;;) {
        const skip = SKIP.exec(rest);
        if (skip) {
            kept += skip[0];
            rest = rest.slice(skip[0].length);
            continue;
        }
        const layer = LAYER.exec(rest);
        if (layer) {
            // 层的先后由第一次出现的地方决定，所以两边都留一份
            kept += layer[0];
            moved += `${layer[0]}\n`;
            rest = rest.slice(layer[0].length);
            continue;
        }
        const hit = IMPORT.exec(rest);
        if (!hit) break;
        found = true;
        moved += hit[0].endsWith(';') ? `${hit[0]}\n` : `${hit[0]};\n`;
        rest = rest.slice(hit[0].length);
    }
    return found ? { imports: moved, css: kept + rest } : { imports: '', css: String(css ?? '') };
}
