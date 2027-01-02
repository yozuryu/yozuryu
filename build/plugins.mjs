// Draws the row of Decky plugins in the README: pictures/plugin-*.svg, each wide and for a phone.
// Run it by hand after changing something here. Nothing in it comes from the network.
//   node build/plugins.mjs
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = path.join(HERE, '..', 'pictures');
const file = f => fs.readFileSync(path.join(HERE, f)).toString('base64');
const font = (name, f, weight) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${file(f)}) format('woff2');font-weight:${weight}}`;
const W = 286, SCENE = 140;

// Keyframes from a list of [percent, css], the same before the first and after the last one.
const frames = (name, list) => `@keyframes ${name}{${list.map(([at, css]) => `${at.toFixed(2)}%{${css}}`).join('')}}`;
const HOLD = 'animation-timing-function:steps(1)';

// Five evenings, each 200 x 100
const ARTS = {
    hills: '<path fill="#4a3a86" d="M0 0h200v100H0z"/><path fill="#a5477f" d="M0 34h200v66H0z"/><path fill="#e07f5c" d="M0 56h200v44H0z"/><circle cx="132" cy="48" r="15" fill="#ffe2a6"/><path fill="#5b2d68" d="M0 74l38-30 30 24 26-18 34 26 30-20 42 24v20H0z"/><path fill="#2a1a44" d="M0 90l44-16 40 14 46-12 70 16v8H0z"/>',
    sea: '<path fill="#0d2b52" d="M0 0h200v100H0z"/><path fill="#1d5c8a" d="M0 30h200v70H0z"/><circle cx="118" cy="32" r="17" fill="#eaf6ff"/><path fill="#2f8fb5" d="M0 62h200v38H0z"/><path fill="#9fe0ee" d="M96 68h44v3H96zM104 76h28v3h-28zM110 84h16v3h-16z"/><path fill="#0a1d38" d="M0 66l30-14 22 16v32H0zM150 70l26-18 24 12v36h-50z"/>',
    space: '<path fill="#140f2e" d="M0 0h200v100H0z"/><path fill="#fff" d="M20 18h2v2h-2zM52 40h2v2h-2zM74 14h2v2h-2zM34 66h2v2h-2zM170 22h2v2h-2zM184 62h2v2h-2zM150 84h2v2h-2zM62 80h2v2h-2z"/><circle cx="112" cy="48" r="27" fill="#e0588a"/><path fill="#b53f78" d="M87 58a27 27 0 0 0 50 0z"/><path fill="none" stroke="#ffd59a" stroke-width="5" d="M72 62q40 2 82-28"/>',
    forest: '<path fill="#123a35" d="M0 0h200v100H0z"/><path fill="#2f7a5c" d="M0 30h200v70H0z"/><circle cx="100" cy="36" r="20" fill="#e9f5b0"/><path fill="#1a5646" d="M0 92l16-44 14 34 18-48 20 52 16-34 18 36 20-46 18 42 20-40 20 46 20-34v52H0z"/><path fill="#0c2622" d="M0 100l12-26 12 20 20-30 16 30 24-22 22 24 22-28 18 28 22-24 32 28z"/>',
    castle: '<path fill="#5d2340" d="M0 0h200v100H0z"/><path fill="#c1503f" d="M0 36h200v64H0z"/><path fill="#f0a04b" d="M0 62h200v38H0z"/><path fill="#31142b" d="M70 100V44h8v8h8v-8h8V26h6l6-10 6 10h6v18h8v8h8v-8h8v56z"/><path fill="#ffd98a" d="M103 54h6v12h-6zM84 68h5v9h-5zM123 68h5v9h-5z"/><path fill="#1d0c1c" d="M0 88l60-8 80 6 60-8v32H0z"/>',
};
const symbols = names => `<defs>${names.map(n => `<symbol id="${n}" viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice">${ARTS[n]}</symbol>`).join('')}</defs>`;
const art = (name, x, y, w, h) => `<use href="#${name}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

