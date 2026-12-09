/* Κλάσματα με σχήματα.
   Τα σχήματα (κύκλος, λωρίδα, ορθογώνιο, μπαλάκια) τα ζωγραφίζει η ίδια η σελίδα σε SVG, οπότε δεν χρειάζονται εικόνες.
   Τρία είδη άσκησης (q.task):
   - write: βλέπουν το σχήμα και γράφουν το κλάσμα (ή το διαλέγουν από τέσσερα, q.pick). Με q.den δίνεται ο παρονομαστής.
   - shade: βλέπουν ένα κλάσμα, ως αριθμό ή ως σχήμα (q.show), και χρωματίζουν κομμάτια ενός σχήματος.
            Αν το σχήμα έχει άλλα κομμάτια από τον παρονομαστή, βρίσκουν ισοδύναμο κλάσμα (2/3 = 4/6).
   - same:  βλέπουν δύο σχήματα και απαντούν αν δείχνουν το ίδιο μέρος (ισοδύναμα κλάσματα).
   q.fig  = { shape, n, k, on?, rows? }: το σχήμα της ερώτησης· στο shade το κλάσμα-στόχος k/n.
   q.fig2 = { shape, n, k }: στο shade το σχήμα που χρωματίζουν, στο same το δεύτερο σχήμα.
   Κλάσματα μεγαλύτερα από 1: αν k > n, το σχήμα μπαίνει δύο, τρεις… φορές (έως MAXW), όσες χρειάζονται.
   Τα κομμάτια αριθμούνται συνεχόμενα: το δεύτερο σχήμα αρχίζει από το n.
   q.form: 'frac' (κλάσμα, 7/4), 'mixed' (μεικτός αριθμός, 1 3/4) ή 'any' (ό,τι θέλουν, μόνο στο write).
   Οι απαντήσεις: write → "3/8", "1 3/4" ή "2", shade → οι αριθμοί των κομματιών που χρωμάτισαν, same → true/false.

   Fractions with shapes, drawn as SVG by the page itself (no pictures needed). Tasks: write (read the shape and write
   or pick the fraction), shade (colour parts to show a fraction; a different number of parts makes an equivalent
   fraction), same (do two shapes show the same part?). With k > n the shape is drawn as many times as needed
   (fractions greater than 1); q.form says whether numbers are fractions, mixed numbers or either.
   Answers: "3/8", "1 3/4" or "2", the indices of the shaded parts, or true/false. */
import { esc, norm, shuffle, plural } from './ui.js';
import { __ } from './i18n.js';

export const FR_SHAPES = ['circle', 'bar', 'rect', 'set'];
export const FR_TASKS = ['write', 'shade', 'same'];
const MAXN = 24;   // κομμάτια ενός σχήματος / parts of one shape
const MAXD = 99;   // μεγαλύτερος παρονομαστής που γράφεται / largest denominator that can be typed
const MAXW = 6;    // πόσα σχήματα το πολύ, για κλάσματα μεγαλύτερα από 1 / most shapes, for fractions greater than 1

const int = (v, d = 0) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? x : d; };
const clampI = (v, a, b, d) => Math.max(a, Math.min(b, int(v, d)));
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
const fr = (a, b) => `${a}/${b}`;
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const finePointer = () => !!(window.matchMedia && matchMedia('(pointer: fine)').matches);

const shapeName = (s) => ({ circle: __('Κύκλος'), bar: __('Λωρίδα'), rect: __('Ορθογώνιο'), set: __('Μπαλάκια') })[s] || '';
const SI = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const SHAPE_ICON = {
  circle: SI('<path d="M12 12V3.5A8.5 8.5 0 0 1 20.5 12z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/></g>'),
  bar: SI('<path d="M2.5 8h6.33v8H2.5z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="8" width="19" height="8"/><path d="M8.83 8v8M15.17 8v8"/></g>'),
  rect: SI('<path d="M3 5h6v7H3z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14"/><path d="M9 5v14M15 5v14M3 12h18"/></g>'),
  set: SI('<circle cx="7" cy="8" r="3.2" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="7" cy="8" r="3.2"/><circle cx="17" cy="8" r="3.2"/><circle cx="7" cy="16.5" r="3.2"/><circle cx="17" cy="16.5" r="3.2"/></g>')
};

