// Draws the pictures of the README that change: the gaming graph (pictures/played.svg), the commit
// graph under it (pictures/commits.svg), the latest patch notes (pictures/notes.svg) and the made-up
// achievements (pictures/achievements.svg), each wide and for a phone. Everything comes from public
// pages: the play log of https://yozuryu.github.io/my-savepoint/, the projects' changelogs and releases.
//   node build/draw.mjs
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(HERE, '..', 'pictures');
const SITE = 'https://yozuryu.github.io/my-savepoint/data/', RAW = 'https://raw.githubusercontent.com/yozuryu/';
const ZONE = 'Asia/Jakarta', DAY = 864e5;

// ---- reading
async function get(url, { optional = false, ...opts } = {}) {
    for (let i = 0; ; i++) {
        const r = await fetch(url, opts).catch(e => ({ ok: false, status: e.message }));
        if (r.ok) return r;
        if (optional && r.status === 404) return null;
        if (i === 3) throw new Error(`${url}: ${r.status}`);
        await new Promise(done => setTimeout(done, 3000 * (i + 1)));
    }
}
const json = async (url, opts) => (await get(url, opts))?.json() ?? null;
const text = async url => (await get(url)).text();
const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const today = dayOf.format(new Date());

// The last 365 days: 0 nothing, 1 played or one unlock, 2 two or more, 3 four or more. Games left out
// of the site's own numbers are left out here too.
async function days() {
    const start = Date.parse(today) - 364 * DAY, list = async f => new Set((await json(`${SITE}hub/${f}-games.json`)).games);
    const [hidden, idle, farm] = await Promise.all(['hidden', 'idle', 'farm'].map(list));
    const unlocks = {}, minutes = {}, years = [];
    for (let y = new Date(start).getUTCFullYear() - 1; y <= +today.slice(0, 4); y++) years.push(y);
    await Promise.all(['ra', 'steam', 'xbox'].flatMap(p => years.map(async y => {
        const [h, s] = await Promise.all([json(`${SITE}${p}/history/${y}.json`, { optional: true }), json(`${SITE}${p}/playtime/${y}.json`, { optional: true })]);
        for (const u of h?.unlocks ?? []) {
            const k = `${p}:${u.g}`;
            if (!hidden.has(k) && !farm.has(k)) unlocks[dayOf.format(new Date(u.t))] = (unlocks[dayOf.format(new Date(u.t))] ?? 0) + 1;
        }
        for (const x of s?.sessions ?? []) {
            const k = `${p}:${x.gameId}`, d = dayOf.format(new Date(x.end));
            if (!hidden.has(k) && !farm.has(k) && !idle.has(k)) minutes[d] = (minutes[d] ?? 0) + x.minutes;
        }
    })));
    return Array.from({ length: 365 }, (_, i) => {
        const d = new Date(start + i * DAY).toISOString().slice(0, 10), u = unlocks[d] ?? 0;
        return u >= 4 ? 3 : u >= 2 ? 2 : u || minutes[d] ? 1 : 0;
    });
}