// The heart hops from badge to badge and unlocks them.
function emuRa() {
    const LOOP = 9, SIZE = 44, x = i => 31 + i * 60, hit = i => 12 + i * 16, END = 92;
    const HEART = fs.readFileSync(path.join(HERE, 'icons', 'emu-ra.svg'), 'utf8').match(/<path fill="#e0484f".*?(?=<\/g>)/s)[0];
    const at = (i, y) => `transform:translate(${x(i) + 9}px,${y}px)`, REST = 88, TOP = 64;
    const hop = [[0, at(0, REST)]];
    for (let i = 0; i < 4; i++) hop.push([hit(i) - 4, `${at(i, REST)};animation-timing-function:cubic-bezier(.2,.7,.4,1)`], [hit(i), `${at(i, TOP)};animation-timing-function:cubic-bezier(.6,0,.8,.3)`], [hit(i) + 4, at(i, REST)]);
    hop.push([END, at(3, REST)], [100, at(0, REST)]);
    const css = `.hop{${at(3, REST)};animation:hop ${LOOP}s ease-in-out 1s infinite backwards}` + frames('hop', hop)
        + [0, 1, 2, 3].map(i => `.on${i}{animation:on${i} ${LOOP}s linear 1s infinite backwards}${frames(`on${i}`, [[0, `opacity:0;${HOLD}`], [hit(i), `opacity:1;${HOLD}`], [END + 2, 'opacity:0'], [100, 'opacity:0']])}`
            + `.up${i}{animation:up${i} ${LOOP}s linear 1s infinite backwards}${frames(`up${i}`, [[0, 'transform:none'], [hit(i) - .5, 'transform:none;animation-timing-function:cubic-bezier(.15,.8,.3,1)'], [hit(i) + 1, 'transform:translateY(-9px);animation-timing-function:cubic-bezier(.4,0,.4,1.6)'], [hit(i) + 4, 'transform:none'], [100, 'transform:none']])}`).join('')
        + `.xp{transform-origin:31px 0;animation:xp ${LOOP}s linear 1s infinite backwards}` + frames('xp', [[0, 'transform:scaleX(0)'], ...[0, 1, 2, 3].flatMap(i => [[hit(i), `transform:scaleX(${i / 4})`], [hit(i) + 4, `transform:scaleX(${(i + 1) / 4})`]]), [END, 'transform:scaleX(1)'], [END + 4, 'transform:scaleX(0)'], [100, 'transform:scaleX(0)']]);
    const badge = (i, edge, name) => `<rect width="${SIZE}" height="${SIZE}" fill="${edge}"/><image href="data:image/png;base64,${file(`badges/${i}-${name}.png`)}" x="3" y="3" width="${SIZE - 6}" height="${SIZE - 6}"/>`;
    return { css, scene: `<path fill="#2c3545" d="M0 0h${W}v${SCENE}H0z"/>`
        + [0, 1, 2, 3].map(i => `<g transform="translate(${x(i)} 18)"><g class="up${i}">${badge(i, '#465264', 'locked')}<g class="on${i}">${badge(i, '#f0b537', 'unlocked')}</g></g></g>`).join('')
        + `<path fill="#465264" d="M31 122h224v6H31z"/><path class="xp" fill="#1a9fff" d="M31 122h224v6H31z"/><g class="hop"><svg width="26" height="26" viewBox="-1 -1 14 14">${HEART}</svg></g>` };
}