/* ---------- σταθερό «τυχαίο»: ίδιο σε κάθε συσκευή για την ίδια ερώτηση / stable "random": the same on every device ---------- */
function rng(seed) {
  let h = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return () => {
    h = (h + 0x6D2B79F5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function mixed(arr, seed) {
  const r = rng(seed);
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

/* Πόσα σχήματα χρειάζεται ένα κλάσμα k/n: 7/4 → 2. / How many shapes a fraction k/n needs: 7/4 → 2. */
const wholesNeed = (k, n) => Math.max(1, Math.min(MAXW, Math.ceil(Math.max(0, Number(k) || 0) / Math.max(1, Number(n) || 1))));
/* Τα κομμάτια που πάτησε ο εκπαιδευτικός, αν ταιριάζουν με το k. / The parts the teacher tapped, if they match k. */
function tapped(fig) {
  if (!Array.isArray(fig.on)) return null;
  const lim = Math.max(1, fig.n) * MAXW;
  const on = Array.from(new Set(fig.on.filter((i) => Number.isInteger(i) && i >= 0 && i < lim)));
  return on.length === fig.k ? on : null;
}
/* Πόσα σχήματα ζωγραφίζονται: όσα χρειάζεται το κλάσμα και όσα έχουν πατημένα κομμάτια.
   How many shapes are drawn: as many as the fraction needs, and any with tapped parts. */
export function wholesOf(fig) {
  const n = Math.max(1, fig.n);
  const on = tapped(fig);
  const top = on && on.length ? Math.floor(Math.max(...on) / n) + 1 : 1;
  return Math.min(MAXW, Math.max(wholesNeed(fig.k, n), top));
}
/* Ποια κομμάτια είναι χρωματισμένα: όσα πάτησε ο εκπαιδευτικός, αλλιώς πρώτα ολόκληρα σχήματα και μετά τα πρώτα
   κομμάτια του τελευταίου (ή σκόρπια, πάντα με την ίδια σειρά).
   Which parts are shaded: the ones the teacher tapped, otherwise whole shapes first and then the first parts of the
   last one (or scattered, always in the same way). */
export function shadedOf(fig, mix, seed) {
  const n = Math.max(1, fig.n);
  const k = Math.max(0, Math.min(fig.k, n * wholesOf(fig)));
  const on = tapped(fig);
  if (on) return new Set(on);
  const full = Math.floor(k / n), rest = k - full * n;
  const out = Array.from({ length: full * n }, (_, i) => i);
  const idx = Array.from({ length: n }, (_, i) => full * n + i);
  (mix ? mixed(idx, seed) : idx).slice(0, rest).forEach((i) => out.push(i));
  return new Set(out);
}

/* ---------- αριθμοί: κλάσμα, μεικτός ή ακέραιος / numbers: a fraction, a mixed number or a whole number ---------- */
const formOf = (q) => (q.form === 'mixed' || q.form === 'any' ? q.form : 'frac');
const mixedShown = (q) => formOf(q) === 'mixed';     // οι αριθμοί φαίνονται ως μεικτοί / numbers are shown as mixed
const splitMixed = (k, n) => ({ w: Math.floor(k / n), a: k % n, b: n });   // 7/4 → 1 3/4
/* «7/4», ή ως μεικτός «1 3/4» (και «2» για το 8/4). / "7/4", or as a mixed number "1 3/4" (and "2" for 8/4). */
const numText = (k, n, asMixed) => {
  if (!asMixed || k < n) return fr(k, n);
  const m = splitMixed(k, n);
  return m.a ? `${m.w} ${fr(m.a, m.b)}` : String(m.w);
};
/* «7/4», «1 3/4» ή «2» → { w, a, b, kind }· αλλιώς null. / "7/4", "1 3/4" or "2" → { w, a, b, kind }; otherwise null. */
export function parseNum(s) {
  const t = String(s === undefined || s === null ? '' : s).trim();
  let m;
  if ((m = /^(\d{1,3})\s*\/\s*(\d{1,3})$/.exec(t))) return { w: 0, a: Number(m[1]), b: Number(m[2]), kind: 'frac' };
  if ((m = /^(\d{1,3})\s+(\d{1,3})\s*\/\s*(\d{1,3})$/.exec(t))) return { w: Number(m[1]), a: Number(m[2]), b: Number(m[3]), kind: 'mixed' };
  if ((m = /^(\d{1,3})$/.exec(t))) return { w: Number(m[1]), a: 0, b: 1, kind: 'int' };
  return null;
}
const numOf = (p) => (p.kind === 'frac' ? fr(p.a, p.b) : p.kind === 'mixed' ? `${p.w} ${fr(p.a, p.b)}` : String(p.w));
const firstN = (x) => new Set(Array.from({ length: Math.max(0, x) }, (_, i) => i));
const seedA = (q) => `${q.id}:a`;
const seedB = (q) => `${q.id}:b`;

/* ---------- γεωμετρία: κάθε κομμάτι είναι ένα path / geometry: every part is a path ---------- */
const RECT_W = 240, RECT_H = 150, BAR_W = 300, BAR_H = 60, BALL = 36, R = 48;
const f2 = (v) => String(Math.round(v * 100) / 100);
const boxD = (x, y, w, h) => `M${f2(x)} ${f2(y)}H${f2(x + w)}V${f2(y + h)}H${f2(x)}Z`;
const dotD = (cx, cy, r) => `M${f2(cx - r)} ${f2(cy)}A${r} ${r} 0 1 0 ${f2(cx + r)} ${f2(cy)}A${r} ${r} 0 1 0 ${f2(cx - r)} ${f2(cy)}Z`;
/* Ορθογώνιο: ίδιο μέγεθος πάντα (ίδιο «ακέραιο»), με κομμάτια όσο πιο τετράγωνα γίνεται.
   Rectangle: always the same size (the same whole), with parts as square as possible. */
function rectGrid(n, rows) {
  if (rows && n % rows === 0) return { r: rows, c: n / rows };
  let best = { r: 1, c: n }, score = Infinity;
  for (let r = 1; r <= n; r++) {
    if (n % r) continue;
    const c = n / r;
    const s = Math.abs(Math.log((RECT_W / c) / (RECT_H / r)));
    if (s < score - 1e-9) { score = s; best = { r, c }; }
  }
  return best;
}
function setGrid(n) { const r = Math.ceil(n / 6); return { r, c: Math.ceil(n / r) }; }
const roundD = (x, y, w, h, r) => `M${f2(x + r)} ${f2(y)}H${f2(x + w - r)}A${r} ${r} 0 0 1 ${f2(x + w)} ${f2(y + r)}V${f2(y + h - r)}A${r} ${r} 0 0 1 ${f2(x + w - r)} ${f2(y + h)}H${f2(x + r)}A${r} ${r} 0 0 1 ${f2(x)} ${f2(y + h - r)}V${f2(y + r)}A${r} ${r} 0 0 1 ${f2(x + r)} ${f2(y)}Z`;
/* Ένα σχήμα (μία μονάδα): τα κομμάτια και το περίγραμμά του μετακινημένα κατά (x, y), το πλαίσιο που πιάνει (box),
   το περιθώριο (m) και η απόσταση από το διπλανό σχήμα (gap).
   One shape (one whole): its parts and outline moved by (x, y), the box it takes, its margin and the gap to the next. */
function unit(fig) {
  const n = Math.max(1, Math.min(MAXN, int(fig.n, 1)));
  if (fig.shape === 'bar') {
    const w = BAR_W / n;
    return { box: [0, 0, BAR_W, BAR_H], m: 3, gap: [30, 14], c: n, r: 1,
      parts: (x, y) => Array.from({ length: n }, (_, i) => boxD(x + i * w, y, w, BAR_H)), edge: (x, y) => boxD(x, y, BAR_W, BAR_H) };
  }
  if (fig.shape === 'rect') {
    const { r, c } = rectGrid(n, fig.rows);
    const w = RECT_W / c, h = RECT_H / r;
    return { box: [0, 0, RECT_W, RECT_H], m: 3, gap: [18, 18], c, r,
      parts: (x, y) => Array.from({ length: n }, (_, i) => boxD(x + (i % c) * w, y + Math.floor(i / c) * h, w, h)), edge: (x, y) => boxD(x, y, RECT_W, RECT_H) };
  }
  if (fig.shape === 'set') {
    const { r, c } = setGrid(n);
    const last = n - (r - 1) * c; // η τελευταία σειρά στο κέντρο / the last row is centred
    return { box: [0, 0, c * BALL, r * BALL], m: 0, gap: [24, 24], c, r, edge: null,
      parts: (x, y) => Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / c);
        const dx = row === r - 1 ? (c - last) * BALL / 2 : 0;
        return dotD(x + dx + (i % c) * BALL + BALL / 2, y + row * BALL + BALL / 2, 14);
      }) };
  }
  const P = (x, y, a) => `${f2(x + R * Math.cos(a))} ${f2(y + R * Math.sin(a))}`;
  return { box: [-R, -R, 2 * R, 2 * R], m: 3, gap: [16, 16], c: 1, r: 1, edge: (x, y) => dotD(x, y, R),
    parts: (x, y) => (n === 1 ? [dotD(x, y, R)] : Array.from({ length: n }, (_, i) => {
      const a0 = -Math.PI / 2 + i * 2 * Math.PI / n;
      return `M${f2(x)} ${f2(y)}L${P(x, y, a0)}A${R} ${R} 0 0 1 ${P(x, y, a0 + 2 * Math.PI / n)}Z`;
    })) };
}
/* Πόσα σχήματα σε κάθε σειρά. Οι λωρίδες μπαίνουν η μία κάτω από την άλλη, για να μη μοιάζουν με μία μακριά λωρίδα.
   How many shapes per row. Bars go one under the other, so that they do not look like one long bar. */
function colsFor(shape, W, u) {
  if (W <= 1) return 1;
  if (shape === 'bar') return W <= 3 ? 1 : 2;
  const max = shape === 'set' ? Math.max(1, Math.min(3, Math.floor(14 / (u.c + 1)))) : 3;
  if (W === 4 && max >= 2) return 2;
  return Math.min(W, max);
}
/* Όλα τα σχήματα ενός κλάσματος σε πλέγμα· η τελευταία σειρά στο κέντρο. Με W = 1 βγαίνει ακριβώς το ένα σχήμα.
   All the shapes of a fraction in a grid; the last row is centred. With W = 1 it is exactly the single shape. */
function geom(fig, W = 1) {
  const u = unit(fig);
  const [bx, by, bw, bh] = u.box;
  const [gx, gy] = u.gap;
  const cols = colsFor(fig.shape, W, u), rows = Math.ceil(W / cols);
  const groups = W > 1 && fig.shape === 'set';   // τα μπαλάκια κάθε μονάδας σε πλαίσιο / each whole's balls in a frame
  const m = groups ? 6 : u.m;
  const parts = [], edges = [], frames = [];
  for (let j = 0; j < W; j++) {
    const row = Math.floor(j / cols);
    const inRow = row === rows - 1 ? W - row * cols : cols;
    const x = (j % cols + (cols - inRow) / 2) * (bw + gx), y = row * (bh + gy);
    parts.push(...u.parts(x, y));
    if (u.edge) edges.push(u.edge(x, y));
    if (groups) frames.push(roundD(bx + x - 5, by + y - 5, bw + 10, bh + 10, 12));
  }
  const tw = cols * bw + (cols - 1) * gx + 2 * m, th = rows * bh + (rows - 1) * gy + 2 * m;
  return { vb: `${f2(bx - m)} ${f2(by - m)} ${f2(tw)} ${f2(th)}`, parts, edges, frames, c: u.c, r: u.r, cols, w: tw, h: th };
}

function figLabel(fig, k, W) {
  const n = fig.n;
  if (W > 1) return fig.shape === 'set' ? __('{0} ομάδες με {1} μπαλάκια η καθεμία, χρωματισμένα τα {2}', W, n, k) : __('{0} σχήματα με {1} ίσα κομμάτια το καθένα, χρωματισμένα τα {2}', W, n, k);
  if (fig.shape === 'set') return __('{0} μπαλάκια, χρωματισμένα τα {1}', n, k);
  if (fig.shape === 'bar') return __('Λωρίδα σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
  if (fig.shape === 'rect') return __('Ορθογώνιο σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
  return __('Κύκλος σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
}

/* Πόσο μικραίνει κάθε σχήμα όταν είναι πολλά. / How much each shape shrinks when there are several. */
const MANY = { circle: 0.8, rect: 0.75, set: 0.85, bar: 1 };
/* Ένα κλάσμα σε SVG: ένα ή περισσότερα σχήματα. o.on: τα χρωματισμένα κομμάτια· o.live: τα πατά το παιδί·
   o.pick: τα πατά ο εκπαιδευτικός· o.wholes: πόσα σχήματα (αλλιώς όσα χρειάζεται το κλάσμα).
   A fraction as SVG: one or more shapes. o.on: the shaded parts; o.live: the child taps them; o.pick: the teacher
   taps them; o.wholes: how many shapes (otherwise as many as the fraction needs). */
export function figSvg(fig, o = {}) {
  const W = o.wholes || wholesOf(fig);
  const g = geom(fig, W);
  const on = o.on || new Set();
  const n = g.parts.length;
  const per = Math.max(1, Math.min(MAXN, int(fig.n, 1)));
  const live = !!o.live;
  const many = W > 1;
  const partLabel = (i) => (many ? __('Σχήμα {0}, κομμάτι {1} από {2}', Math.floor(i / per) + 1, i % per + 1, per) : __('Κομμάτι {0} από {1}', i + 1, n));
  const parts = g.parts.map((d, i) => `<path class="fr-p${on.has(i) ? ' is-on' : ''}" data-p="${i}" d="${d}"${live
    ? ` tabindex="${i ? -1 : 0}" role="checkbox" aria-checked="${on.has(i)}" aria-label="${esc(partLabel(i))}"` : ''}/>`).join('');
  const label = live ? (many ? __('Χρωμάτισε κομμάτια: {0} σχήματα με {1} κομμάτια το καθένα', W, per) : __('Χρωμάτισε κομμάτια: το σχήμα έχει {0} κομμάτια', n)) : figLabel(fig, on.size, W);
  // --fc: στήλες από μπαλάκια (για το πλάτος)· --fw: σχήματα ανά σειρά· --fh: ύψος/πλάτος· --fs: σμίκρυνση
  // --fc: columns of balls (for the width); --fw: shapes per row; --fh: height/width; --fs: shrinking
  const style = `--fc:${fig.shape === 'set' ? f2(g.w / BALL) : g.c};--fr:${g.r};--fw:${g.cols};--fh:${f2(g.h / g.w)}${many ? `;--fs:${MANY[fig.shape] || 1}` : ''}`;
  return `<svg class="fr-svg fr-${esc(fig.shape)}${many ? ' fr-many' : ''}${live ? ' is-live' : ''}${o.pick ? ' is-pick' : ''}" viewBox="${g.vb}" style="${style}" ${live ? 'role="group"' : 'role="img"'} aria-label="${esc(label)}" focusable="false">${g.frames.map((d) => `<path class="fr-grp" d="${d}"/>`).join('')}${parts}${g.edges.map((d) => `<path class="fr-edge" d="${d}"/>`).join('')}${live ? '<path class="fr-focus" d=""/>' : ''}</svg>`;
}
/* Κλάσμα με αριθμητή πάνω και παρονομαστή κάτω. / A fraction with the numerator above the denominator. */
export const fracHtml = (a, b, cls = '') => `<span class="frn${cls ? ' ' + cls : ''}"><span class="frn-a" aria-hidden="true">${esc(a)}</span><span class="frn-b" aria-hidden="true">${esc(b)}</span><span class="sr">${esc(fr(a, b))}</span></span>`;
/* Μεικτός αριθμός: ο ακέραιος μεγάλος δίπλα στο κλάσμα (χωρίς κλάσμα αν a = 0). / A mixed number: the whole number
   large beside the fraction (no fraction if a = 0). */
export const mixedHtml = (w, a, b, cls = '') => `<span class="frm${cls ? ' ' + cls : ''}"><span class="frm-w" aria-hidden="true">${esc(w)}</span>${a ? `<span class="frn" aria-hidden="true"><span class="frn-a">${esc(a)}</span><span class="frn-b">${esc(b)}</span></span>` : ''}<span class="sr">${esc(a ? __('{0} και {1}', w, fr(a, b)) : String(w))}</span></span>`;
/* Ο αριθμός k/n, ως κλάσμα ή ως μεικτός. / The number k/n, as a fraction or as a mixed number. */
const numHtml = (k, n, asMixed, cls = '') => {
  if (!asMixed || k < n) return fracHtml(k, n, cls);
  const m = splitMixed(k, n);
  return mixedHtml(m.w, m.a, m.b, cls);
};
/* Μια απάντηση («7/4», «1 3/4», «2») όπως γράφεται στο χαρτί. / An answer ("7/4", "1 3/4", "2") as written on paper. */
const valHtml = (s, cls = '') => {
  const p = parseNum(s);
  if (!p) return esc(s);
  return p.kind === 'frac' ? fracHtml(p.a, p.b, cls) : mixedHtml(p.w, p.a, p.b, cls);
};
const figBlock = (fig, svg, key, caption) => `<figure class="fr-fig fr-fig-${esc(fig.shape)}"${key ? ` data-fig="${key}"` : ''}>${svg}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
/* Δύο λωρίδες τη μία κάτω από την άλλη: το ίδιο μήκος δείχνει αμέσως αν είναι το ίδιο μέρος.
   Two bars one under the other: the same length shows at once whether they are the same part. */
/* Με πολλά σχήματα, κάθε εικόνα σε δικό της πλαίσιο, για να φαίνεται ποια σχήματα πάνε μαζί.
   With several shapes, each picture in its own panel, so that it is clear which shapes belong together. */
const twoCls = (q) => `${q.fig.shape === 'bar' && q.fig2.shape === 'bar' ? 'fr-figs-col' : 'fr-figs-row'}${wholesOf(q.fig) > 1 || (q.task === 'same' && wholesOf(q.fig2) > 1) ? ' fr-figs-many' : ''}`;

/* Τι βλέπουν τα παιδιά. mode: 'play' (χρωματίζουν), 'edit' (ο εκπαιδευτικός πατά κομμάτια), 'static'.
   What the children see. mode: 'play' (they shade), 'edit' (the teacher taps parts), 'static'. */
function shownHtml(q, mode) {
  const A = q.fig, B = q.fig2;
  const pick = mode === 'edit';
  const mf = mixedShown(q);
  const onA = shadedOf(A, q.mix, seedA(q));
  if (q.task === 'shade') {
    const canvas = `<div class="fr-canvas fr-canvas-${esc(B.shape)}" data-canvas>${figSvg(B, { live: mode === 'play', wholes: canvasW(q) })}</div>`;
    if (q.show === 'pic') return `<div class="fr-figs ${twoCls(q)}">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '')}${canvas}</div>`;
    return `<div class="fr-figs fr-figs-row"><div class="fr-target">${numHtml(A.k, A.n, mf, 'frn-xl')}</div>${canvas}</div>`;
  }
  if (q.task === 'same') {
    const onB = shadedOf(B, q.mix, seedB(q));
    return `<div class="fr-figs ${twoCls(q)}">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '', q.nums ? numHtml(A.k, A.n, mf) : '')}${figBlock(B, figSvg(B, { on: onB, pick }), pick ? 'fig2' : '', q.nums ? numHtml(B.k, B.n, mf) : '')}</div>`;
  }
  return `<div class="fr-figs">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '')}</div>`;
}

/* ---------- βαθμολόγηση / grading ---------- */
export function parseFrac(s) {
  const p = parseNum(s);
  return p && p.kind === 'frac' ? { a: p.a, b: p.b } : null;
}
const toShade = (q) => q.fig.k * q.fig2.n / q.fig.n;               // κομμάτια που πρέπει να χρωματιστούν / parts to shade
const canvasW = (q) => wholesNeed(q.fig.k, q.fig.n);              // σε πόσα σχήματα χρωματίζουν / how many shapes to shade in
const isSame = (q) => q.fig.k * q.fig2.n === q.fig2.k * q.fig.n;
const rightFrac = (q) => (q.den ? { a: q.fig.k * q.den / q.fig.n, b: q.den } : { a: q.fig.k, b: q.fig.n });
const shadeCount = (q, a) => (Array.isArray(a) ? new Set(a.filter((i) => Number.isInteger(i) && i >= 0 && i < q.fig2.n * canvasW(q))).size : -1);
/* Γραμμένη απάντηση. Κλάσμα: ίσο (ή ακριβώς ίδιο, ή με τον παρονομαστή που δόθηκε). Μεικτός: ο σωστός ακέραιος και
   κλάσμα μικρότερο από 1 (με τιμή κάτω από 1 είναι απλό κλάσμα, με ακέραια τιμή μόνο ο ακέραιος).
   A written answer. Fraction: equal (or exactly the same, or with the given denominator). Mixed number: the right whole
   number and a fraction less than 1 (a value below 1 is a plain fraction, a whole value just the whole number). */
function checkWrite(q, s) {
  const p = parseNum(s);
  if (!p || !p.b) return 0;
  const { n, k } = q.fig;
  const fracOk = () => {
    if (p.kind !== 'frac') return false;
    if (q.den) return p.b === q.den && p.a * n === k * q.den;
    if (q.eq === false) return p.a === k && p.b === n;
    return p.a * n === k * p.b;
  };
  const mixOk = () => {
    const w = Math.floor(k / n), r = k - w * n;
    if (!r) return p.kind === 'int' && p.w === w;
    if (p.kind !== (w ? 'mixed' : 'frac') || p.w !== w || !(p.a >= 1 && p.a < p.b)) return false;
    if (q.den) return p.b === q.den && p.a * n === r * q.den;
    if (q.eq === false) return p.a === r && p.b === n;
    return p.a * n === r * p.b;
  };
  const form = formOf(q);
  if (form === 'mixed') return mixOk() ? 1 : 0;
  if (form === 'any') return fracOk() || mixOk() ? 1 : 0;
  return fracOk() ? 1 : 0;
}
function check(q, a) {
  if (q.task === 'shade') { const c = shadeCount(q, a); return c >= 0 && c * q.fig.n === q.fig.k * q.fig2.n ? 1 : 0; }
  if (q.task === 'same') return a === isSame(q) ? 1 : 0;
  return checkWrite(q, a);
}
/* «5 από τα 8 κομμάτια»· με πολλά σχήματα «7 κομμάτια (7/4)». / "5 of the 8 parts"; with several shapes "7 parts (7/4)". */
function shadeText(q, c) {
  const m = q.fig2.n;
  if (canvasW(q) === 1) return q.fig2.shape === 'set' ? __('{0} από τα {1} μπαλάκια', c, m) : __('{0} από τα {1} κομμάτια', c, m);
  const v = numText(c, m, mixedShown(q));
  return q.fig2.shape === 'set' ? __('{0} μπαλάκια ({1})', c, v) : __('{0} κομμάτια ({1})', c, v);
}
/* Η σωστή γραμμένη απάντηση: «7/4», «1 3/4» ή «7/4 ή 1 3/4». / The right written answer. */
function rightText(q) {
  const r = rightFrac(q);
  const a = fr(r.a, r.b), b = numText(r.a, r.b, true);
  const form = formOf(q);
  if (form === 'mixed') return b;
  if (form === 'any' && !q.pick && a !== b) return __('{0} ή {1}', a, b);
  return a;
}
function correctText(q) {
  const mf = mixedShown(q);
  if (q.task === 'shade') {
    const x = toShade(q), m = q.fig2.n, { k, n } = q.fig;
    if (canvasW(q) > 1) {
      const v = m === n ? numText(x, m, mf) : `${numText(x, m, mf)} = ${numText(k, n, mf)}`;
      return q.fig2.shape === 'set' ? __('{0} μπαλάκια ({1})', x, v) : __('{0} κομμάτια ({1})', x, v);
    }
    const t = shadeText(q, x);
    return m === n ? t : `${t} (${fr(k, n)} = ${fr(x, m)})`;
  }
  if (q.task === 'same') {
    const a = numText(q.fig.k, q.fig.n, mf), b = numText(q.fig2.k, q.fig2.n, mf);
    return isSame(q) ? __('Ναι: {0} = {1}', a, b) : __('Όχι: {0} ≠ {1}', a, b);
  }
  return rightText(q);
}

/* Τέσσερις επιλογές: η σωστή και συνηθισμένα λάθη (όχι ίσα με τη σωστή).
   Four choices: the right one and common mistakes (never equal to the right one). */
export function choicesOf(q) {
  const { n, k } = q.fig;
  const r = rightFrac(q);
  const W = wholesNeed(k, n);
  if (mixedShown(q) && k >= n) {
    // μεικτοί αριθμοί / mixed numbers
    const b = r.b, w = Math.floor(r.a / b), x = r.a - w * b;
    const out = [numText(r.a, b, true)];
    const add = (w2, a2, b2) => {
      if (!(w2 >= 0 && b2 >= 2 && b2 <= MAXD && a2 >= 0 && a2 < b2) || (!w2 && !a2)) return;
      if ((w2 * b2 + a2) * b === r.a * b2) return;
      const s = a2 ? (w2 ? `${w2} ${fr(a2, b2)}` : fr(a2, b2)) : String(w2);
      if (!out.includes(s)) out.push(s);
    };
    if (x) {
      // μέτρησαν και το μισό σχήμα ως ολόκληρο, τα άσπρα, όλα τα κομμάτια στον παρονομαστή, ξέχασαν τον ακέραιο…
      // counted the part-shape as whole, the white parts, all the parts as the denominator, forgot the whole number…
      [[w + 1, x, b], [w, b - x, b], [w, x, q.den ? 0 : W * n], [0, x, b], [w, x + 1, b], [w - 1, x, b], [w, x - 1, b], [w + 2, x, b]].forEach(([a1, a2, a3]) => add(a1, a2, a3));
    } else {
      [[w + 1, 0, b], [w - 1, 0, b], [w - 1, b - 1, b], [w, 1, b], [k, 0, b], [w + 2, 0, b]].forEach(([a1, a2, a3]) => add(a1, a2, a3));
    }
    return mixed(out.slice(0, 4), `${q.id}:o`);
  }
  const out = [fr(r.a, r.b)];
  const add = (a, b) => {
    // όχι παρονομαστής 1 (το 5/1 δεν μοιάζει με κλάσμα) και όχι ισοδύναμα με το σωστό
    // no denominator 1 (5/1 does not look like a fraction) and nothing equivalent to the right one
    if (!(a >= 1 && b >= 2 && a <= MAXN * MAXW && b <= MAXD) || a * r.b === r.a * b) return;
    const s = fr(a, b);
    if (!out.includes(s)) out.push(s);
  };
  if (q.den) {
    const d = q.den;
    [[k, d], [d - r.a, d], [r.a + 1, d], [r.a - 1, d], [r.a + 2, d], [r.a - 2, d]].forEach(([a, b]) => add(a, b));
  } else if (k > n) {
    // όλα τα κομμάτια στον παρονομαστή, μόνο το τελευταίο σχήμα, ανάποδα, τα άσπρα…
    // all the parts as the denominator, only the last shape, upside down, the white parts…
    [[k, W * n], [k - (W - 1) * n, n], [n, k], [W * n - k, n], [k + 1, n], [k - 1, n], [k, n + 1], [k + 2, n]].forEach(([a, b]) => add(a, b));
  } else {
    [[k, n - k], [n - k, n], [n, k], [k, n + 1], [k + 1, n], [k - 1, n], [k, n - 1], [k + 2, n]].forEach(([a, b]) => add(a, b));
  }
  return mixed(out.slice(0, 4), `${q.id}:o`);
}

/* Συνηθισμένα λάθη, για την αναφορά. / Common mistakes, for the report. */
function mistakeOf(q, v) {
  if (check(q, v) === 1) return '';
  if (q.task === 'shade') {
    const c = shadeCount(q, v);
    const x = toShade(q), m = q.fig2.n, { k, n } = q.fig;
    const all = m * canvasW(q);
    if (c < 0) return '';
    if (m !== n && c === k) return q.show === 'pic' ? __('χρωματίστηκαν όσα κομμάτια έχει χρωματισμένα το πρώτο σχήμα, όχι το ίδιο μέρος του') : __('χρωματίστηκαν όσα κομμάτια λέει ο αριθμητής, ενώ το σχήμα έχει {0} κομμάτια', m);
    if (c === all - x && x !== all - x) return __('χρωματίστηκαν τα κομμάτια που έπρεπε να μείνουν άσπρα');
    if (mixedShown(q) && k > n && q.show !== 'pic') {
      const w = Math.floor(k / n), part = (k - w * n) * m / n;
      if (part && c === w + part) return __('ο ακέραιος χρωματίστηκε σαν ένα κομμάτι, ενώ είναι ολόκληρο σχήμα');
      if (part && c === part) return __('χρωματίστηκε μόνο το κλάσμα του μεικτού, χωρίς τον ακέραιο');
    }
    return '';
  }
  if (q.task !== 'write') return '';
  const p = parseNum(v);
  if (!p || !p.b) return '';
  const { n, k } = q.fig;
  const form = formOf(q);
  const is = (a, b) => (p.w * p.b + p.a) * b === a * p.b;   // η απάντηση είναι ίση με a/b / the answer equals a/b
  if (is(k, n)) {
    // σωστή τιμή, αλλά όχι όπως ζητήθηκε / the right value, but not as asked
    if (form === 'mixed' && p.kind === 'frac') return k % n ? __('γράφτηκε κλάσμα, ενώ ζητήθηκε μεικτός αριθμός') : __('γράφτηκε κλάσμα, ενώ ζητήθηκε ακέραιος');
    if (p.kind === 'mixed' && p.a >= p.b) return __('το κλάσμα του μεικτού αριθμού πρέπει να είναι μικρότερο από 1');
    if (q.eq === false) return __('γράφτηκε ισοδύναμο κλάσμα, ενώ ζητήθηκε ακριβώς αυτό του σχήματος');
    return '';
  }
  if (q.den) return p.kind === 'frac' && p.a === k && p.b === q.den ? __('έμεινε ο αριθμητής του σχήματος και άλλαξε μόνο ο παρονομαστής') : '';
  if (k > n) {
    // κλάσμα μεγαλύτερο από 1 / a fraction greater than 1
    const W = wholesNeed(k, n), w = Math.floor(k / n), x = k - w * n;
    if ((p.kind === 'frac' && is(k, W * n)) || (p.kind === 'mixed' && p.w === w && p.a === x && p.b === W * n)) return __('στον παρονομαστή μπήκαν τα κομμάτια όλων των σχημάτων, ενώ μπαίνουν τα κομμάτια ενός σχήματος');
    if (p.kind === 'frac' && p.a === n && p.b === k) return __('το κλάσμα γράφτηκε ανάποδα');
    if (x && p.kind === 'frac' && is(x, n)) return __('μετρήθηκε μόνο το σχήμα που δεν είναι όλο χρωματισμένο');
    if (x && p.kind === 'mixed' && p.w === w + 1 && is((w + 1) * n + x, n)) return __('και το σχήμα που δεν είναι όλο χρωματισμένο μετρήθηκε σαν ολόκληρη μονάδα');
    if (x && p.kind === 'mixed' && p.w === w && p.a === n - x && p.b === n) return __('στο κλάσμα του μεικτού μπήκαν τα άσπρα κομμάτια');
    if (p.kind === 'frac' && p.a === W * n - k && p.b === n) return __('μετρήθηκαν τα άσπρα κομμάτια αντί για τα χρωματισμένα');
    if (x && p.kind === 'int' && p.w === w) return __('γράφτηκε μόνο ο ακέραιος, χωρίς το κλάσμα');
    return '';
  }
  if (p.kind !== 'frac') return '';
  if (p.a === k && p.b === n - k) return __('στον παρονομαστή μπήκαν μόνο τα άσπρα κομμάτια, όχι όλα');
  if (p.a === n - k && p.b === n) return __('μετρήθηκαν τα άσπρα κομμάτια αντί για τα χρωματισμένα');
  if (p.a === n && p.b === k) return __('το κλάσμα γράφτηκε ανάποδα');
  return '';
}

/* ---------- κείμενα ερώτησης / question texts ---------- */
const TXT = {
  write: () => __('Τι μέρος του σχήματος είναι χρωματισμένο; Γράψε το κλάσμα.'),
  pick: () => __('Ποιο κλάσμα δείχνει το χρωματισμένο μέρος του σχήματος;'),
  den: () => __('Τι μέρος του σχήματος είναι χρωματισμένο; Συμπλήρωσε τον αριθμητή.'),
  shade: () => __('Χρωμάτισε όσο δείχνει το κλάσμα.'),
  shadePic: () => __('Χρωμάτισε στο δεύτερο σχήμα όσο είναι χρωματισμένο στο πρώτο.'),
  same: () => __('Δείχνουν τα δύο σχήματα το ίδιο μέρος;'),
  // κλάσματα μεγαλύτερα από 1 και μεικτοί αριθμοί / fractions greater than 1 and mixed numbers
  writeBig: () => __('Κάθε σχήμα είναι μία μονάδα. Γράψε με κλάσμα πόσο είναι χρωματισμένο.'),
  writeMixed: () => __('Κάθε σχήμα είναι μία μονάδα. Γράψε με μεικτό αριθμό πόσο είναι χρωματισμένο.'),
  writeAny: () => __('Κάθε σχήμα είναι μία μονάδα. Γράψε με κλάσμα ή με μεικτό αριθμό πόσο είναι χρωματισμένο.'),
  denBig: () => __('Κάθε σχήμα είναι μία μονάδα. Πόσο είναι χρωματισμένο; Συμπλήρωσε τον αριθμητή.'),
  pickBig: () => __('Κάθε σχήμα είναι μία μονάδα. Ποιο κλάσμα δείχνει πόσο είναι χρωματισμένο;'),
  pickMixed: () => __('Κάθε σχήμα είναι μία μονάδα. Ποιος μεικτός αριθμός δείχνει πόσο είναι χρωματισμένο;'),
  shadeBig: () => __('Κάθε σχήμα είναι μία μονάδα. Χρωμάτισε όσο δείχνει το κλάσμα.'),
  shadeMixed: () => __('Κάθε σχήμα είναι μία μονάδα. Χρωμάτισε όσο δείχνει ο μεικτός αριθμός.'),
  shadePicBig: () => __('Χρωμάτισε στη δεύτερη εικόνα όσο είναι χρωματισμένο στην πρώτη.'),
  sameBig: () => __('Είναι χρωματισμένο το ίδιο και στις δύο εικόνες;')
};
export function fracText(q) {
  const A = q.fig || {}, B = q.fig2 || {};
  const big = A.k > A.n;                 // πάνω από ένα σχήμα / more than one shape
  const one = A.k >= A.n;                // τουλάχιστον μία μονάδα / at least one whole
  const form = formOf(q);
  if (q.task === 'shade') {
    if (q.show === 'pic') return big ? TXT.shadePicBig() : TXT.shadePic();
    return form === 'mixed' && one ? TXT.shadeMixed() : big ? TXT.shadeBig() : TXT.shade();
  }
  if (q.task === 'same') return big || B.k > B.n ? TXT.sameBig() : TXT.same();
  if (q.pick) return form === 'mixed' && one ? TXT.pickMixed() : big ? TXT.pickBig() : TXT.pick();
  if (one && form === 'mixed') return TXT.writeMixed();
  if (one && form === 'any') return TXT.writeAny();
  if (q.den) return big ? TXT.denBig() : TXT.den();
  return big ? TXT.writeBig() : TXT.write();
}
const isDefaultText = (s) => { const t = String(s || '').trim(); return !t || Object.values(TXT).some((f) => f() === t); };

/* ---------- έλεγχος / validation ---------- */
const validParts = (k, n, max) => { const step = n / gcd(k, n); const out = []; for (let m = step; m <= max && out.length < 4; m += step) out.push(m); return out; };
function problems(q) {
  const e = [];
  const A = q.fig || {}, B = q.fig2 || {};
  const nOk = (f) => Number.isInteger(f.n) && f.n >= 1 && f.n <= MAXN;
  if (!FR_TASKS.includes(q.task)) return [__('διάλεξε τι κάνουν τα παιδιά')];
  if (![A, B].every((f) => !f.shape || FR_SHAPES.includes(f.shape))) return [__('διάλεξε σχήμα')];
  const most = (f) => f.n * MAXW;   // έως MAXW σχήματα / up to MAXW shapes
  if (q.task === 'write') {
    if (!nOk(A)) e.push(__('τα κομμάτια πρέπει να είναι από 1 έως {0}', MAXN));
    else if (!(A.k >= 1)) e.push(__('χρωμάτισε τουλάχιστον ένα κομμάτι'));
    else if (A.k > most(A)) e.push(__('μπαίνουν έως {0} σχήματα, άρα έως {1} χρωματισμένα κομμάτια', MAXW, most(A)));
    else if (q.den && (A.k * q.den) % A.n) e.push(__('με παρονομαστή {0} δεν γράφεται ακριβώς το {1}· δοκίμασε {2}', q.den, fr(A.k, A.n), validParts(A.k, A.n, MAXD).join(', ')));
    else if (q.pick && choicesOf(q).length < 3) e.push(__('δεν βγαίνουν αρκετές λάθος επιλογές· άλλαξε τα κομμάτια'));
  } else if (q.task === 'shade') {
    if (!nOk(A)) e.push(__('ο παρονομαστής πρέπει να είναι από 1 έως {0}', MAXN));
    else if (!(A.k >= 1)) e.push(__('ο αριθμητής πρέπει να είναι τουλάχιστον 1'));
    else if (A.k > most(A)) e.push(__('μπαίνουν έως {0} σχήματα, άρα ο αριθμητής μπορεί να είναι έως {1}', MAXW, most(A)));
    else if (!nOk(B)) e.push(__('το σχήμα που χρωματίζουν πρέπει να έχει από 1 έως {0} κομμάτια', MAXN));
    else if ((A.k * B.n) % A.n) e.push(__('με {0} κομμάτια δεν χρωματίζεται ακριβώς το {1}· βάλε {2} κομμάτια', B.n, fr(A.k, A.n), validParts(A.k, A.n, MAXN).join(', ')));
  } else {
    [A, B].forEach((f, j) => {
      const which = j ? __('στο δεύτερο σχήμα') : __('στο πρώτο σχήμα');
      if (!nOk(f)) e.push(__('{0}: τα κομμάτια πρέπει να είναι από 1 έως {1}', which, MAXN));
      else if (!(f.k >= 1)) e.push(__('{0}: χρωμάτισε τουλάχιστον ένα κομμάτι', which));
      else if (f.k > most(f)) e.push(__('{0}: μπαίνουν έως {1} σχήματα, άρα έως {2} χρωματισμένα κομμάτια', which, MAXW, most(f)));
    });
  }
  return e;
}

/* ---------- επεξεργαστής / editor ---------- */
const stepper = (id, path, val, label, min, max) => {
  const fid = `frn-${id}-${path.replace('.', '-')}`;
  return `<div class="fr-step"><label class="fr-step-l" for="${fid}">${esc(label)}</label><div class="fr-step-c">
    <button type="button" class="icon-btn fr-step-b" data-step="${path}" data-d="-1" ${val <= min ? 'disabled' : ''} aria-label="${esc(__('Λιγότερα: {0}', label))}">−</button>
    <input class="input fr-num" id="${fid}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${esc(val)}" data-fr="${path}">
    <button type="button" class="icon-btn fr-step-b" data-step="${path}" data-d="1" ${val >= max ? 'disabled' : ''} aria-label="${esc(__('Περισσότερα: {0}', label))}">+</button></div></div>`;
};
const shapePicker = (id, path, cur, legend) => `<fieldset class="fr-shapes"><legend class="label">${esc(legend)}</legend><div class="fr-sh-list">${FR_SHAPES.map((s) => `<label class="fr-sh"><input type="radio" name="frs-${id}-${path.replace('.', '-')}" value="${s}" data-fr="${path}" ${cur === s ? 'checked' : ''}><span>${SHAPE_ICON[s]}${esc(shapeName(s))}</span></label>`).join('')}</div></fieldset>`;
const toggle = (path, on, text) => `<label class="pn-row fr-tog"><span>${text}</span><input type="checkbox" class="tog" data-fr="${path}" ${on ? 'checked' : ''}></label>`;
const segment = (id, path, cur, legend, opts) => `<fieldset class="fr-seg"><legend class="label">${esc(legend)}</legend><div class="seg">${opts.map(([v, t]) => `<label class="seg-c"><input type="radio" name="frg-${id}-${path}" value="${v}" data-fr="${path}" ${cur === v ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
const limits = (q, path) => {
  const [f, p] = path.split('.');
  if (path === 'den') return { min: 1, max: MAXD };
  if (p === 'k') return { min: 0, max: Math.max(1, Math.min(MAXN, (q[f] || {}).n || MAXN)) * MAXW };
  return { min: 1, max: MAXN };
};
/* Κλάσμα ή μεικτός: φαίνεται μόνο όταν το κλάσμα φτάνει τη μονάδα. / Fraction or mixed: shown only from one whole up. */
const formSeg = (id, q, legend, opts) => segment(id, 'form', opts.some(([v]) => v === 'any') ? formOf(q) : (mixedShown(q) ? 'mixed' : 'frac'), legend, opts);

function controls(q, id) {
  const A = q.fig, B = q.fig2;
  const L = (p) => limits(q, p);
  if (q.task === 'shade') {
    return `<div class="fr-row">${stepper(id, 'fig.k', A.k, __('Αριθμητής'), 1, L('fig.k').max)}${stepper(id, 'fig.n', A.n, __('Παρονομαστής'), 1, MAXN)}</div>
      ${segment(id, 'show', q.show === 'pic' ? 'pic' : 'num', __('Το κλάσμα φαίνεται'), [['num', __('Με αριθμούς')], ['pic', __('Με σχήμα')]])}
      ${q.show !== 'pic' && A.k >= A.n ? formSeg(id, q, __('Ο αριθμός γράφεται σαν'), [['frac', __('Κλάσμα')], ['mixed', __('Μεικτός αριθμός')]]) : ''}
      ${q.show === 'pic' ? shapePicker(id, 'fig.shape', A.shape, __('Το σχήμα του κλάσματος')) : ''}
      <div class="fr-group"><p class="fr-sub">${__('Το σχήμα που χρωματίζουν')}</p>${shapePicker(id, 'fig2.shape', B.shape, __('Σχήμα'))}
        <div class="fr-row">${stepper(id, 'fig2.n', B.n, __('Κομμάτια'), 1, MAXN)}</div>
        <p class="hint">${__('Με άλλα κομμάτια από τον παρονομαστή, π.χ. 2/3 σε 6 κομμάτια, τα παιδιά βρίσκουν ισοδύναμο κλάσμα.')}</p>
        <p class="hint">${__('Με αριθμητή μεγαλύτερο από τον παρονομαστή, π.χ. 7/4, τα παιδιά χρωματίζουν σε δύο ή περισσότερα σχήματα.')}</p></div>`;
  }
  if (q.task === 'same') {
    const one = (key, f, title) => `<div class="fr-group"><p class="fr-sub">${title}</p>${shapePicker(id, key + '.shape', f.shape, __('Σχήμα'))}
      <div class="fr-row">${stepper(id, key + '.n', f.n, __('Κομμάτια'), 1, MAXN)}${stepper(id, key + '.k', f.k, __('Χρωματισμένα'), 0, L(key + '.k').max)}</div></div>`;
    return `${one('fig', A, __('Πρώτο σχήμα'))}${one('fig2', B, __('Δεύτερο σχήμα'))}
      <p class="hint">${__('Πάτα τα κομμάτια στα σχήματα πάνω για να διαλέξεις ποια θα είναι χρωματισμένα.')}</p>
      ${toggle('nums', q.nums, __('Γράψε τα κλάσματα κάτω από τα σχήματα'))}
      ${q.nums && (A.k >= A.n || B.k >= B.n) ? formSeg(id, q, __('Κάτω από τα σχήματα γράφονται'), [['frac', __('Κλάσματα')], ['mixed', __('Μεικτοί αριθμοί')]]) : ''}
      ${toggle('mix', q.mix, __('Σκόρπια χρωματισμένα κομμάτια'))}`;
  }
  return `${shapePicker(id, 'fig.shape', A.shape, __('Σχήμα'))}
    <div class="fr-row">${stepper(id, 'fig.n', A.n, __('Κομμάτια'), 1, MAXN)}${stepper(id, 'fig.k', A.k, __('Χρωματισμένα'), 0, L('fig.k').max)}</div>
    <p class="hint">${__('Πάτα τα κομμάτια στο σχήμα πάνω για να διαλέξεις ποια θα είναι χρωματισμένα.')}</p>
    <p class="hint">${__('Με περισσότερα χρωματισμένα από τα κομμάτια, π.χ. 7 σε σχήμα με 4, μπαίνει και δεύτερο σχήμα: κλάσμα μεγαλύτερο από 1.')}</p>
    ${toggle('mix', q.mix, __('Σκόρπια χρωματισμένα κομμάτια'))}
    ${segment(id, 'pick', q.pick ? 'choose' : 'type', __('Πώς απαντούν'), [['type', __('Γράφουν το κλάσμα')], ['choose', __('Διαλέγουν από 4')]])}
    ${A.k >= A.n ? (q.pick ? formSeg(id, q, __('Οι επιλογές είναι'), [['frac', __('Κλάσματα')], ['mixed', __('Μεικτοί αριθμοί')]])
      : formSeg(id, q, __('Γράφουν'), [['frac', __('Κλάσμα')], ['mixed', __('Μεικτό αριθμό')], ['any', __('Ό,τι θέλουν')]])) : ''}
    ${q.pick || q.den ? '' : toggle('eq', q.eq !== false, __('Δέχομαι και ισοδύναμα, π.χ. 1/2 για τα 4/8'))}
    ${toggle('denOn', !!q.den, __('Δίνω εγώ τον παρονομαστή'))}
    ${q.den ? `<div class="fr-row">${stepper(id, 'den', q.den, __('Παρονομαστής'), 1, MAXD)}</div>` : ''}`;
}
function previewHtml(q) {
  const errs = problems(q);
  const opts = q.task === 'write' && q.pick && !errs.length
    ? `<p class="fr-prev-opts"><span>${__('Επιλογές:')}</span>${choicesOf(q).map((s) => `<span class="fr-chip${check(q, s) === 1 ? ' is-right' : ''}">${valHtml(s)}</span>`).join('')}</p>` : '';
  return `${shownHtml(q, 'edit')}${opts}${errs.length ? `<p class="fr-prev-err">${esc(cap(errs[0]))}.</p>` : `<p class="fr-prev-a">${__('Σωστή απάντηση:')} <b>${esc(correctText(q))}</b></p>`}`;
}
function editHtml(q, i) {
  const id = esc(i);
  const tasks = [
    ['write', __('Γράφουν το κλάσμα'), __('Βλέπουν το σχήμα')],
    ['shade', __('Χρωματίζουν'), __('Βλέπουν το κλάσμα')],
    ['same', __('Ίδιο μέρος;'), __('Δύο σχήματα, Ναι ή Όχι')]
  ];
  return `<div class="fr-ed">
    <fieldset class="fr-tasks"><legend class="label">${__('Τι κάνουν τα παιδιά;')}</legend><div class="fr-task-grid">${tasks.map(([v, t, d]) => `<label class="fr-task"><input type="radio" name="frt-${id}" value="${v}" data-fr="task" ${q.task === v ? 'checked' : ''}><span><b>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join('')}</div></fieldset>
    <div class="fr-prev" data-fr-prev aria-live="polite">${previewHtml(q)}</div>
    <div class="fr-ctl">${controls(q, id)}</div></div>`;
}
/* Αλλαγή είδους: σχήματα που ταιριάζουν στο νέο είδος. / Changing the task: shapes that suit the new task. */
function switchTask(q, task) {
  const was = q.task;
  q.task = task;
  const A = q.fig;
  if (task === 'shade' && !(q.fig2 && q.fig2.n >= 1 && (A.k * q.fig2.n) % A.n === 0)) q.fig2 = { shape: A.shape, n: A.n, k: 0 };
  if (task === 'same' && was !== 'same') {
    const n2 = A.n * 2 <= MAXN ? A.n * 2 : A.n;
    q.fig2 = { shape: A.shape, n: n2, k: A.k * n2 / A.n };
  }
}
function bindEditor(root, q, change, redraw) {
  const get = (path) => { const [a, b] = path.split('.'); return b ? (q[a] || {})[b] : q[a]; };
  const put = (path, v) => { const [a, b] = path.split('.'); if (b) q[a] = Object.assign({}, q[a], { [b]: v }); else q[a] = v; };
  const refresh = () => { const box = root.querySelector('[data-fr-prev]'); if (box) box.innerHTML = previewHtml(q); };
  /* Το κείμενο της ερώτησης αλλάζει μαζί με το είδος, αν δεν το έγραψε ο εκπαιδευτικός.
     The question text follows the task, unless the teacher wrote their own. */
  const retext = () => {
    if (!isDefaultText(q.text)) return;
    const now = fracText(q);
    if (q.text === now) return;
    q.text = now;
    const card = root.closest('.qe');
    const ta = card && card.querySelector('.qe-text');
    if (ta) { ta.value = now; ta.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  /* Αριθμός σε πεδίο. Όσο γράφουν (final = false) δεν «διορθώνουμε» τα άλλα πεδία, για να μη χαθεί τίποτα στο ενδιάμεσο.
     A number in a field. While typing (final = false) the other fields are left alone, so nothing is lost on the way. */
  const setNum = (path, v, final) => {
    const lim = limits(q, path);
    const val = Math.max(lim.min, Math.min(lim.max, v));
    put(path, val);
    const [f, p] = path.split('.');
    if (final && (p === 'n' || p === 'k')) {
      const o = Object.assign({}, q[f]);
      // με άλλα κομμάτια, τα πατημένα του δεύτερου σχήματος δεν ισχύουν πια / with other parts, taps beyond the first shape no longer fit
      if (p === 'k' || (o.on || []).some((i) => i >= o.n)) delete o.on;
      if (p === 'n') { if (o.rows && o.n % o.rows) delete o.rows; if (o.k > o.n * MAXW) o.k = o.n * MAXW; }
      q[f] = o;
    }
    return val;
  };
  const focusIn = (card, sels) => {
    for (const s of sels) { const el = card && card.querySelector(s); if (el && !el.disabled) { el.focus(); return; } }
  };
  root.addEventListener('input', (e) => {
    const t = e.target;
    const p = t.dataset.fr;
    if (!p || t.type !== 'number' || !/^\d+$/.test(t.value)) return;
    const lim = limits(q, p);
    if (Number(t.value) < lim.min || Number(t.value) > lim.max) return;
    setNum(p, Number(t.value), false);
    change();
    refresh();
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    const p = t.dataset.fr;
    if (!p) return;
    if (t.type === 'number') {
      if (/^\d+$/.test(t.value)) setNum(p, Number(t.value), true);
      retext();
      change();
      redraw(`[data-fr="${p}"]`);
      return;
    }
    if (t.type === 'checkbox') {
      if (p === 'denOn') q.den = t.checked ? (q.fig.n * 2 <= MAXD ? q.fig.n * 2 : q.fig.n) : 0;
      else if (p === 'mix') { q.mix = t.checked; q.fig = Object.assign({}, q.fig); delete q.fig.on; q.fig2 = Object.assign({}, q.fig2); delete q.fig2.on; }
      else put(p, t.checked);
    } else if (t.type === 'radio') {
      if (p === 'task') switchTask(q, t.value);
      else if (p === 'pick') q.pick = t.value === 'choose';
      else if (p.endsWith('.shape')) { const f = p.split('.')[0]; q[f] = Object.assign({}, q[f], { shape: t.value }); delete q[f].on; delete q[f].rows; }
      else put(p, t.value);
    }
    retext();
    change();
    redraw(t.type === 'radio' ? `[data-fr="${p}"][value="${t.value}"]` : `[data-fr="${p}"]`);
  });
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]');
    if (s) {
      const p = s.dataset.step;
      const card = root.closest('.qe') || root.parentNode;
      setNum(p, (Number(get(p)) || 0) + Number(s.dataset.d), true);
      retext();
      change();
      redraw();
      focusIn(card, [`[data-step="${p}"][data-d="${s.dataset.d}"]`, `[data-fr="${p}"]`]);
      return;
    }
    // Πάτημα σε κομμάτι της προεπισκόπησης: χρωματίζεται ή ξεβάφει. / Tapping a part in the preview shades or clears it.
    const part = e.target.closest('.fr-p');
    const box = part && part.closest('[data-fig]');
    if (!box || !root.querySelector('[data-fr-prev]').contains(box)) return;
    const key = box.dataset.fig;
    const f = Object.assign({}, q[key]);
    const on = shadedOf(f, q.mix, key === 'fig' ? seedA(q) : seedB(q));
    const i = Number(part.dataset.p);
    if (on.has(i)) on.delete(i); else on.add(i);
    f.on = Array.from(on).sort((a, b) => a - b);
    f.k = f.on.length;
    q[key] = f;
    retext();
    if (q.mix) {
      // τα σκόρπια κομμάτια του άλλου σχήματος μένουν όπως φαίνονται / the other shape keeps its scattered parts as shown
      const other = key === 'fig' ? 'fig2' : 'fig';
      if (q.task === 'same') q[other] = Object.assign({}, q[other], { on: Array.from(shadedOf(q[other], true, other === 'fig' ? seedA(q) : seedB(q))) });
      q.mix = false;
    }
    change();
    redraw();
  });
}

/* ---------- χρωμάτισμα με δάχτυλο, ποντίκι ή πληκτρολόγιο / shading by finger, mouse or keyboard ---------- */
function bindPaint(svg, onChange) {
  const parts = Array.from(svg.querySelectorAll('.fr-p'));
  const ring = svg.querySelector('.fr-focus');
  const on = new Set();
  let mode = null, locked = false;
  const put = (el, v) => {
    const i = Number(el.dataset.p);
    if (v === on.has(i)) return false;
    if (v) on.add(i); else on.delete(i);
    el.classList.toggle('is-on', v);
    el.setAttribute('aria-checked', String(v));
    return true;
  };
  const roving = (el) => { parts.forEach((p) => p.setAttribute('tabindex', p === el ? '0' : '-1')); };
  // Πατάς ένα κομμάτι και σέρνεις: όσα περνάς παίρνουν το ίδιο χρώμα. / Press a part and drag: the parts you cross follow it.
  svg.addEventListener('pointerdown', (e) => {
    if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = e.target.closest('.fr-p');
    if (!el) return;
    e.preventDefault();
    mode = !on.has(Number(el.dataset.p));
    if (put(el, mode)) onChange(on);
    roving(el);
    try { svg.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
  });
  svg.addEventListener('pointermove', (e) => {
    if (mode === null || locked) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const el = hit && hit.closest ? hit.closest('.fr-p') : null;
    if (el && svg.contains(el) && put(el, mode)) onChange(on);
  });
  const stop = () => { mode = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => svg.addEventListener(t, stop));
  svg.addEventListener('keydown', (e) => {
    const el = e.target.closest && e.target.closest('.fr-p');
    if (!el || locked) return;
    const i = Number(el.dataset.p);
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (put(el, !on.has(i))) onChange(on); return; }
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: parts.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = parts[(to + parts.length) % parts.length];
    roving(next);
    next.focus();
  });
  svg.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest('.fr-p');
    if (el && ring) { ring.setAttribute('d', el.getAttribute('d')); ring.classList.add('is-on'); }
  });
  svg.addEventListener('focusout', () => { if (ring) ring.classList.remove('is-on'); });
  return {
    value: () => Array.from(on).sort((a, b) => a - b),
    clear() { let ch = false; parts.forEach((p) => { if (put(p, false)) ch = true; }); if (ch) onChange(on); },
    lock() {
      locked = true;
      mode = null;
      svg.classList.add('is-locked');
      parts.forEach((p) => { p.removeAttribute('tabindex'); p.setAttribute('aria-disabled', 'true'); });
      if (ring) ring.classList.remove('is-on');
    }
  };
}

