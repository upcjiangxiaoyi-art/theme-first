// 美化秒出：iPhone / iPad 的浏览器（WebKit）会等美化开头的 @import 下载完，才让整份美化生效；
// 字体网站一慢，进酒馆就要光着等好几秒。这里把那几句挪到紧挨着的另一个 <style> 里去拉，美化先出来。
//
// 只改页面上的 <style id="custom-style">，不碰美化文件、「自定义 CSS」输入框和设置。
// 新的 <style> 必须放在美化前面：全部下载完以后，谁盖住谁和原来完全一样。
import { splitImports } from './split.js';

const STYLE_ID = 'custom-style';
const LATE_ID = 'theme-first-imports';

let shown = null;   // 我们写进去的正文；酒馆再写新的，就和它对不上了
let settled = null; // 已经下载完（或失败）的那个 <style>

function update() {
    const style = document.getElementById(STYLE_ID);
    const late = document.getElementById(LATE_ID);
    const text = style?.textContent ?? '';
    if (style && text === shown) return;

    const { imports, css } = splitImports(text);
    shown = null;
    if (!imports) {
        late?.remove();
        return;
    }
    shown = css;
    style.textContent = css;
    // 下载完了、链接也没变，就留着不动（比如正在改自定义 CSS），免得字体闪。
    // 还在下载的必须换一个新的：WebKit 会把后来的改动一起压到旧的那个下载完才显示。
    if (late && late === settled && late.textContent === imports && late.nextElementSibling === style) return;
    late?.remove();
    const next = document.createElement('style');
    next.id = LATE_ID;
    next.textContent = imports;
    next.onload = next.onerror = () => { settled = next; };
    style.before(next);
}

const isTheme = (node) => node?.id === STYLE_ID || node?.parentNode?.id === STYLE_ID;

function start() {
    update();
    new MutationObserver((records) => {
        const touched = records.some((r) => isTheme(r.target) || [...r.addedNodes, ...r.removedNodes].some((n) => n.id === STYLE_ID));
        if (touched) update();
    }).observe(document.head, { childList: true, subtree: true, characterData: true });
}

try {
    start();
} catch (error) {
    console.error('[美化秒出] 没启动起来，美化按酒馆原来的方式显示', error);
}
