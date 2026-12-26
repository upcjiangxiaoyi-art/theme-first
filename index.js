// 美化秒出：iPhone / iPad 的浏览器（WebKit）会等美化开头的 @import 下载完，才让整份美化生效；
// 字体网站一慢，进酒馆就要光着等好几秒。这里把那几句挪到紧挨着的另一个 <style> 里去拉，美化先出来。
//
// 只改页面上的 <style id="custom-style">，不碰美化文件、「自定义 CSS」输入框和设置。

const STYLE_ID = 'custom-style';
const LATE_ID = 'theme-first-imports';
const MARK = ':root{--theme-first:1}';   // 记号：页面上读得到它，就说明美化真的显示出来了

const seconds = () => performance.now() / 1000;
const isShown = () => !!getComputedStyle(document.documentElement).getPropertyValue('--theme-first');

/** 给扩展面板看的记录，只留在这个页面里 */
export const log = { version: '0.2.0', start: 0, ready: 0, shown: 0, imports: [], arrived: 0, plan: '', slow: [] };

let handled = null;   // 已经处理过的那份样式；酒馆每次重新套用美化，浏览器都会换一份新的

/** 美化开头真正算数的 @import（连同夹在中间的 @layer 顺序），直接问浏览器，不自己认文字 */
function leadingImports(sheet) {
    const rules = [...sheet.cssRules];
    const end = rules.findIndex((r) => !(r instanceof CSSImportRule || (globalThis.CSSLayerStatementRule && r instanceof CSSLayerStatementRule)));
    return (end < 0 ? rules : rules.slice(0, end)).map((rule, index) => ({ index, text: rule.cssText, isImport: rule instanceof CSSImportRule }));
}

function update() {
    const style = document.getElementById(STYLE_ID);
    const sheet = style?.sheet;
    if (!sheet || sheet === handled) return;
    handled = sheet;

    const leading = leadingImports(sheet);
    const imports = leading.filter((r) => r.isImport);
    log.imports = imports.map((r) => r.text);
    // 只从浏览器里摘走规则，<style> 里的文字不动：别的扩展（比如柏宝箱）会拿它和原文逐字比对
    for (const { index } of imports.reverse()) sheet.deleteRule(index);
    if (sheet.cssRules.length) sheet.insertRule(MARK, sheet.cssRules.length);

    loadLater(style, imports.length ? leading.map((r) => r.text).join('\n') : '');
    nudge(style);
    log.plan = imports.length ? '摘走外链' : '不用处理';

    // 有的系统版本摘走以后还是会等。那就在原文前面加一句：按 CSS 的规矩，后面的 @import 就不算数了
    if (imports.length && sheet.cssRules.length && !isShown()) {
        style.textContent = `@namespace theme-first "theme-first";${MARK}\n${style.textContent}`;
        handled = style.sheet;
        nudge(style);
        log.plan = '改用备用办法';
    }
}

/** 把摘下来的外链放到旁边单独去拉。必须放在美化前面：全部下载完以后，谁盖住谁才和原来一样 */
function loadLater(style, text) {
    const old = document.getElementById(LATE_ID);
    // 链接没变就留着，不重新拉（比如正在改自定义 CSS，或者换到同字体的美化），免得字体闪
    if (text && old?.textContent === text && !old.dataset.failed) return;
    old?.remove();
    log.arrived = 0;
    if (!text) return;
    const next = document.createElement('style');
    next.id = LATE_ID;
    next.textContent = text;
    next.onload = () => { log.arrived = seconds(); };
    next.onerror = () => { next.dataset.failed = '1'; log.arrived = -1; };
    style.before(next);
}

/**
 * 页面上只要还有别的样式没下载完（比如别的扩展的字体链接），WebKit 就不急着显示刚改过的美化。
 * 放一个空的 <style> 再拿走，它就会马上重新算一遍。
 */
function nudge(style) {
    const empty = document.createElement('style');
    style.before(empty);
    empty.remove();
}

const isTheme = (node) => node?.id === STYLE_ID || node?.parentNode?.id === STYLE_ID;

/** 第一次进来时，记下美化是第几秒出来的。看到了就停，最多看一分钟 */
function watchFirstShow() {
    if (isShown()) log.shown = seconds();
    else if (seconds() - log.start < 60) setTimeout(watchFirstShow, 250);
    else log.shown = -1;
}

function start() {
    log.start = seconds();
    update();
    new MutationObserver((records) => {
        if (!records.some((r) => isTheme(r.target) || [...r.addedNodes].some(isTheme))) return;
        try {
            update();
        } catch (error) {
            console.warn('[美化秒出] 这次没处理成，美化按酒馆原来的方式显示', error);
        }
    }).observe(document.head, { childList: true, subtree: true, characterData: true });
}

try {
    start();
    watchFirstShow();
    import('./panel.js').then((m) => m.addPanel(log)).catch((error) => console.warn('[美化秒出] 状态栏没加上，不影响美化', error));
} catch (error) {
    console.error('[美化秒出] 没启动起来，美化按酒馆原来的方式显示', error);
}