/* ---------- ο τύπος / the type ----------
   h: βοηθήματα του qtypes.js (κεφαλίδα, μπάρες, χρώματα επιλογών). / h: helpers from qtypes.js. */
export function makeFrac(h) {
  const card = (q, inner) => `<div class="q-card fr-card"><h1 class="q-text">${esc(q.text)}</h1>${inner}</div>`;
  const optBtn = (pos, data, mark, html) => `<button type="button" class="opt" ${data} style="${h.optStyle(pos)}"><span class="opt-l" aria-hidden="true">${mark}</span><span class="opt-t">${html}</span><span class="opt-mark" aria-hidden="true"></span></button>`;

  function playWrite(root, q, ctx) {
    const den = q.den || 0;
    // Κουτί για τον ακέραιο, όταν δέχεται μεικτό αριθμό. / A box for the whole number, when a mixed number is accepted.
    const whole = formOf(q) !== 'frac' && q.fig.k >= q.fig.n;
    const box = (attr, label, max) => `<input class="fr-box" ${attr} type="text" inputmode="numeric" autocomplete="off" maxlength="${max}" aria-label="${esc(label)}">`;
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<form class="fr-ans" novalidate>
      <div class="fr-in${whole ? ' fr-in-mixed' : ''}" role="group" aria-label="${esc(whole ? __('Ο αριθμός σου') : __('Το κλάσμα σου'))}">
        ${whole ? box('data-w', __('Ακέραιος'), 9) : ''}
        <span class="fr-col">
          ${box('data-a', __('Αριθμητής'), 7)}
          <span class="fr-line" aria-hidden="true"></span>
          ${den ? `<span class="fr-box is-fixed"><span class="sr">${esc(__('Παρονομαστής'))} </span>${den}</span>` : box('data-b', __('Παρονομαστής'), 3)}
        </span>
      </div>
      <button class="btn btn-sun btn-lg" type="submit" data-submit disabled>${__('Υποβολή')}</button></form>`;
    const Wb = root.querySelector('[data-w]');
    const A = root.querySelector('[data-a]');
    const B = root.querySelector('[data-b]');
    const sub = root.querySelector('[data-submit]');
    const boxes = [Wb, A, B].filter(Boolean);
    /* Η απάντηση: «7/4», «1 3/4» ή «2»· null όσο λείπει κάτι. / The answer: "7/4", "1 3/4" or "2"; null while incomplete. */
    const answer = () => {
      const w = Wb ? Wb.value : '', a = A.value, b = B ? B.value : String(den);
      const hasA = a !== '', hasB = !B || b !== '';   // με δοσμένο παρονομαστή, υπάρχει ήδη / a given denominator is always there
      if (hasA && hasB) return Number(w) > 0 ? `${Number(w)} ${fr(Number(a), Number(b))}` : fr(Number(a), Number(b));
      if (!hasA && (!B || !hasB)) return w !== '' ? String(Number(w)) : null;   // μόνο ακέραιος / just a whole number
      return null;   // μισό κλάσμα / half a fraction
    };
    const sync = () => { sub.disabled = !answer(); };
    const digits = (el, max) => { el.value = el.value.replace(/\D+/g, '').slice(0, max); };
    // Αν γράψουν «3/8» στο πάνω κουτί, το 8 πάει κάτω. / Typing "3/8" in the top box moves the 8 down.
    A.addEventListener('input', () => {
      const m = /^\D*(\d{0,3})\D*\/\D*(\d{0,3})/.exec(A.value);
      if (m && B) { A.value = m[1]; if (m[2]) B.value = m[2]; B.focus(); } else digits(A, 3);
      sync();
    });
    // Στο κουτί του ακέραιου: «1 3/4» μοιράζεται στα τρία κουτιά, «7/4» πάει στο κλάσμα.
    // In the whole-number box: "1 3/4" is split over the three boxes, "7/4" goes to the fraction.
    if (Wb) {
      Wb.addEventListener('input', () => {
        const v = Wb.value;
        let m;
        if ((m = /^\D*(\d{1,3})\D*\/\D*(\d{0,3})/.exec(v)) && !/^\D*\d+\s+\d/.test(v)) {
          Wb.value = ''; A.value = m[1]; if (B && m[2]) B.value = m[2];
          (B && !B.value ? B : A).focus();
        } else if ((m = /^\D*(\d{1,3})\s+(\d{0,3})(?:\D*\/\D*(\d{0,3}))?/.exec(v))) {
          Wb.value = m[1]; if (m[2]) A.value = m[2]; if (B && m[3]) B.value = m[3];
          (m[2] && B && (m[3] !== undefined || v.includes('/')) ? B : A).focus();
        } else digits(Wb, 3);
        sync();
      });
      Wb.addEventListener('keydown', (e) => { if ((e.key === 'Enter' && !A.value) || (e.key === 'ArrowRight' && Wb.selectionStart === Wb.value.length)) { e.preventDefault(); A.focus(); } });
      A.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !A.value) { e.preventDefault(); Wb.focus(); } });
    }
    if (B) {
      B.addEventListener('input', () => { digits(B, 3); sync(); });
      B.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !B.value) { e.preventDefault(); A.focus(); } });
    }
    A.addEventListener('keydown', (e) => { if (e.key === 'Enter' && B && !B.value && A.value) { e.preventDefault(); B.focus(); } });
    root.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = answer();
      if (v) ctx.submit(v);
    });
    if (finePointer()) setTimeout(() => { try { boxes[0].focus({ preventScroll: true }); } catch (er) { /* ignore */ } }, 60);
    const wrap = root.querySelector('.fr-in');
    const off = () => { boxes.forEach((el) => { el.disabled = true; }); };
    return {
      reveal(a, f) { off(); sub.hidden = true; wrap.classList.add(f === 1 ? 'is-right' : 'is-wrong'); },
      disable() { off(); sub.disabled = true; }
    };
  }

  function playChoose(root, q, ctx) {
    const list = choicesOf(q);
    const order = ctx.shuffle ? shuffle(list) : list;
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<div class="q-opts fr-opts" role="group" aria-label="${esc(__('Απαντήσεις'))}">${order.map((v, pos) => optBtn(pos, `data-v="${esc(v)}"`, h.LETTERS[pos], valHtml(v))).join('')}</div>`;
    const btns = Array.from(root.querySelectorAll('.opt'));
    btns.forEach((b) => b.addEventListener('click', () => ctx.submit(b.dataset.v)));
    return {
      reveal(a) {
        btns.forEach((b) => {
          b.disabled = true;
          if (check(q, b.dataset.v) === 1) { b.classList.add('is-right'); b.querySelector('.opt-mark').textContent = '✓'; }
          else if (b.dataset.v === a) { b.classList.add('is-wrong'); b.querySelector('.opt-mark').textContent = '✗'; }
          else b.classList.add('is-dim');
        });
      },
      disable() { btns.forEach((b) => { b.disabled = true; }); }
    };
  }

  function playShade(root, q, ctx) {
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<div class="q-submit fr-acts">
      <button type="button" class="btn btn-line" data-clear hidden>${__('Σβήσε τα χρώματα')}</button>
      <button class="btn btn-sun btn-lg" type="button" data-submit disabled>${__('Υποβολή')}</button></div>`;
    const canvas = root.querySelector('[data-canvas]');
    const sub = root.querySelector('[data-submit]');
    const clr = root.querySelector('[data-clear]');
    const paint = bindPaint(canvas.querySelector('svg'), (on) => { sub.disabled = !on.size; clr.hidden = !on.size; });
    clr.addEventListener('click', () => paint.clear());
    sub.addEventListener('click', () => ctx.submit(paint.value()));
    const done = () => { paint.lock(); root.querySelector('.fr-acts').hidden = true; };
    return {
      reveal(a, f) {
        done();
        canvas.classList.add(f === 1 ? 'is-right' : 'is-wrong');
        if (f !== 1) {
          const x = toShade(q);
          root.querySelector('.fr-card').insertAdjacentHTML('beforeend', `<div class="fr-sol"><p class="fr-sol-h">${__('Σωστό:')} ${numHtml(x, q.fig2.n, mixedShown(q))}</p>${figSvg(q.fig2, { on: firstN(x), wholes: canvasW(q) })}</div>`);
        }
      },
      disable() { done(); }
    };
  }

  function playSame(root, q, ctx) {
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<div class="q-opts q-opts-tf" role="group" aria-label="${esc(__('Απαντήσεις'))}">
      ${optBtn(0, 'data-k="1"', '=', esc(__('Ναι')))}${optBtn(3, 'data-k="0"', '≠', esc(__('Όχι')))}</div>`;
    const btns = Array.from(root.querySelectorAll('.opt'));
    btns.forEach((b) => b.addEventListener('click', () => ctx.submit(b.dataset.k === '1')));
    return {
      reveal(a) {
        const yes = isSame(q);
        btns.forEach((b) => {
          const v = b.dataset.k === '1';
          b.disabled = true;
          if (v === yes) { b.classList.add('is-right'); b.querySelector('.opt-mark').textContent = '✓'; }
          else if (v === a) { b.classList.add('is-wrong'); b.querySelector('.opt-mark').textContent = '✗'; }
          else b.classList.add('is-dim');
        });
        const mf = mixedShown(q);
        root.querySelector('.fr-card').insertAdjacentHTML('beforeend', `<p class="fr-eqline">${numHtml(q.fig.k, q.fig.n, mf)}<span aria-hidden="true">${yes ? '=' : '≠'}</span><span class="sr">${yes ? __('είναι ίσο με') : __('δεν είναι ίσο με')}</span>${numHtml(q.fig2.k, q.fig2.n, mf)}</p>`);
      },
      disable() { btns.forEach((b) => { b.disabled = true; }); }
    };
  }

  return {
    label: __('Κλάσματα με σχήματα'), desc: __('Τα παιδιά γράφουν το κλάσμα ενός σχήματος, χρωματίζουν κομμάτια ή βρίσκουν ισοδύναμα.'), scored: true, noImage: true, longer: true,
    blank: () => {
      const q = { task: 'write', fig: { shape: 'circle', n: 8, k: 3 }, fig2: { shape: 'bar', n: 6, k: 4 }, show: 'num', form: 'frac', eq: true, den: 0, pick: false, mix: false, nums: false, time: 45 };
      q.text = fracText(q);
      return q;
    },
    edit: editHtml,
    bind: bindEditor,
    validate: problems,
    tidy(q) {
      const f = (x, k0) => {
        const n = clampI(x && x.n, 1, MAXN, 4);
        const o = { shape: FR_SHAPES.includes(x && x.shape) ? x.shape : 'circle', n, k: clampI(x && x.k, 0, n * MAXW, k0) };
        if (x && Array.isArray(x.on)) {
          const on = Array.from(new Set(x.on.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < n * MAXW))).sort((a, b) => a - b);
          if (on.length === o.k) o.on = on;
        }
        if (x && x.rows && o.shape === 'rect' && o.n % x.rows === 0) o.rows = clampI(x.rows, 1, MAXN, 1);
        return o;
      };
      q.task = FR_TASKS.includes(q.task) ? q.task : 'write';
      q.fig = f(q.fig, 1);
      q.fig2 = f(q.fig2, 0);
      q.show = q.show === 'pic' ? 'pic' : 'num';
      q.form = formOf(q);
      q.eq = q.eq !== false;
      q.den = clampI(q.den, 0, MAXD, 0);
      q.pick = !!q.pick;
      q.mix = !!q.mix;
      q.nums = !!q.nums;
    },
    play(root, q, ctx) {
      if (q.task === 'shade') return playShade(root, q, ctx);
      if (q.task === 'same') return playSame(root, q, ctx);
      return q.pick ? playChoose(root, q, ctx) : playWrite(root, q, ctx);
    },
    check,
    describe(q, a) {
      if (q.task === 'shade') { const c = shadeCount(q, a); return c < 0 ? '—' : shadeText(q, c); }
      if (q.task === 'same') return a === true ? __('Ναι') : a === false ? __('Όχι') : '—';
      const p = parseNum(a);
      return p ? numOf(p) : a ? String(a) : '—';
    },
    correct: correctText,
    sample(q, good) {
      if (q.task === 'shade') {
        const x = toShade(q), all = q.fig2.n * canvasW(q);
        const c = good ? x : q.fig.k !== x ? q.fig.k : x < all ? x + 1 : x - 1;
        return Array.from({ length: Math.max(0, c) }, (_, i) => i);
      }
      if (q.task === 'same') return good ? isSame(q) : !isSame(q);
      const r = rightFrac(q);
      const asMixed = formOf(q) === 'mixed';
      if (good) return asMixed ? numText(r.a, r.b, true) : fr(r.a, r.b);
      const { n, k } = q.fig;
      let pool;
      if (q.pick) pool = choicesOf(q);
      else if (q.den) pool = [fr(k, q.den), fr(r.a + 1, q.den)];
      else if (k > n) {
        const W = wholesNeed(k, n), w = Math.floor(k / n), x = k - w * n;
        pool = asMixed
          ? [x ? `${w + 1} ${fr(x, n)}` : String(w + 1), x ? `${w} ${fr(n - x, n)}` : String(w + 2), x ? fr(x, n) : String(w + 1), fr(k, n)]
          : [fr(k, W * n), fr(n, k), fr(x || n, n), fr(k + 1, n)];
      } else pool = [fr(k, Math.max(1, n - k)), fr(n, k), fr(Math.max(1, n - k), n), fr(k + 1, n)];
      const wrong = pool.filter((s) => check(q, s) !== 1);
      return wrong.length ? wrong[Math.floor(Math.random() * wrong.length)] : fr(k + 1, n + 1);
    },
    summary(q, answers) {
      const total = answers.length;
      const groups = new Map();
      answers.forEach((x) => {
        const key = q.task === 'shade' ? String(shadeCount(q, x.v)) : q.task === 'same' ? String(x.v) : (parseNum(x.v) ? numOf(parseNum(x.v)) : '—');
        const g = groups.get(key) || { v: x.v, n: 0 };
        g.n++;
        groups.set(key, g);
      });
      let rows;
      if (q.task === 'same') {
        const yes = answers.filter((x) => x.v === true).length, no = answers.filter((x) => x.v === false).length;
        rows = h.bar(__('Ναι'), yes, total, isSame(q)) + h.bar(__('Όχι'), no, total, !isSame(q)) + (total - yes - no ? h.bar(__('Χωρίς απάντηση'), total - yes - no, total, false) : '');
      } else {
        const keys = Array.from(groups.keys()).sort((a, b) => groups.get(b).n - groups.get(a).n).slice(0, 8);
        rows = keys.map((key) => {
          const g = groups.get(key);
          const label = q.task === 'shade' ? (Number(key) < 0 ? '—' : shadeText(q, Number(key))) : key;
          return h.bar(label, g.n, total, check(q, g.v) === 1);
        }).join('');
      }
      const notes = [];
      groups.forEach((g, key) => {
        const why = mistakeOf(q, g.v);
        if (!why) return;
        const what = q.task === 'shade' ? shadeText(q, Number(key)) : key;
        notes.push({ n: g.n, html: `<li><b>${esc(what)}</b> (${esc(plural(g.n, __('παιδί'), __('παιδιά')))}): ${esc(why)}.</li>` });
      });
      notes.sort((a, b) => b.n - a.n);
      return `<div class="sb">${rows}</div>${notes.length ? `<div class="fr-notes"><p class="fr-notes-h">${__('Συνηθισμένα λάθη')}</p><ul>${notes.map((x) => x.html).join('')}</ul></div>` : ''}`;
    },
    /* Τα σχήματα της ερώτησης, για την αναφορά. / The question's shapes, for the report. */
    figure: (q) => `<div class="fr-rep">${shownHtml(q, 'static')}</div>`,
    /* Για το «Ζήτα βοήθεια από φίλο» του Εκατομμυριούχου. / For the Millionaire's "phone a friend". */
    hint(q) {
      const sure = Math.random() < 0.78;
      if (q.task === 'shade') { const x = toShade(q); return __('«Νομίζω πως πρέπει να χρωματίσεις {0} κομμάτια.»', sure || x < 2 ? x : x - 1); }
      if (q.task === 'same') return (sure ? isSame(q) : !isSame(q)) ? __('«Μου φαίνεται πως δείχνουν το ίδιο μέρος.»') : __('«Μου φαίνεται πως δεν δείχνουν το ίδιο μέρος.»');
      const r = rightFrac(q);
      const { n, k } = q.fig;
      const asMixed = formOf(q) === 'mixed' && k >= n;
      const top = asMixed ? r.a % r.b : r.a;
      if (q.den && top) return __('«Νομίζω πως ο αριθμητής είναι {0}.»', sure ? top : top + 1);
      if (asMixed) { const w = Math.floor(k / n); return __('«Νομίζω πως ο ακέραιος είναι {0}.»', sure ? w : w + 1); }
      if (k > n) return __('«Ο παρονομαστής είναι όσα κομμάτια έχει ένα σχήμα: {0}.»', r.b);
      return __('«Μέτρησε όλα τα κομμάτια: ο παρονομαστής είναι {0}.»', r.b);
    },
    /* Στους παλιούς συνδέσμους «Κάρτες μελέτης»: μπροστά το σχήμα, πίσω η απάντηση.
       In old "Flashcards" links: the shape on the front, the answer on the back. */
    face: (q) => `<span class="fr-face">${q.task === 'shade' ? numHtml(q.fig.k, q.fig.n, mixedShown(q), 'frn-xl') : ''}${q.task !== 'shade' ? figSvg(q.fig, { on: shadedOf(q.fig, q.mix, seedA(q)) }) : ''}${q.task === 'same' ? figSvg(q.fig2, { on: shadedOf(q.fig2, q.mix, seedB(q)) }) : ''}</span>`,
    back: (q) => `<p class="fc-text fc-t1">${esc(correctText(q))}</p>${q.task === 'shade' ? `<span class="fr-face">${figSvg(q.fig2, { on: firstN(toShade(q)), wholes: canvasW(q) })}</span>` : ''}`
  };
}