// A switch takes what Steam sticks on covers off again.
function tweaker() {
    const LOOP = 9, OFF = 30, BACK = 88, covers = ['forest', 'space', 'castle'], x = i => 43 + i * 70, w = 60, h = 84;
    const stickers = [];
    const sticker = (cx, cy, inner) => stickers.push([cx, cy, inner]);
    covers.forEach((_, i) => {
        sticker(x(i) + w - 11, 23, '<circle r="8" fill="#59bf40"/><path fill="none" stroke="#fff" stroke-width="2" d="M-3.500 0l2.500 2.800 4.500-5"/>');
        if (i !== 1) sticker(x(i) + w / 2, 89, `<path fill="#1a9fff" d="M-30-7h60V7h-60z"/><text class="p" y="3.500" font-size="9" text-anchor="middle">NEW</text>`);
        if (i !== 0) sticker(x(i) + 13, 24, '<rect x="-10" y="-6" width="20" height="12" rx="6" fill="#171d28"/><path fill="#fff" d="M-6-1h5v2h-5zM-4.500-2.500h2v5h-2z"/><circle cx="4.500" r="1.700" fill="#fff"/>');
    });
    const css = stickers.map((_, k) => `.s${k}{animation:s${k} ${LOOP}s linear 1s infinite}` + frames(`s${k}`, [[0, 'opacity:1;transform:none'], [OFF + k * 1.2, 'opacity:1;transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.5)'], [OFF + k * 1.2 + 8, `opacity:1;transform:translate(${k % 2 ? 9 : -9}px,140px) rotate(${k % 2 ? 50 : -50}deg);${HOLD}`], [BACK - 1, `opacity:0;transform:scale(0);animation-timing-function:cubic-bezier(.2,1.4,.4,1)`], [BACK + 3 + k, 'opacity:1;transform:none'], [100, 'opacity:1;transform:none']])).join('')
        + `.kn{animation:kn ${LOOP}s ease-in-out 1s infinite}` + frames('kn', [[0, 'transform:none'], [OFF - 3, 'transform:none'], [OFF, 'transform:translateX(15px)'], [BACK - 4, 'transform:translateX(15px)'], [BACK - 1, 'transform:none'], [100, 'transform:none']])
        + `.tr{animation:tr ${LOOP}s linear 1s infinite}` + frames('tr', [[0, 'opacity:0'], [OFF - 3, 'opacity:0'], [OFF, 'opacity:1'], [BACK - 4, 'opacity:1'], [BACK - 1, 'opacity:0'], [100, 'opacity:0']]);
    return { css, scene: symbols(covers) + `<path fill="#1f4540" d="M0 0h${W}v${SCENE}H0z"/>` + covers.map((c, i) => art(c, x(i), 12, w, h)).join('')
        + '<rect x="126" y="109" width="34" height="18" rx="9" fill="#3d5f5a"/><rect class="tr" x="126" y="109" width="34" height="18" rx="9" fill="#1a9fff" opacity="0"/><circle class="kn" cx="135.500" cy="118" r="6.500" fill="#fff"/>'
        + stickers.map(([cx, cy, inner], k) => `<g transform="translate(${cx} ${cy})"><g class="s${k}">${inner}</g></g>`).join('') };
}

// The selected cover gets wide, and the evening behind everything is the one on it.
function home() {
    const LOOP = 12, names = ['hills', 'sea', 'castle', 'forest', 'space'], stops = [0, 1, 2, 3], tiles = 12;
    const X = 20, Y = 90, h = 38, cover = 26, wide = 82, gap = 5, name = i => names[i % names.length];
    const place = (i, s) => i < s ? X - (s - i) * (cover + gap) : i === s ? X : X + wide + gap + (i - s - 1) * (cover + gap);
    const part = 100 / stops.length, move = 3.2, EASE = 'animation-timing-function:cubic-bezier(.2,.8,.2,1)';
    const steps = css => stops.flatMap(s => [[s * part + (s ? move : 0), css(s)], [(s + 1) * part, `${css(s)};${EASE}`]]).map(([at, c], k, all) => k === all.length - 1 ? [100 - move, c] : [at, c]).concat([[100, css(0)]]);
    const look = (i, s) => `transform:translateX(${place(i, s)}px);clip-path:inset(0 ${i === s ? 0 : wide - cover}px 0 0)`;
    const css = Array.from({ length: tiles }, (_, i) => `.t${i}{${look(i, 0)};animation:t${i} ${LOOP}s linear 1s infinite}` + frames(`t${i}`, steps(s => look(i, s)))).join('')
        + stops.map(s => `.b${s}{opacity:${s ? 0 : 1};animation:b${s} ${LOOP}s linear 1s infinite}` + frames(`b${s}`, steps(now => `opacity:${now === s ? 1 : 0}`))).join('');
    const logo = ['M0 0h58v9H0zM0 12h34v7H0z', 'M0 0h34v9H0zM0 12h50v7H0z', 'M0 0h66v9H0zM0 12h26v7H0z', 'M0 0h44v19H0z'];
    return { css, scene: symbols(names) + '<defs><linearGradient id="l"><stop stop-color="#0b0e13" stop-opacity=".82"/><stop offset=".7" stop-color="#0b0e13" stop-opacity="0"/></linearGradient><linearGradient id="f" x2="0" y1="1" y2="0"><stop offset=".1" stop-color="#0b0e13" stop-opacity=".9"/><stop offset=".75" stop-color="#0b0e13" stop-opacity="0"/></linearGradient></defs>'
        + stops.map(s => `<g class="b${s}">${art(name(s), 0, 0, W, SCENE)}</g>`).join('') + `<path fill="url(#l)" d="M0 0h${W}v${SCENE}H0z"/><path fill="url(#f)" d="M0 0h${W}v${SCENE}H0z"/>`
        + stops.map(s => `<path class="b${s}" transform="translate(${X} 24)" fill="#fff" d="${logo[s]}"/>`).join('')
        + `<rect x="${X}" y="57" width="42" height="17" rx="2" fill="#59bf40"/><path fill="#fff" d="M37 61l8 4.500-8 4.500z"/><path fill="#fff" fill-opacity=".55" d="M72 59h20v3H72zM102 59h20v3h-20z"/><path fill="#fff" d="M72 66h22v5H72zM102 66h30v5h-30z"/>`
        + Array.from({ length: tiles }, (_, i) => `<g transform="translate(0 ${Y})"><g class="t${i}"><path fill="#0b0e13" d="M0 0h${wide}v${h}H0z"/>${art(name(i), 0, 0, wide, h)}</g></g>`).join('')
        + `<rect x="${X - 2}" y="${Y - 2}" width="${wide + 4}" height="${h + 4}" rx="2" fill="none" stroke="#fff" stroke-width="2"/>` };
}