// GitHub's own contribution map. It only answers with a token; without one the last picture stays.
async function commits() {
    if (!process.env.GITHUB_TOKEN) return null;
    const query = '{user(login:"yozuryu"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{weekday contributionLevel}}}}}}';
    const r = await json('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }, body: JSON.stringify({ query }) });
    if (!r.data?.user) throw new Error(`contributions: ${JSON.stringify(r.errors)}`);
    const { totalContributions: total, weeks } = r.data.user.contributionsCollection.contributionCalendar;
    return { total, weeks: weeks.map(w => w.contributionDays.map(d => [d.weekday, ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(d.contributionLevel)])) };
}

// The newest entry of each project: when, and a line about it
async function notes() {
    const changelog = async repo => {
        const s = await text(`${RAW}${repo}/main/changelog.md`), m = s.match(/^## v(\d\d)\.(\d\d)\.(\d\d)[ \t]*(?:—[ \t]*(.+))?\n+(.*)/m);
        if (!m) throw new Error(`${repo}: no version in its changelog`);
        return { date: `20${m[1]}-${m[2]}-${m[3]}`, line: (m[4] ?? m[5]).trim() };
    };
    const token = process.env.GITHUB_TOKEN, release = async repo => {
        const r = await json(`https://api.github.com/repos/yozuryu/${repo}/releases/latest`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
        return { date: dayOf.format(new Date(r.published_at)), line: `Version ${r.tag_name.replace(/^v/, '')} is out` };
    };
    const all = await Promise.all([
        ['savepoint', 'Savepoint', changelog('my-savepoint')], ['emu-ra', 'Emu RetroAchievements', release('decky-emu-retroachievements')],
        ['cheevodex', 'Cheevodex', changelog('cheevodex')], ['home', 'My home page', changelog('yozuryu.github.io')],
    ].map(async ([icon, name, note]) => ({ icon, name, ...await note })));
    return all.sort((a, b) => b.date.localeCompare(a.date));
}
// As much of a line as fits: whole parts of the sentence first, then whole words
function fit(line, max) {
    const s = line.replace(/\*\*|`/g, '').replace(/[’‘]/g, "'").replace(/\.$/, '');
    if (s.length <= max) return s;
    const part = [...s.matchAll(/[,:.;] /g)].map(m => m.index).filter(i => i <= max && i > 12).pop();
    return part ? s.slice(0, part) : s.slice(0, max).replace(/\s+\S*$/, '') + '...';
}

// ---- drawing
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const font = (name, file, weight) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(HERE, file)).toString('base64')}) format('woff2');font-weight:${weight}}`;
const BASE = font('Ox', 'oxanium.woff2', '600 800') + font('Fg', 'figtree.woff2', '500 600') + 'text{fill:#fff}.o{font-family:Ox,sans-serif;font-weight:700}.f{font-family:Fg,sans-serif;font-weight:500}';
const STILL = '@media(prefers-reduced-motion:reduce){*{animation:none!important}}';
const svg = (w, h, title, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${css}</style>${body}</svg>\n`;
const save = (name, s) => fs.writeFileSync(path.join(OUT, name), s);

const SHADES = ['#2b5578', '#2f78b2', '#4aa9ee', '#a9dcff'], T0 = 700, SWEEP = 1300;
const first = new Date(Date.parse(today) - 364 * DAY).getUTCDay(), WEEKS = Math.ceil((365 + first) / 7);
function grid(levels, x, y, step, c) {
    const cell = i => `M${(x + Math.floor((i + first) / 7) * step).toFixed(2)} ${(y + (i + first) % 7 * step).toFixed(2)}h${c}v${c}h-${c}z`;
    let o = `<path d="${levels.map((_, i) => cell(i)).join('')}" fill="${SHADES[0]}"/>`;
    for (let w = 0; w < WEEKS; w++) {
        const lit = [1, 2, 3].map(l => { const d = levels.map((v, i) => v === l && Math.floor((i + first) / 7) === w ? cell(i) : '').join(''); return d && `<path d="${d}" fill="${SHADES[l]}"/>`; }).join('');
        o += `<g class="w" style="animation-delay:${T0 + Math.round(w * SWEEP / WEEKS)}ms">${lit}</g>`;
    }
    const n = 364 + first;
    return o + `<rect class="cur" style="--go:${((WEEKS - 1) * step).toFixed(2)}px" x="${x - 1}" y="${y - 1}" width="${c + 2}" height="${(6 * step + c + 2).toFixed(1)}" fill="#fff"/>`
        + `<rect class="now" x="${(x + Math.floor(n / 7) * step - 1.2).toFixed(2)}" y="${(y + n % 7 * step - 1.2).toFixed(2)}" width="${c + 2.4}" height="${c + 2.4}" fill="#f5d27a"/>`;
}
function played(levels) {
    const n = levels.filter(Boolean).length, title = `Wrong graph. This one's gaming: ${n} days played in the last year. Productivity is further down, allegedly.`;
    const css = BASE + `.card{animation:in 620ms cubic-bezier(.2,.9,.25,1) backwards}@keyframes in{0%{transform:translateY(-101%)}78%{transform:translateY(5px)}100%{transform:none}}`
        + `.pin{animation:pin 260ms backwards}@keyframes pin{from{fill:#33506a}40%{fill:#fff6d8}}.w{animation:w 420ms ease-out backwards}@keyframes w{from{opacity:0}}`
        + `.cur{opacity:0;animation:cu ${SWEEP}ms steps(${WEEKS - 1},end) ${T0}ms}@keyframes cu{from{opacity:.9;transform:none}to{opacity:.9;transform:translateX(var(--go))}}`
        + `.now{animation:w 200ms ${T0 + SWEEP}ms backwards,bl 1.6s steps(1) ${T0 + SWEEP + 400}ms infinite}@keyframes bl{50%{opacity:.15}}`
        + `.r{animation:r 460ms 450ms cubic-bezier(.2,.8,.2,1) backwards}@keyframes r{from{opacity:0;transform:translateY(8px)}}` + STILL;
    const card = (w, h, { x, size, small, line, gx, gy, step, c, pinY, pinX, pinEnd, pins }) => {
        const pw = (pinEnd - pinX - 8 * (pins - 1)) / pins;
        return svg(w, h, title, css, `<defs><clipPath id="c"><path d="M0 0H${w - 20}L${w} 20V${h}H0z"/></clipPath></defs><g clip-path="url(#c)"><g class="card"><path d="M0 0H${w - 20}L${w} 20V${h}H0z" fill="#17415f"/>`
            + `<g class="r"><text class="o" x="${x}" y="38" font-size="${size}">Wrong graph. This one's gaming.</text>` + [`${n} days played in the last year.`, 'Productivity is further down, allegedly.'].map((l, k) => `<text class="f" x="${x}" y="${38 + line + k * (line - 3)}" font-size="${small}" fill-opacity=".86">${l}</text>`).join('') + '</g>'
            + grid(levels, gx, gy, step, c)
            + Array.from({ length: pins }, (_, i) => `<rect class="pin" style="animation-delay:${640 + i * 26}ms" x="${(pinX + i * (pw + 8)).toFixed(1)}" y="${pinY}" width="${pw.toFixed(1)}" height="14" fill="${i < pins / 2 ? '#f5d27a' : '#e5b143'}"/>`).join('') + '</g></g>');
    };
    save('played.svg', card(880, 112, { x: 28, size: 20, small: 15, line: 24, gx: Math.round((880 - 26 - WEEKS * 8.4 + 1.6) * 10) / 10, gy: 22, step: 8.4, c: 6.8, pinY: 100, pinX: 28, pinEnd: 854, pins: 16 }));
    save('played-phone.svg', card(420, 186, { x: 20, size: 21, small: 16, line: 25, gx: 20, gy: 102, step: 7.2, c: 5.8, pinY: 172, pinX: 20, pinEnd: 398, pins: 9 }));
    return n;
}
// A commit travels along the branch at the foot; the weeks it passes turn green.
const GREENS = ['#1c3328', '#12633a', '#1f9149', '#37c75a', '#8cf29d'];
function committed({ total, weeks }) {
    const n = total.toLocaleString('en'), title = `Now this is the right graph lol. ${n} contributions in the last year. Also about games, somehow.`, GO = 1500, RUN = 2200;
    const css = BASE + `.r{animation:r 460ms 450ms cubic-bezier(.2,.8,.2,1) backwards}@keyframes r{from{opacity:0;transform:translateY(8px)}}.w{animation:w 420ms ease-out backwards}@keyframes w{from{opacity:0}}`
        + `.n{animation:n 320ms backwards}@keyframes n{from{fill:#2c5a43}45%{fill:#fff}}.l{stroke-dasharray:1;animation:l ${RUN}ms linear ${GO}ms backwards}@keyframes l{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}`
        + `.b{stroke-dasharray:1;animation:l 420ms linear backwards}.go{opacity:0;animation:go ${RUN}ms linear ${GO}ms}@keyframes go{from{opacity:1;transform:none}to{opacity:1;transform:translateX(var(--go))}}.end{animation:e 420ms ${GO + RUN}ms cubic-bezier(.2,.8,.2,1) backwards}@keyframes e{from{opacity:0;r:0}}` + STILL;
    const card = (w, h, { x, size, small, line, gx, gy, step, c, x0, x1, by, forks, dots }) => {
        const at = px => GO + Math.round((px - x0) / (x1 - x0) * RUN), cell = (i, d) => `M${(gx + i * step).toFixed(2)} ${(gy + d * step).toFixed(2)}h${c}v${c}h-${c}z`;
        const green = weeks.map((wk, i) => {
            const lit = [1, 2, 3, 4].map(l => { const d = wk.filter(v => v[1] === l).map(v => cell(i, v[0])).join(''); return d && `<path d="${d}" fill="${GREENS[l]}"/>`; }).join('');
            return lit && `<g class="w" style="animation-delay:${at(gx + i * step)}ms">${lit}</g>`;
        }).join('');
        const up = 11, gap = (x1 - x0) / (dots - 1), px = i => x0 + i * gap, top = new Set(forks.flatMap(([a, b]) => Array.from({ length: b - a - 1 }, (_, k) => a + 1 + k)));
        const branch = ([a, b]) => `M${px(a).toFixed(1)} ${by}C${(px(a) + gap * .55).toFixed(1)} ${by} ${(px(a) + gap * .45).toFixed(1)} ${by - up} ${px(a + 1).toFixed(1)} ${by - up}H${px(b - 1).toFixed(1)}C${(px(b) - gap * .45).toFixed(1)} ${by - up} ${(px(b) - gap * .55).toFixed(1)} ${by} ${px(b).toFixed(1)} ${by}`;
        return svg(w, h, title, css, `<rect width="${w}" height="${h}" rx="4" fill="#10231b"/><g class="r"><text class="o" x="${x}" y="38" font-size="${size}">Now this is the right graph lol</text>` + [`${n} contributions in the last year.`, 'Also about games, somehow.'].map((t, k) => `<text class="f" x="${x}" y="${38 + line + k * (line - 3)}" font-size="${small}" fill-opacity=".86">${t}</text>`).join('') + '</g>'
            + `<path d="${weeks.map((wk, i) => wk.map(v => cell(i, v[0])).join('')).join('')}" fill="${GREENS[0]}"/>${green}`
            + `<g fill="none" stroke-width="2"><path d="M${x0} ${by}H${x1}" stroke="#2c5a43"/>${forks.map(f => `<path d="${branch(f)}" stroke="#2c5a43"/>`).join('')}<path class="l" pathLength="1" d="M${x0} ${by}H${x1}" stroke="#37c75a"/>${forks.map(f => `<path class="b" pathLength="1" style="animation-delay:${at(px(f[0]))}ms;animation-duration:${at(px(f[1])) - at(px(f[0]))}ms" d="${branch(f)}" stroke="#e5b143"/>`).join('')}</g>`
            + Array.from({ length: dots }, (_, i) => top.has(i) ? `<circle class="n" style="animation-delay:${at(px(i))}ms" cx="${px(i).toFixed(1)}" cy="${by - up}" r="3.6" fill="#e5b143"/>` : `<circle class="n" style="animation-delay:${at(px(i))}ms" cx="${px(i).toFixed(1)}" cy="${by}" r="3.6" fill="#37c75a"/>`).join('')
            + `<circle class="go" style="--go:${(x1 - x0).toFixed(1)}px" cx="${x0}" cy="${by}" r="5" fill="#fff"/><circle class="end" cx="${x1}" cy="${by}" r="6.5" fill="#10231b" stroke="#8cf29d" stroke-width="2.5"/>`);
    };
    const W = weeks.length;
    save('commits.svg', card(880, 126, { x: 28, size: 20, small: 15, line: 24, gx: Math.round((880 - 26 - W * 8.4 + 1.6) * 10) / 10, gy: 22, step: 8.4, c: 6.8, x0: 32, x1: 847, by: 109, forks: [[3, 7], [11, 14], [17, 22]], dots: 25 }));
    save('commits-phone.svg', card(420, 196, { x: 20, size: 21, small: 16, line: 25, gx: 20, gy: 102, step: 7.2, c: 5.8, x0: 24, x1: 391, by: 180, forks: [[2, 5], [7, 11]], dots: 14 }));
    return n;
}
function patchNotes(list) {
    const title = `Latest patch notes. ${list.map(n => `${n.name}: ${fit(n.line, 64)}.`).join(' ')}`;
    const css = font('Sk', 'silkscreen.woff2', 400) + BASE + '.p{font-family:Sk,monospace}.k{animation:k 460ms cubic-bezier(.2,.8,.2,1) backwards}@keyframes k{from{opacity:0;transform:translateY(10px)}}.nw{animation:nw 1.6s steps(1) 2s infinite}@keyframes nw{50%{opacity:.25}}' + STILL;
    const icon = (n, x, y, s) => fs.readFileSync(path.join(HERE, 'icons', `${n}.svg`), 'utf8').replace('x="0" y="0" width="16" height="16"', `x="${x}" y="${y}" width="${s}" height="${s}"`);
    const when = d => { const t = new Date(d); return `${t.getUTCDate()} ${t.toLocaleString('en', { month: 'short', timeZone: 'UTC' })}`; };
    const fresh = n => n === list[0] && Date.parse(today) - Date.parse(n.date) < 7 * DAY;
    const tag = (n, x, y, size) => fresh(n) ? `<text class="p nw" x="${x}" y="${y}" font-size="${size}" text-anchor="end" style="fill:#f5d27a">NEW</text>` : '';
    const box = (w, h, x, y, size, rows) => svg(w, h, title, css, `<rect width="${w}" height="${h}" rx="4" fill="#171d28"/><text class="o" x="${x}" y="${y}" font-size="${size}">Latest patch notes</text>${rows}`);
    save('notes.svg', box(880, 216, 32, 40, 20, list.map((n, k) => {
        const y = 62 + k * 37;
        return `<g class="k" style="animation-delay:${200 + k * 90}ms"><rect x="32" y="${y - 1}" width="816" height="1" fill="#fff" fill-opacity=".09"/>${icon(n.icon, 32, y + 7, 22)}<text class="o" x="68" y="${y + 24}" font-size="15.5">${n.name}</text><text class="f" x="282" y="${y + 24}" font-size="15" fill-opacity=".88">${esc(fit(n.line, 60))}</text>${tag(n, 788, y + 23, 11.5)}<text class="f" x="848" y="${y + 24}" font-size="14" text-anchor="end" fill-opacity=".62">${when(n.date)}</text></g>`;
    }).join('')));
    save('notes-phone.svg', box(420, 302, 20, 38, 22, list.map((n, k) => {
        const y = 56 + k * 60;
        return `<g class="k" style="animation-delay:${200 + k * 90}ms"><rect x="20" y="${y - 1}" width="380" height="1" fill="#fff" fill-opacity=".09"/>${icon(n.icon, 20, y + 14, 28)}<text class="o" x="62" y="${y + 25}" font-size="17">${n.name}</text><text class="f" x="62" y="${y + 46}" font-size="15.5" fill-opacity=".86">${esc(fit(n.line, 43))}</text>${tag(n, 346, y + 24, 12)}<text class="f" x="400" y="${y + 25}" font-size="14.5" text-anchor="end" fill-opacity=".62">${when(n.date)}</text></g>`;
    }).join('')));
}

// Achievements nobody asked for: three unlock one after another, the last one tries and stays locked.
const COLOURS = { w: '#f4f1e8', g: '#c9ced6', d: '#7b8494', b: '#a8673a', k: '#6e4226', y: '#f5d27a', o: '#e5b143', r: '#e0525c', c: '#4aa9ee', n: '#37c75a', p: '#b38cff', x: '#2a2230' };
const HAMMER = ['..gggggggg..', '.gwwwwwwwgg.', '.gwggggggggd', '.ggggggggdd.', '..dddbbdd...', '.....bk.....', '.....bk.....', '.....bk.....', '.....bk.....', '.....bk.....', '.....bk.....', '.....kk.....'];
const BOXES = ['...rrrrrrr..', '...rwwrrrr..', '...rrrrrrr..', '.cccccccc...', '.cwwwcccc...', '.cccccccc...', '..nnnnnnnnn.', '..nwwnnnnnn.', '..nnnnnnnnn.', 'pppppppppp..', 'pwwwpppppp..', 'pppppppppp..'];
const SHACKLE = ['...dddddd...', '..dggggggd..', '..dg....gd..', '..dg....gd..', '..dg....gd..'], BODY = ['.dddddddddd.', '.dggggggggd.', '.dgggxxgggd.', '.dgggxxgggd.', '.dggggggggd.', '.dddddddddd.'];
function pixels(rows, x, y, u) {
    const by = {};
    rows.forEach((row, j) => { for (const m of row.matchAll(/([a-z])\1*/g)) (by[m[1]] ??= []).push(`M${x + m.index * u} ${y + j * u}h${m[0].length * u}v${u}h-${m[0].length * u}z`); });
    return Object.entries(by).map(([k, d]) => `<path d="${d.join('')}" fill="${COLOURS[k]}"/>`).join('');
}
function achievements(unopened) {
    const icon = (n, x, y, s) => fs.readFileSync(path.join(HERE, 'icons', `${n}.svg`), 'utf8').replace('x="0" y="0" width="16" height="16"', `x="${x}" y="${y}" width="${s}" height="${s}"`);
    const A = [
        { name: 'Instead of playing', line: ['Made an app about', 'games instead'], bg: '#4a2733', art: (x, y) => pixels(HAMMER, x + 10, y + 10, 3) },
        { name: 'Did it again', line: ['Four of them now,', 'send help'], bg: '#1f2c4a', art: (x, y) => ['savepoint', 'cheevodex', 'emu-ra', 'home'].map((n, i) => icon(n, x + 8 + i % 2 * 21, y + 8 + (i >> 1) * 21, 19)).join('') },
        { name: 'Collector', line: [`${unopened} games owned,`, 'never opened'], bg: '#1d3a38', art: (x, y) => pixels(BOXES, x + 10, y + 10, 3) },
        { name: 'Clear the backlog', line: ['0.0% of players', 'have this'], locked: true },
    ];
    const title = `Achievements: ${A.map(a => `${a.name}${a.locked ? ' (locked)' : ''}, ${a.line.join(' ')}`).join('. ')}.`, AT = i => 800 + i * 650;
    const css = BASE + '.u{animation:u 300ms steps(1) backwards}@keyframes u{from{opacity:0}}.z{transform-box:fill-box;transform-origin:center;animation:z 420ms cubic-bezier(.2,.9,.25,1) backwards}@keyframes z{0%{transform:scale(1)}35%{transform:scale(1.16)}100%{transform:none}}'
        + '.s{opacity:0;animation:s 420ms linear}@keyframes s{from{opacity:.95;transform:translateX(0)}to{opacity:.5;transform:translateX(96px)}}.t{animation:t 300ms backwards}@keyframes t{from{opacity:.42}}'
        + `.lk{animation:lk 6s ${AT(3)}ms backwards infinite}@keyframes lk{0%,12%,100%{transform:none}2%,6%,10%{transform:translateX(-2px)}4%,8%{transform:translateX(2px)}}.sh{animation:sh 6s ${AT(3)}ms backwards infinite}@keyframes sh{0%,13%,22%,100%{transform:none}14%,19%{transform:translateY(-3px)}}` + STILL;
    const badge = (a, i, x, y) => {
        const box = (edge, fill) => `<rect x="${x}" y="${y}" width="56" height="56" fill="${edge}"/><rect x="${x + 3}" y="${y + 3}" width="50" height="50" fill="${fill}"/>`;
        if (a.locked) return box('#4b4352', '#2c2633') + `<g class="lk"><g class="sh">${pixels(SHACKLE, x + 10, y + 11, 3)}</g>${pixels(BODY, x + 10, y + 26, 3)}</g>`;
        return `<g opacity=".999">${box('#4b4352', '#2c2633')}</g><g class="z" style="animation-delay:${AT(i)}ms"><g class="u" style="animation-delay:${AT(i) - 300}ms">${box('#e5b143', a.bg)}${a.art(x, y)}</g></g><g clip-path="url(#k${i})"><path class="s" style="animation-delay:${AT(i) + 60}ms" d="M${x - 30} ${y}h16v56h-16z" fill="#fff"/></g>`;
    };
    const clips = spots => `<defs>${spots.map(([x, y], i) => `<clipPath id="k${i}"><rect x="${x}" y="${y}" width="56" height="56"/></clipPath>`).join('')}</defs>`;
    const words = (a, i, x, y, size, small, gap, rows) => `<g${a.locked ? ' opacity=".7"' : ` class="t" style="animation-delay:${AT(i)}ms"`}><text class="o" x="${x}" y="${y}" font-size="${size}">${a.name}</text>${rows.map((l, k) => `<text class="f" x="${x}" y="${y + gap + k * (gap - 2)}" font-size="${small}" fill-opacity=".86">${l}</text>`).join('')}</g>`;
    const wide = A.map((_, i) => [28 + i * 211, 24]), tall = A.map((_, i) => [20, 20 + i * 72]);
    save('achievements.svg', svg(880, 160, title, css, `<rect width="880" height="160" rx="4" fill="#211a29"/>${clips(wide)}` + A.map((a, i) => badge(a, i, ...wide[i]) + words(a, i, wide[i][0], 104, 17, 14.5, 20, a.line)).join('')));
    save('achievements-phone.svg', svg(420, 312, title, css, `<rect width="420" height="312" rx="4" fill="#211a29"/>${clips(tall)}` + A.map((a, i) => badge(a, i, ...tall[i]) + words(a, i, 92, tall[i][1] + 24, 18, 15.5, 22, [a.line.join(' ')])).join('')));
}

const [levels, map, list] = await Promise.all([days(), commits(), notes()]);
console.log(`${today}: ${played(levels)} days played`);
if (map) console.log(`${committed(map)} contributions`);
patchNotes(list);
achievements((await json(`${SITE}steam/unplayed.json`)).games.length);
for (const n of list) console.log(`${n.date}  ${n.name}: ${fit(n.line, 60)}`);