/* ---------- εισαγωγή από κείμενο / import from text ----------
   @ κύκλος 3/8                        γράφουν το κλάσμα (με «επιλογές»: διαλέγουν από 4, με «ακριβώς»: όχι ισοδύναμα)
   @ λωρίδα 2/3 = ?/6                  γράφουν τον αριθμητή, με παρονομαστή 6
   @ χρωμάτισε 3/4 σε κύκλο 8          χρωματίζουν τα 3/4 σε κύκλο με 8 κομμάτια
   @ χρωμάτισε σαν λωρίδα 1/2 σε λωρίδα 6   το κλάσμα φαίνεται ως σχήμα
   @ ίδιο λωρίδα 2/3 και λωρίδα 4/6   Ναι ή Όχι (με «αριθμούς»: τα κλάσματα κάτω από τα σχήματα)
   @ πίτσα 7/4                         κλάσμα μεγαλύτερο από 1: δύο πίτσες
   @ πίτσα 7/4 μεικτός                 γράφουν μεικτό αριθμό (1 3/4)· με «κλάσμα ή μεικτός» δέχεται και τα δύο
   @ χρωμάτισε 1 3/4 σε πίτσα          ο μεικτός φαίνεται ως μεικτός· γραμμένος έτσι στο write, ζητά μεικτό
   «σκόρπια»: τα χρωματισμένα κομμάτια σκόρπια. «2x4»: ορθογώνιο 2 σειρές επί 4. Και στα αγγλικά. */
