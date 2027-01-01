// Draws the two pictures of the README that change: the gaming graph (pictures/played.svg) and the
// latest patch notes (pictures/notes.svg), each wide and for a phone. Everything comes from public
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

const [levels, list] = await Promise.all([days(), notes()]);
console.log(`${today}: ${played(levels)} days played`);
patchNotes(list);
for (const n of list) console.log(`${n.date}  ${n.name}: ${fit(n.line, 60)}`);
