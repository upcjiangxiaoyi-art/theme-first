// 扩展面板里的一小块状态，出问题时截一张图就能看出卡在哪。只显示，不联网、不保存。

const fix = (n) => `${n.toFixed(1)} 秒`;
const when = (n) => (n > 0 ? `第 ${fix(n)}` : n < 0 ? '没等到' : '还没有');

/** 只写外面的网站名和文件名，自己酒馆的地址不写出来 */
function short(text) {
    const link = /(?:https?:)?\/\/[^"')\s]+/.exec(text)?.[0];
    if (!link) return '酒馆自己的文件';
    try {
        const url = new URL(link, location.href);
        if (url.origin === location.origin) return '酒馆自己的文件';
        const path = url.pathname.length > 40 ? `…${url.pathname.slice(-40)}` : url.pathname;
        return url.hostname + path;
    } catch {
        return '看不懂的链接';
    }
}

function watchSlowSites(log) {
    if (!globalThis.PerformanceObserver) return;
    const seen = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
            if (e.duration < 1000 || e.name.startsWith(location.origin) || !/^https?:/.test(e.name)) continue;
            log.slow.push({ name: short(e.name), took: e.duration / 1000 });
            log.slow.sort((a, b) => b.took - a.took).splice(6);
        }
    });
    seen.observe({ type: 'resource', buffered: true });
    setTimeout(() => seen.disconnect(), 90000);
}

function lines(log) {
    const { powerUserSettings: p } = SillyTavern.getContext();
    const css = String(p?.custom_css ?? '');
    const off = p?.custom_css_enabled === false;
    return [
        `版本 ${log.version}${log.plan ? `，${log.plan}` : ''}`,
        `美化：${p?.theme || '没选'}，自定义 CSS ${css.length} 字${off ? '（酒馆里关着）' : ''}`,
        `开始工作：${when(log.start)}`,
        `酒馆界面：${when(log.ready)}`,
        `美化出来：${when(log.shown)}`,
        log.imports.length ? `挪开的外链 ${log.imports.length} 条，到齐：${when(log.arrived)}` : '这个美化开头没有外链',
        ...log.imports.map((i) => `· ${short(i)}`),
        ...(log.slow.length ? ['等得久的网站：', ...log.slow.map((s) => `· ${s.name}（${fix(s.took)}）`)] : []),
    ];
}

export function addPanel(log) {
    watchSlowSites(log);
    const { eventSource, event_types } = SillyTavern.getContext();
    eventSource.on(event_types.APP_READY, () => { log.ready ||= performance.now() / 1000; });

    const box = document.createElement('div');
    box.id = 'theme_first_panel';
    box.innerHTML = `<div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header"><b>美化秒出</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
        <div class="inline-drawer-content"><div class="theme-first-lines" style="white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6"></div></div>
    </div>`;
    const out = box.querySelector('.theme-first-lines');
    const show = () => { out.textContent = lines(log).join('\n'); };
    box.querySelector('.inline-drawer-toggle').addEventListener('click', show);
    show();
    (document.getElementById('extensions_settings2') ?? document.getElementById('extensions_settings'))?.append(box);
}