const WORDS = (s) => new Set(s.split(/\s+/).filter(Boolean).map(norm));
const SHAPE_WORDS = {
  circle: WORDS('κύκλος κύκλο κύκλου κύκλους κύκλοι πίτσα πίτσας πίτσες πίτα πίτας πίτες τούρτα τούρτας τούρτες circle circles pizza pizzas pie pies'),
  bar: WORDS('λωρίδα λωρίδας λωρίδες ταινία ταινίας ταινίες bar bars strip strips tape'),
  rect: WORDS('ορθογώνιο ορθογωνίου ορθογώνια σοκολάτα σοκολάτας σοκολάτες πλέγμα τετράγωνο τετράγωνα rectangle rectangles rect grid chocolate square'),
  set: WORDS('μπαλάκια μπαλάκι μπάλες μπάλα μπαλών κουκκίδες κουκίδες βόλοι βόλους σύνολο set balls ball dots counters beads marbles')
};
const KW = {
  shade: WORDS('χρωμάτισε χρωματίστε χρωμάτισμα βάψε βάψτε shade colour color paint'),
  same: WORDS('ίδιο ίδια ίσα ίσο ισοδύναμα ισοδύναμο same equal equivalent'),
  like: WORDS('σαν όπως like as'),
  pick: WORDS('επιλογές επιλογή διάλεξε choices choice options pick choose'),
  mix: WORDS('σκόρπια σκόρπιο σκόρπιοι ανακατεμένα μπερδεμένα scattered jumbled'),
  mixedNum: WORDS('μεικτός μεικτό μεικτού μεικτοί μεικτούς μεικτή μεικτά μικτός μικτό μικτού μικτοί μικτούς μικτά mixed'),
  fracWord: WORDS('κλάσμα κλάσματα fraction fractions'),
  exact: WORDS('ακριβώς ακριβές exact exactly'),
  nums: WORDS('αριθμούς αριθμοί αριθμό κλάσματα numbers labels fractions'),
  sep: WORDS('σε στο στη στην στον στα στις στους in into on'),
  and: WORDS('και and & vs')
};
const shapeWord = (t) => FR_SHAPES.find((s) => SHAPE_WORDS[s].has(t)) || null;
const FRAC_T = /^(\d{1,3})\/(\d{1,3})$/;
function spec(toks) {
  const o = { shape: null, k: null, n: null, rows: null, count: null, mixed: false, bad: false };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    let m;
    const sh = shapeWord(t);
    if (sh) { if (!o.shape) o.shape = sh; continue; }
    if ((m = FRAC_T.exec(t))) { if (o.n === null) { o.k = Number(m[1]); o.n = Number(m[2]); } continue; }
    if ((m = /^(\d{1,2})x(\d{1,2})$/.exec(t))) { o.rows = Number(m[1]); o.count = Number(m[1]) * Number(m[2]); if (!o.shape) o.shape = 'rect'; continue; }
    if (!(m = /^(\d{1,3})$/.exec(t))) continue;
    const f = FRAC_T.exec(toks[i + 1] || '');
    if (f && o.n === null) {
      // μεικτός αριθμός: «1 3/4» = 7/4 / a mixed number: "1 3/4" = 7/4
      const b = Number(f[2]);
      if (Number(f[1]) >= b) o.bad = true;
      o.k = Number(m[1]) * b + Number(f[1]); o.n = b; o.mixed = true;
      i++;
    } else if (o.count === null) o.count = Number(m[1]);
  }
  return o;
}
const BAD_MIXED = () => __('στον μεικτό αριθμό το κλάσμα πρέπει να είναι μικρότερο από 1, π.χ. 1 3/4');
/* Μια γραμμή «@ …» → τα πεδία της ερώτησης ({ data }) ή { error }. / One "@ …" line → the question fields or { error }. */
export function parseFracLine(src) {
  let s = norm(String(src || '').replace(/^\s*@\s*/, ''));
  s = s.replace(/(\d)\s*[x×χ*]\s*(\d)/g, '$1x$2').replace(/\s*\/\s*/g, '/').replace(/\s*=\s*/g, ' = ').replace(/,/g, ' , ')
    .replace(/[;:·!«»"“”()]/g, ' ').replace(/\.(?=\s|$)/g, ' ');
  const toks = s.split(' ').filter(Boolean);
  const has = (set) => toks.some((t) => set.has(t));
  const opt = { mix: has(KW.mix), exact: has(KW.exact), pick: has(KW.pick), nums: has(KW.nums), mixed: has(KW.mixedNum), frac: has(KW.fracWord) };
  const base = { show: 'num', form: 'frac', eq: true, den: 0, pick: false, mix: opt.mix, nums: false };
  const rowsOk = (o) => !o.rows || o.count === o.n;
  if (has(KW.shade)) {
    const rest = toks.slice(toks.findIndex((t) => KW.shade.has(t)) + 1);
    const cut = rest.findIndex((t) => KW.sep.has(t));
    const left = cut >= 0 ? rest.slice(0, cut) : rest;
    const L = spec(left);
    const Rt = spec(cut >= 0 ? rest.slice(cut + 1) : []);
    if (L.n === null) return { error: __('γράψε ποιο κλάσμα θα χρωματίσουν, π.χ. @ χρωμάτισε 3/4 σε κύκλο') };
    if (L.bad) return { error: BAD_MIXED() };
    const pic = left.some((t) => KW.like.has(t));
    // χωρίς σχήμα για το κλάσμα, παίρνει το σχήμα που χρωματίζουν / with no shape for the fraction, it takes the shaded one's
    const fig = { shape: L.shape || Rt.shape || 'circle', n: L.n, k: L.k };
    if (L.rows && rowsOk({ rows: L.rows, count: L.count, n: L.n })) fig.rows = L.rows;
    const fig2 = { shape: Rt.shape || L.shape || 'circle', n: Rt.count !== null ? Rt.count : L.n, k: 0 };
    if (Rt.rows) fig2.rows = Rt.rows;
    return { data: Object.assign(base, { task: 'shade', fig, fig2, show: pic ? 'pic' : 'num', form: opt.mixed || L.mixed ? 'mixed' : 'frac' }) };
  }
  if (has(KW.same)) {
    const rest = toks.filter((t) => !KW.same.has(t));
    const cut = rest.findIndex((t) => KW.and.has(t) || t === ',');
    const L = spec(cut >= 0 ? rest.slice(0, cut) : []);
    const Rt = spec(cut >= 0 ? rest.slice(cut + 1) : []);
    if (cut < 0 || L.n === null || Rt.n === null) return { error: __('γράψε δύο σχήματα με «και» ανάμεσα, π.χ. @ ίδιο λωρίδα 1/2 και λωρίδα 2/4') };
    if (L.bad || Rt.bad) return { error: BAD_MIXED() };
    const fig = { shape: L.shape || 'circle', n: L.n, k: L.k };
    const fig2 = { shape: Rt.shape || fig.shape, n: Rt.n, k: Rt.k };
    if (L.rows && rowsOk(L)) fig.rows = L.rows;
    if (Rt.rows && rowsOk(Rt)) fig2.rows = Rt.rows;
    return { data: Object.assign(base, { task: 'same', fig, fig2, nums: opt.nums || opt.mixed, form: opt.mixed || L.mixed || Rt.mixed ? 'mixed' : 'frac' }) };
  }
  const at = toks.indexOf('=');
  const L = spec(at >= 0 ? toks.slice(0, at) : toks);
  if (L.n === null) return { error: __('γράψε το κλάσμα του σχήματος, π.χ. @ κύκλος 3/8') };
  if (L.bad) return { error: BAD_MIXED() };
  if (!rowsOk(L)) return { error: __('το {0} κάνει {1} κομμάτια, όχι {2}', `${L.rows}x${L.count / L.rows}`, L.count, L.n) };
  let den = 0;
  if (at >= 0) {
    const m = /^[?_□….]*\/(\d{1,3})$/.exec(toks.slice(at + 1).join(''));
    if (!m) return { error: __('μετά το = γράψε τον παρονομαστή, π.χ. = ?/6') };
    den = Number(m[1]);
  }
  const fig = { shape: L.shape || 'circle', n: L.n, k: L.k };
  if (L.rows) fig.rows = L.rows;
  // «μεικτός» → μεικτός αριθμός· «κλάσμα ή μεικτός» → ό,τι θέλουν· αλλιώς όπως το έγραψε ο εκπαιδευτικός
  // "mixed" → a mixed number; "fraction or mixed" → either; otherwise as the teacher wrote it
  const form = opt.mixed ? (opt.frac ? 'any' : 'mixed') : opt.frac ? 'frac' : L.mixed ? 'mixed' : 'frac';
  return { data: Object.assign(base, { task: 'write', fig, fig2: { shape: fig.shape, n: fig.n, k: 0 }, form, eq: !opt.exact, den, pick: opt.pick }) };
}