const PLUGINS = [
    { file: 'emu-ra', name: 'Emu RetroAchievements', short: ['Emu Retro', 'Achievements'], lines: ['Your RetroAchievements, on the', 'Steam page of emulated games.'], bg: '#232a36', accent: '#f07a80', draw: emuRa },
    { file: 'tweaker', name: 'Library Tweaker', short: ['Library', 'Tweaker'], lines: ['Steam sticks a lot on my covers.', 'This takes it off again.'], bg: '#17332f', accent: '#6fd8b4', draw: tweaker },
    { file: 'home', name: 'Alternative Home', short: ['Alternative', 'Home'], lines: ['Steam\'s Home, but console style.', 'Because I can\'t leave it alone.'], bg: '#35221a', accent: '#ffab73', draw: home },
];
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
// The three stand in one line with nothing between them, so that they can't wrap. The gap is part of the pictures.
const ROW = PLUGINS.length;
for (const [n, { file: f, name, short, lines, bg, accent, draw }] of PLUGINS.entries()) {
    const { css, scene } = draw(), title = esc(`${name}: ${lines.join(' ')}`);
    const style = font('Ox', 'oxanium.woff2', '600 800') + font('Fg', 'figtree.woff2', '500 600') + (scene.includes('class="p"') ? font('Sk', 'silkscreen.woff2', 400) : '')
        + 'text{fill:#fff}.o{font-family:Ox,sans-serif;font-weight:700}.f{font-family:Fg,sans-serif;font-weight:500}.p{font-family:Sk,monospace}.k{animation:k 460ms cubic-bezier(.2,.8,.2,1) backwards}@keyframes k{from{opacity:0;transform:translateY(10px)}}'
        + css + '@media(prefers-reduced-motion:reduce){*{animation:none!important}}';
    const svg = (w, h, gap, body) => {
        const slot = +(w + gap * (ROW - 1) / ROW).toFixed(3);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${slot}" height="${h}" viewBox="${-(n * gap / ROW).toFixed(3)} 0 ${slot} ${h}" role="img" aria-label="${title}"><title>${title}</title><style>${style}</style><defs><clipPath id="c"><rect width="${w}" height="${h}" rx="4"/></clipPath></defs><g clip-path="url(#c)"><path fill="${bg}" d="M0 0h${w}v${h}H0z"/>${body}</g></svg>\n`;
    };
    const view = (w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${W} ${SCENE}">${scene}</svg>`;
    const line = (c, delay, x, y, size, text, more = '') => `<text class="${c} k" style="animation-delay:${delay}ms${more}" x="${x}" y="${y}" font-size="${size}">${text}</text>`;
    fs.writeFileSync(path.join(OUT, `plugin-${f}.svg`), svg(W, 252, 11, view(W, SCENE) + line('o', 200, 20, 173, 20, name)
        + lines.map((l, k) => line('f', 270 + k * 50, 20, 196 + k * 19, 14, l, ';fill-opacity:.86')).join('') + line('f', 400, 20, 237, 13, 'Steam Deck plugin', `;fill:${accent};font-weight:600`)));
    fs.writeFileSync(path.join(OUT, `plugin-${f}-phone.svg`), svg(134, 120, 9, view(134, Math.round(134 * SCENE / W)) + short.map((l, k) => line('o', 200 + k * 60, 10, 88 + k * 19, 17, l)).join('')));
}
