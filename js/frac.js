/* Κλάσματα με σχήματα.
   Τα σχήματα (κύκλος, λωρίδα, ορθογώνιο, μπαλάκια) τα ζωγραφίζει η ίδια η σελίδα σε SVG, οπότε δεν χρειάζονται εικόνες.
   Τρία είδη άσκησης (q.task):
   - write: βλέπουν το σχήμα και γράφουν το κλάσμα (ή το διαλέγουν από τέσσερα, q.pick). Με q.den δίνεται ο παρονομαστής.
   - shade: βλέπουν ένα κλάσμα, ως αριθμό ή ως σχήμα (q.show), και χρωματίζουν κομμάτια ενός σχήματος.
            Αν το σχήμα έχει άλλα κομμάτια από τον παρονομαστή, βρίσκουν ισοδύναμο κλάσμα (2/3 = 4/6).
   - same:  βλέπουν δύο σχήματα και απαντούν αν δείχνουν το ίδιο μέρος (ισοδύναμα κλάσματα).
   q.fig  = { shape, n, k, on?, rows? }: το σχήμα της ερώτησης· στο shade το κλάσμα-στόχος k/n.
   q.fig2 = { shape, n, k }: στο shade το σχήμα που χρωματίζουν, στο same το δεύτερο σχήμα.
   Οι απαντήσεις: write → "3/8", shade → οι αριθμοί των κομματιών που χρωμάτισαν, same → true/false.

   Fractions with shapes, drawn as SVG by the page itself (no pictures needed). Tasks: write (read the shape and write
   or pick the fraction), shade (colour parts to show a fraction; a different number of parts makes an equivalent
   fraction), same (do two shapes show the same part?). Answers: "3/8", the indices of the shaded parts, or true/false. */
import { esc, norm, shuffle, plural } from './ui.js';
import { __ } from './i18n.js';

export const FR_SHAPES = ['circle', 'bar', 'rect', 'set'];
export const FR_TASKS = ['write', 'shade', 'same'];
const MAXN = 24;   // κομμάτια ενός σχήματος / parts of one shape
const MAXD = 99;   // μεγαλύτερος παρονομαστής που γράφεται / largest denominator that can be typed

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

/* Ποια κομμάτια είναι χρωματισμένα: όσα πάτησε ο εκπαιδευτικός, αλλιώς τα πρώτα k (ή σκόρπια, πάντα με την ίδια σειρά).
   Which parts are shaded: the ones the teacher tapped, otherwise the first k (or scattered, always in the same way). */
export function shadedOf(fig, mix, seed) {
  const n = Math.max(1, fig.n);
  const k = Math.max(0, Math.min(fig.k, n));
  const on = Array.isArray(fig.on) ? Array.from(new Set(fig.on.filter((i) => Number.isInteger(i) && i >= 0 && i < n))) : null;
  if (on && on.length === k) return new Set(on);
  const idx = Array.from({ length: n }, (_, i) => i);
  return new Set((mix ? mixed(idx, seed) : idx).slice(0, k));
}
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
function geom(fig) {
  const n = Math.max(1, Math.min(MAXN, int(fig.n, 1)));
  if (fig.shape === 'bar') {
    const w = BAR_W / n;
    return { vb: `-3 -3 ${BAR_W + 6} ${BAR_H + 6}`, parts: Array.from({ length: n }, (_, i) => boxD(i * w, 0, w, BAR_H)), edge: boxD(0, 0, BAR_W, BAR_H), c: n, r: 1 };
  }
  if (fig.shape === 'rect') {
    const { r, c } = rectGrid(n, fig.rows);
    const w = RECT_W / c, h = RECT_H / r;
    return { vb: `-3 -3 ${RECT_W + 6} ${RECT_H + 6}`, parts: Array.from({ length: n }, (_, i) => boxD((i % c) * w, Math.floor(i / c) * h, w, h)), edge: boxD(0, 0, RECT_W, RECT_H), c, r };
  }
  if (fig.shape === 'set') {
    const { r, c } = setGrid(n);
    const last = n - (r - 1) * c; // η τελευταία σειρά στο κέντρο / the last row is centred
    return {
      vb: `0 0 ${c * BALL} ${r * BALL}`, edge: '', c, r,
      parts: Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / c);
        const dx = row === r - 1 ? (c - last) * BALL / 2 : 0;
        return dotD(dx + (i % c) * BALL + BALL / 2, row * BALL + BALL / 2, 14);
      })
    };
  }
  const P = (a) => `${f2(R * Math.cos(a))} ${f2(R * Math.sin(a))}`;
  const parts = n === 1 ? [dotD(0, 0, R)] : Array.from({ length: n }, (_, i) => {
    const a0 = -Math.PI / 2 + i * 2 * Math.PI / n;
    return `M0 0L${P(a0)}A${R} ${R} 0 0 1 ${P(a0 + 2 * Math.PI / n)}Z`;
  });
  return { vb: '-51 -51 102 102', parts, edge: dotD(0, 0, R), c: 1, r: 1 };
}

function figLabel(fig, k) {
  const n = fig.n;
  if (fig.shape === 'set') return __('{0} μπαλάκια, χρωματισμένα τα {1}', n, k);
  if (fig.shape === 'bar') return __('Λωρίδα σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
  if (fig.shape === 'rect') return __('Ορθογώνιο σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
  return __('Κύκλος σε {0} ίσα κομμάτια, χρωματισμένα τα {1}', n, k);
}

/* Ένα σχήμα σε SVG. o.on: τα χρωματισμένα κομμάτια· o.live: τα πατά το παιδί· o.pick: τα πατά ο εκπαιδευτικός.
   One shape as SVG. o.on: the shaded parts; o.live: the child taps them; o.pick: the teacher taps them. */
export function figSvg(fig, o = {}) {
  const g = geom(fig);
  const on = o.on || new Set();
  const n = g.parts.length;
  const live = !!o.live;
  const parts = g.parts.map((d, i) => `<path class="fr-p${on.has(i) ? ' is-on' : ''}" data-p="${i}" d="${d}"${live
    ? ` tabindex="${i ? -1 : 0}" role="checkbox" aria-checked="${on.has(i)}" aria-label="${esc(__('Κομμάτι {0} από {1}', i + 1, n))}"` : ''}/>`).join('');
  const label = live ? __('Χρωμάτισε κομμάτια: το σχήμα έχει {0} κομμάτια', n) : figLabel(fig, on.size);
  return `<svg class="fr-svg fr-${esc(fig.shape)}${live ? ' is-live' : ''}${o.pick ? ' is-pick' : ''}" viewBox="${g.vb}" style="--fc:${g.c};--fr:${g.r}" ${live ? 'role="group"' : 'role="img"'} aria-label="${esc(label)}" focusable="false">${parts}${g.edge ? `<path class="fr-edge" d="${g.edge}"/>` : ''}${live ? '<path class="fr-focus" d=""/>' : ''}</svg>`;
}
/* Κλάσμα με αριθμητή πάνω και παρονομαστή κάτω. / A fraction with the numerator above the denominator. */
export const fracHtml = (a, b, cls = '') => `<span class="frn${cls ? ' ' + cls : ''}"><span class="frn-a" aria-hidden="true">${esc(a)}</span><span class="frn-b" aria-hidden="true">${esc(b)}</span><span class="sr">${esc(fr(a, b))}</span></span>`;
const figBlock = (fig, svg, key, caption) => `<figure class="fr-fig fr-fig-${esc(fig.shape)}"${key ? ` data-fig="${key}"` : ''}>${svg}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
/* Δύο λωρίδες τη μία κάτω από την άλλη: το ίδιο μήκος δείχνει αμέσως αν είναι το ίδιο μέρος.
   Two bars one under the other: the same length shows at once whether they are the same part. */
const twoCls = (q) => (q.fig.shape === 'bar' && q.fig2.shape === 'bar' ? 'fr-figs-col' : 'fr-figs-row');

/* Τι βλέπουν τα παιδιά. mode: 'play' (χρωματίζουν), 'edit' (ο εκπαιδευτικός πατά κομμάτια), 'static'.
   What the children see. mode: 'play' (they shade), 'edit' (the teacher taps parts), 'static'. */
function shownHtml(q, mode) {
  const A = q.fig, B = q.fig2;
  const pick = mode === 'edit';
  const onA = shadedOf(A, q.mix, seedA(q));
  if (q.task === 'shade') {
    const canvas = `<div class="fr-canvas fr-canvas-${esc(B.shape)}" data-canvas>${figSvg(B, { live: mode === 'play' })}</div>`;
    if (q.show === 'pic') return `<div class="fr-figs ${twoCls(q)}">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '')}${canvas}</div>`;
    return `<div class="fr-figs fr-figs-row"><div class="fr-target">${fracHtml(A.k, A.n, 'frn-xl')}</div>${canvas}</div>`;
  }
  if (q.task === 'same') {
    const onB = shadedOf(B, q.mix, seedB(q));
    return `<div class="fr-figs ${twoCls(q)}">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '', q.nums ? fracHtml(A.k, A.n) : '')}${figBlock(B, figSvg(B, { on: onB, pick }), pick ? 'fig2' : '', q.nums ? fracHtml(B.k, B.n) : '')}</div>`;
  }
  return `<div class="fr-figs">${figBlock(A, figSvg(A, { on: onA, pick }), pick ? 'fig' : '')}</div>`;
}

/* ---------- βαθμολόγηση / grading ---------- */
export function parseFrac(s) {
  const m = /^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*$/.exec(String(s === undefined || s === null ? '' : s));
  return m ? { a: Number(m[1]), b: Number(m[2]) } : null;
}
const toShade = (q) => q.fig.k * q.fig2.n / q.fig.n;               // κομμάτια που πρέπει να χρωματιστούν / parts to shade
const isSame = (q) => q.fig.k * q.fig2.n === q.fig2.k * q.fig.n;
const rightFrac = (q) => (q.den ? { a: q.fig.k * q.den / q.fig.n, b: q.den } : { a: q.fig.k, b: q.fig.n });
const shadeCount = (q, a) => (Array.isArray(a) ? new Set(a.filter((i) => Number.isInteger(i) && i >= 0 && i < q.fig2.n)).size : -1);
function check(q, a) {
  if (q.task === 'shade') { const c = shadeCount(q, a); return c >= 0 && c * q.fig.n === q.fig.k * q.fig2.n ? 1 : 0; }
  if (q.task === 'same') return a === isSame(q) ? 1 : 0;
  const p = parseFrac(a);
  if (!p || !p.b) return 0;
  const { n, k } = q.fig;
  if (q.den) return p.b === q.den && p.a * n === k * q.den ? 1 : 0;
  if (q.eq === false) return p.a === k && p.b === n ? 1 : 0;
  return p.a * n === k * p.b ? 1 : 0;
}
const partsText = (q, c, m) => (q.fig2.shape === 'set' ? __('{0} από τα {1} μπαλάκια', c, m) : __('{0} από τα {1} κομμάτια', c, m));
function correctText(q) {
  if (q.task === 'shade') {
    const x = toShade(q), m = q.fig2.n, { k, n } = q.fig;
    const t = partsText(q, x, m);
    return m === n ? t : `${t} (${fr(k, n)} = ${fr(x, m)})`;
  }
  if (q.task === 'same') {
    const a = fr(q.fig.k, q.fig.n), b = fr(q.fig2.k, q.fig2.n);
    return isSame(q) ? __('Ναι: {0} = {1}', a, b) : __('Όχι: {0} ≠ {1}', a, b);
  }
  const r = rightFrac(q);
  return fr(r.a, r.b);
}

/* Τέσσερις επιλογές: η σωστή και συνηθισμένα λάθη (όχι ισοδύναμα με τη σωστή).
   Four choices: the right one and common mistakes (never equivalent to the right one). */
export function choicesOf(q) {
  const { n, k } = q.fig;
  const r = rightFrac(q);
  const out = [fr(r.a, r.b)];
  const add = (a, b) => {
    // όχι παρονομαστής 1 (το 5/1 δεν μοιάζει με κλάσμα) και όχι ισοδύναμα με το σωστό
    // no denominator 1 (5/1 does not look like a fraction) and nothing equivalent to the right one
    if (!(a >= 1 && b >= 2 && a <= MAXD && b <= MAXD) || a * r.b === r.a * b) return;
    const s = fr(a, b);
    if (!out.includes(s)) out.push(s);
  };
  if (q.den) {
    const d = q.den;
    [[k, d], [d - r.a, d], [r.a + 1, d], [r.a - 1, d], [r.a + 2, d], [r.a - 2, d]].forEach(([a, b]) => add(a, b));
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
    if (c < 0) return '';
    if (m !== n && c === k) return q.show === 'pic' ? __('χρωματίστηκαν όσα κομμάτια έχει χρωματισμένα το πρώτο σχήμα, όχι το ίδιο μέρος του') : __('χρωματίστηκαν όσα κομμάτια λέει ο αριθμητής, ενώ το σχήμα έχει {0} κομμάτια', m);
    if (c === m - x && x !== m - x) return __('χρωματίστηκαν τα κομμάτια που έπρεπε να μείνουν άσπρα');
    return '';
  }
  if (q.task !== 'write') return '';
  const p = parseFrac(v);
  if (!p) return '';
  const { n, k } = q.fig;
  if (q.den) return p.a === k && p.b === q.den ? __('έμεινε ο αριθμητής του σχήματος και άλλαξε μόνο ο παρονομαστής') : '';
  if (p.a === k && p.b === n - k) return __('στον παρονομαστή μπήκαν μόνο τα άσπρα κομμάτια, όχι όλα');
  if (p.a === n - k && p.b === n) return __('μετρήθηκαν τα άσπρα κομμάτια αντί για τα χρωματισμένα');
  if (p.a === n && p.b === k) return __('το κλάσμα γράφτηκε ανάποδα');
  if (p.b && p.a * n === k * p.b) return __('γράφτηκε ισοδύναμο κλάσμα, ενώ ζητήθηκε ακριβώς αυτό του σχήματος');
  return '';
}

/* ---------- κείμενα ερώτησης / question texts ---------- */
const TXT = {
  write: () => __('Τι μέρος του σχήματος είναι χρωματισμένο; Γράψε το κλάσμα.'),
  pick: () => __('Ποιο κλάσμα δείχνει το χρωματισμένο μέρος του σχήματος;'),
  den: () => __('Τι μέρος του σχήματος είναι χρωματισμένο; Συμπλήρωσε τον αριθμητή.'),
  shade: () => __('Χρωμάτισε όσο δείχνει το κλάσμα.'),
  shadePic: () => __('Χρωμάτισε στο δεύτερο σχήμα όσο είναι χρωματισμένο στο πρώτο.'),
  same: () => __('Δείχνουν τα δύο σχήματα το ίδιο μέρος;')
};
export function fracText(q) {
  if (q.task === 'shade') return q.show === 'pic' ? TXT.shadePic() : TXT.shade();
  if (q.task === 'same') return TXT.same();
  return q.pick ? TXT.pick() : q.den ? TXT.den() : TXT.write();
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
  if (q.task === 'write') {
    if (!nOk(A)) e.push(__('τα κομμάτια πρέπει να είναι από 1 έως {0}', MAXN));
    else if (!(A.k >= 1)) e.push(__('χρωμάτισε τουλάχιστον ένα κομμάτι'));
    else if (A.k > A.n) e.push(__('τα χρωματισμένα κομμάτια είναι περισσότερα από όλα τα κομμάτια'));
    else if (q.den && (A.k * q.den) % A.n) e.push(__('με παρονομαστή {0} δεν γράφεται ακριβώς το {1}· δοκίμασε {2}', q.den, fr(A.k, A.n), validParts(A.k, A.n, MAXD).join(', ')));
    else if (q.pick && choicesOf(q).length < 3) e.push(__('δεν βγαίνουν αρκετές λάθος επιλογές· άλλαξε τα κομμάτια'));
  } else if (q.task === 'shade') {
    if (!nOk(A)) e.push(__('ο παρονομαστής πρέπει να είναι από 1 έως {0}', MAXN));
    else if (!(A.k >= 1)) e.push(__('ο αριθμητής πρέπει να είναι τουλάχιστον 1'));
    else if (A.k > A.n) e.push(__('ο αριθμητής είναι μεγαλύτερος από τον παρονομαστή'));
    else if (!nOk(B)) e.push(__('το σχήμα που χρωματίζουν πρέπει να έχει από 1 έως {0} κομμάτια', MAXN));
    else if ((A.k * B.n) % A.n) e.push(__('με {0} κομμάτια δεν χρωματίζεται ακριβώς το {1}· βάλε {2} κομμάτια', B.n, fr(A.k, A.n), validParts(A.k, A.n, MAXN).join(', ')));
  } else {
    [A, B].forEach((f, j) => {
      const which = j ? __('στο δεύτερο σχήμα') : __('στο πρώτο σχήμα');
      if (!nOk(f)) e.push(__('{0}: τα κομμάτια πρέπει να είναι από 1 έως {1}', which, MAXN));
      else if (!(f.k >= 1)) e.push(__('{0}: χρωμάτισε τουλάχιστον ένα κομμάτι', which));
      else if (f.k > f.n) e.push(__('{0}: τα χρωματισμένα κομμάτια είναι περισσότερα από όλα', which));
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
  if (p === 'k') return { min: 0, max: Math.max(1, Math.min(MAXN, (q[f] || {}).n || MAXN)) };
  return { min: 1, max: MAXN };
};

function controls(q, id) {
  const A = q.fig, B = q.fig2;
  const L = (p) => limits(q, p);
  if (q.task === 'shade') {
    return `<div class="fr-row">${stepper(id, 'fig.k', A.k, __('Αριθμητής'), 1, L('fig.k').max)}${stepper(id, 'fig.n', A.n, __('Παρονομαστής'), 1, MAXN)}</div>
      ${segment(id, 'show', q.show === 'pic' ? 'pic' : 'num', __('Το κλάσμα φαίνεται'), [['num', __('Με αριθμούς')], ['pic', __('Με σχήμα')]])}
      ${q.show === 'pic' ? shapePicker(id, 'fig.shape', A.shape, __('Το σχήμα του κλάσματος')) : ''}
      <div class="fr-group"><p class="fr-sub">${__('Το σχήμα που χρωματίζουν')}</p>${shapePicker(id, 'fig2.shape', B.shape, __('Σχήμα'))}
        <div class="fr-row">${stepper(id, 'fig2.n', B.n, __('Κομμάτια'), 1, MAXN)}</div>
        <p class="hint">${__('Με άλλα κομμάτια από τον παρονομαστή, π.χ. 2/3 σε 6 κομμάτια, τα παιδιά βρίσκουν ισοδύναμο κλάσμα.')}</p></div>`;
  }
  if (q.task === 'same') {
    const one = (key, f, title) => `<div class="fr-group"><p class="fr-sub">${title}</p>${shapePicker(id, key + '.shape', f.shape, __('Σχήμα'))}
      <div class="fr-row">${stepper(id, key + '.n', f.n, __('Κομμάτια'), 1, MAXN)}${stepper(id, key + '.k', f.k, __('Χρωματισμένα'), 0, L(key + '.k').max)}</div></div>`;
    return `${one('fig', A, __('Πρώτο σχήμα'))}${one('fig2', B, __('Δεύτερο σχήμα'))}
      <p class="hint">${__('Πάτα τα κομμάτια στα σχήματα πάνω για να διαλέξεις ποια θα είναι χρωματισμένα.')}</p>
      ${toggle('nums', q.nums, __('Γράψε τα κλάσματα κάτω από τα σχήματα'))}${toggle('mix', q.mix, __('Σκόρπια χρωματισμένα κομμάτια'))}`;
  }
  return `${shapePicker(id, 'fig.shape', A.shape, __('Σχήμα'))}
    <div class="fr-row">${stepper(id, 'fig.n', A.n, __('Κομμάτια'), 1, MAXN)}${stepper(id, 'fig.k', A.k, __('Χρωματισμένα'), 0, L('fig.k').max)}</div>
    <p class="hint">${__('Πάτα τα κομμάτια στο σχήμα πάνω για να διαλέξεις ποια θα είναι χρωματισμένα.')}</p>
    ${toggle('mix', q.mix, __('Σκόρπια χρωματισμένα κομμάτια'))}
    ${segment(id, 'pick', q.pick ? 'choose' : 'type', __('Πώς απαντούν'), [['type', __('Γράφουν το κλάσμα')], ['choose', __('Διαλέγουν από 4')]])}
    ${q.pick || q.den ? '' : toggle('eq', q.eq !== false, __('Δέχομαι και ισοδύναμα, π.χ. 1/2 για τα 4/8'))}
    ${toggle('denOn', !!q.den, __('Δίνω εγώ τον παρονομαστή'))}
    ${q.den ? `<div class="fr-row">${stepper(id, 'den', q.den, __('Παρονομαστής'), 1, MAXD)}</div>` : ''}`;
}
function previewHtml(q) {
  const errs = problems(q);
  const opts = q.task === 'write' && q.pick && !errs.length
    ? `<p class="fr-prev-opts"><span>${__('Επιλογές:')}</span>${choicesOf(q).map((s) => { const p = parseFrac(s); return `<span class="fr-chip${check(q, s) === 1 ? ' is-right' : ''}">${fracHtml(p.a, p.b)}</span>`; }).join('')}</p>` : '';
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
      if (p === 'k' || (o.on || []).some((i) => i >= o.n)) delete o.on;
      if (p === 'n') { if (o.rows && o.n % o.rows) delete o.rows; if (o.k > o.n) o.k = o.n; }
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
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<form class="fr-ans" novalidate>
      <div class="fr-in" role="group" aria-label="${esc(__('Το κλάσμα σου'))}">
        <input class="fr-box" data-a type="text" inputmode="numeric" autocomplete="off" maxlength="7" aria-label="${esc(__('Αριθμητής'))}">
        <span class="fr-line" aria-hidden="true"></span>
        ${den ? `<span class="fr-box is-fixed"><span class="sr">${esc(__('Παρονομαστής'))} </span>${den}</span>` : `<input class="fr-box" data-b type="text" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="${esc(__('Παρονομαστής'))}">`}
      </div>
      <button class="btn btn-sun btn-lg" type="submit" data-submit disabled>${__('Υποβολή')}</button></form>`;
    const A = root.querySelector('[data-a]');
    const B = root.querySelector('[data-b]');
    const sub = root.querySelector('[data-submit]');
    const val = () => [A.value, B ? B.value : String(den)];
    const sync = () => { const [a, b] = val(); sub.disabled = !a || !b; };
    // Αν γράψουν «3/8» στο πάνω κουτί, το 8 πάει κάτω. / Typing "3/8" in the top box moves the 8 down.
    A.addEventListener('input', () => {
      const m = /^\D*(\d{0,3})\D*\/\D*(\d{0,3})/.exec(A.value);
      if (m && B) { A.value = m[1]; if (m[2]) B.value = m[2]; B.focus(); } else A.value = A.value.replace(/\D+/g, '').slice(0, 3);
      sync();
    });
    if (B) {
      B.addEventListener('input', () => { B.value = B.value.replace(/\D+/g, '').slice(0, 3); sync(); });
      B.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !B.value) { e.preventDefault(); A.focus(); } });
    }
    A.addEventListener('keydown', (e) => { if (e.key === 'Enter' && B && !B.value) { e.preventDefault(); if (A.value) B.focus(); } });
    root.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const [a, b] = val();
      if (a && b) ctx.submit(fr(Number(a), Number(b)));
    });
    if (finePointer()) setTimeout(() => { try { A.focus({ preventScroll: true }); } catch (er) { /* ignore */ } }, 60);
    const box = root.querySelector('.fr-in');
    return {
      reveal(a, f) { A.disabled = true; if (B) B.disabled = true; sub.hidden = true; box.classList.add(f === 1 ? 'is-right' : 'is-wrong'); },
      disable() { A.disabled = true; if (B) B.disabled = true; sub.disabled = true; }
    };
  }

  function playChoose(root, q, ctx) {
    const list = choicesOf(q);
    const order = ctx.shuffle ? shuffle(list) : list;
    root.innerHTML = card(q, shownHtml(q, 'play')) + `<div class="q-opts fr-opts" role="group" aria-label="${esc(__('Απαντήσεις'))}">${order.map((v, pos) => {
      const p = parseFrac(v);
      return optBtn(pos, `data-v="${esc(v)}"`, h.LETTERS[pos], fracHtml(p.a, p.b));
    }).join('')}</div>`;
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
          root.querySelector('.fr-card').insertAdjacentHTML('beforeend', `<div class="fr-sol"><p class="fr-sol-h">${__('Σωστό:')} ${fracHtml(x, q.fig2.n)}</p>${figSvg(q.fig2, { on: firstN(x) })}</div>`);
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
        root.querySelector('.fr-card').insertAdjacentHTML('beforeend', `<p class="fr-eqline">${fracHtml(q.fig.k, q.fig.n)}<span aria-hidden="true">${yes ? '=' : '≠'}</span><span class="sr">${yes ? __('είναι ίσο με') : __('δεν είναι ίσο με')}</span>${fracHtml(q.fig2.k, q.fig2.n)}</p>`);
      },
      disable() { btns.forEach((b) => { b.disabled = true; }); }
    };
  }

  return {
    label: __('Κλάσματα με σχήματα'), desc: __('Τα παιδιά γράφουν το κλάσμα ενός σχήματος, χρωματίζουν κομμάτια ή βρίσκουν ισοδύναμα.'), scored: true, noImage: true, longer: true,
    blank: () => {
      const q = { task: 'write', fig: { shape: 'circle', n: 8, k: 3 }, fig2: { shape: 'bar', n: 6, k: 4 }, show: 'num', eq: true, den: 0, pick: false, mix: false, nums: false, time: 45 };
      q.text = fracText(q);
      return q;
    },
    edit: editHtml,
    bind: bindEditor,
    validate: problems,
    tidy(q) {
      const f = (x, k0) => {
        const o = { shape: FR_SHAPES.includes(x && x.shape) ? x.shape : 'circle', n: clampI(x && x.n, 1, MAXN, 4), k: clampI(x && x.k, 0, MAXN, k0) };
        if (x && Array.isArray(x.on)) {
          const on = Array.from(new Set(x.on.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < o.n))).sort((a, b) => a - b);
          if (on.length === o.k) o.on = on;
        }
        if (x && x.rows && o.shape === 'rect' && o.n % x.rows === 0) o.rows = clampI(x.rows, 1, MAXN, 1);
        return o;
      };
      q.task = FR_TASKS.includes(q.task) ? q.task : 'write';
      q.fig = f(q.fig, 1);
      q.fig2 = f(q.fig2, 0);
      q.show = q.show === 'pic' ? 'pic' : 'num';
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
      if (q.task === 'shade') { const c = shadeCount(q, a); return c < 0 ? '—' : partsText(q, c, q.fig2.n); }
      if (q.task === 'same') return a === true ? __('Ναι') : a === false ? __('Όχι') : '—';
      const p = parseFrac(a);
      return p ? fr(p.a, p.b) : a ? String(a) : '—';
    },
    correct: correctText,
    sample(q, good) {
      if (q.task === 'shade') {
        const x = toShade(q), m = q.fig2.n;
        const c = good ? x : q.fig.k !== x ? q.fig.k : x < m ? x + 1 : x - 1;
        return Array.from({ length: Math.max(0, c) }, (_, i) => i);
      }
      if (q.task === 'same') return good ? isSame(q) : !isSame(q);
      if (good) { const r = rightFrac(q); return fr(r.a, r.b); }
      const { n, k } = q.fig;
      const pool = q.pick ? choicesOf(q) : q.den ? [fr(k, q.den), fr(rightFrac(q).a + 1, q.den)] : [fr(k, Math.max(1, n - k)), fr(n, k), fr(Math.max(1, n - k), n), fr(k + 1, n)];
      const wrong = pool.filter((s) => check(q, s) !== 1);
      return wrong.length ? wrong[Math.floor(Math.random() * wrong.length)] : fr(k + 1, n + 1);
    },
    summary(q, answers) {
      const total = answers.length;
      const groups = new Map();
      answers.forEach((x) => {
        const key = q.task === 'shade' ? String(shadeCount(q, x.v)) : q.task === 'same' ? String(x.v) : (parseFrac(x.v) ? fr(parseFrac(x.v).a, parseFrac(x.v).b) : '—');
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
          const label = q.task === 'shade' ? (Number(key) < 0 ? '—' : partsText(q, Number(key), q.fig2.n)) : key;
          return h.bar(label, g.n, total, check(q, g.v) === 1);
        }).join('');
      }
      const notes = [];
      groups.forEach((g, key) => {
        const why = mistakeOf(q, g.v);
        if (!why) return;
        const what = q.task === 'shade' ? partsText(q, Number(key), q.fig2.n) : key;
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
      return q.den ? __('«Νομίζω πως ο αριθμητής είναι {0}.»', sure ? r.a : r.a + 1) : __('«Μέτρησε όλα τα κομμάτια: ο παρονομαστής είναι {0}.»', r.b);
    },
    /* Στους παλιούς συνδέσμους «Κάρτες μελέτης»: μπροστά το σχήμα, πίσω η απάντηση.
       In old "Flashcards" links: the shape on the front, the answer on the back. */
    face: (q) => `<span class="fr-face">${q.task === 'shade' ? fracHtml(q.fig.k, q.fig.n, 'frn-xl') : ''}${q.task !== 'shade' ? figSvg(q.fig, { on: shadedOf(q.fig, q.mix, seedA(q)) }) : ''}${q.task === 'same' ? figSvg(q.fig2, { on: shadedOf(q.fig2, q.mix, seedB(q)) }) : ''}</span>`,
    back: (q) => `<p class="fc-text fc-t1">${esc(correctText(q))}</p>${q.task === 'shade' ? `<span class="fr-face">${figSvg(q.fig2, { on: firstN(toShade(q)) })}</span>` : ''}`
  };
}

/* ---------- εισαγωγή από κείμενο / import from text ----------
   @ κύκλος 3/8                        γράφουν το κλάσμα (με «επιλογές»: διαλέγουν από 4, με «ακριβώς»: όχι ισοδύναμα)
   @ λωρίδα 2/3 = ?/6                  γράφουν τον αριθμητή, με παρονομαστή 6
   @ χρωμάτισε 3/4 σε κύκλο 8          χρωματίζουν τα 3/4 σε κύκλο με 8 κομμάτια
   @ χρωμάτισε σαν λωρίδα 1/2 σε λωρίδα 6   το κλάσμα φαίνεται ως σχήμα
   @ ίδιο λωρίδα 2/3 και λωρίδα 4/6   Ναι ή Όχι (με «αριθμούς»: τα κλάσματα κάτω από τα σχήματα)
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
  mix: WORDS('σκόρπια σκόρπιο σκόρπιοι ανακατεμένα μπερδεμένα mixed scattered mix'),
  exact: WORDS('ακριβώς ακριβές exact exactly'),
  nums: WORDS('αριθμούς αριθμοί αριθμό κλάσματα numbers labels fractions'),
  sep: WORDS('σε στο στη στην στον στα στις στους in into on'),
  and: WORDS('και and & vs')
};
const shapeWord = (t) => FR_SHAPES.find((s) => SHAPE_WORDS[s].has(t)) || null;
function spec(toks) {
  const o = { shape: null, k: null, n: null, rows: null, count: null };
  toks.forEach((t) => {
    let m;
    const sh = shapeWord(t);
    if (sh) { if (!o.shape) o.shape = sh; return; }
    if ((m = /^(\d{1,3})\/(\d{1,3})$/.exec(t))) { if (o.n === null) { o.k = Number(m[1]); o.n = Number(m[2]); } return; }
    if ((m = /^(\d{1,2})x(\d{1,2})$/.exec(t))) { o.rows = Number(m[1]); o.count = Number(m[1]) * Number(m[2]); if (!o.shape) o.shape = 'rect'; return; }
    if ((m = /^(\d{1,3})$/.exec(t)) && o.count === null) o.count = Number(m[1]);
  });
  return o;
}
/* Μια γραμμή «@ …» → τα πεδία της ερώτησης ({ data }) ή { error }. / One "@ …" line → the question fields or { error }. */
export function parseFracLine(src) {
  let s = norm(String(src || '').replace(/^\s*@\s*/, ''));
  s = s.replace(/(\d)\s*[x×χ*]\s*(\d)/g, '$1x$2').replace(/\s*\/\s*/g, '/').replace(/\s*=\s*/g, ' = ').replace(/,/g, ' , ')
    .replace(/[;:·!«»"“”()]/g, ' ').replace(/\.(?=\s|$)/g, ' ');
  const toks = s.split(' ').filter(Boolean);
  const has = (set) => toks.some((t) => set.has(t));
  const opt = { mix: has(KW.mix), exact: has(KW.exact), pick: has(KW.pick), nums: has(KW.nums) };
  const base = { show: 'num', eq: true, den: 0, pick: false, mix: opt.mix, nums: false };
  const rowsOk = (o) => !o.rows || o.count === o.n;
  if (has(KW.shade)) {
    const rest = toks.slice(toks.findIndex((t) => KW.shade.has(t)) + 1);
    const cut = rest.findIndex((t) => KW.sep.has(t));
    const left = cut >= 0 ? rest.slice(0, cut) : rest;
    const L = spec(left);
    const Rt = spec(cut >= 0 ? rest.slice(cut + 1) : []);
    if (L.n === null) return { error: __('γράψε ποιο κλάσμα θα χρωματίσουν, π.χ. @ χρωμάτισε 3/4 σε κύκλο') };
    const pic = left.some((t) => KW.like.has(t));
    const fig = { shape: L.shape || 'circle', n: L.n, k: L.k };
    if (L.rows && rowsOk({ rows: L.rows, count: L.count, n: L.n })) fig.rows = L.rows;
    const fig2 = { shape: Rt.shape || L.shape || 'circle', n: Rt.count !== null ? Rt.count : L.n, k: 0 };
    if (Rt.rows) fig2.rows = Rt.rows;
    return { data: Object.assign(base, { task: 'shade', fig, fig2, show: pic ? 'pic' : 'num' }) };
  }
  if (has(KW.same)) {
    const rest = toks.filter((t) => !KW.same.has(t));
    const cut = rest.findIndex((t) => KW.and.has(t) || t === ',');
    const L = spec(cut >= 0 ? rest.slice(0, cut) : []);
    const Rt = spec(cut >= 0 ? rest.slice(cut + 1) : []);
    if (cut < 0 || L.n === null || Rt.n === null) return { error: __('γράψε δύο σχήματα με «και» ανάμεσα, π.χ. @ ίδιο λωρίδα 1/2 και λωρίδα 2/4') };
    const fig = { shape: L.shape || 'circle', n: L.n, k: L.k };
    const fig2 = { shape: Rt.shape || fig.shape, n: Rt.n, k: Rt.k };
    if (L.rows && rowsOk(L)) fig.rows = L.rows;
    if (Rt.rows && rowsOk(Rt)) fig2.rows = Rt.rows;
    return { data: Object.assign(base, { task: 'same', fig, fig2, nums: opt.nums }) };
  }
  const at = toks.indexOf('=');
  const L = spec(at >= 0 ? toks.slice(0, at) : toks);
  if (L.n === null) return { error: __('γράψε το κλάσμα του σχήματος, π.χ. @ κύκλος 3/8') };
  if (!rowsOk(L)) return { error: __('το {0} κάνει {1} κομμάτια, όχι {2}', `${L.rows}x${L.count / L.rows}`, L.count, L.n) };
  let den = 0;
  if (at >= 0) {
    const m = /^[?_□….]*\/(\d{1,3})$/.exec(toks.slice(at + 1).join(''));
    if (!m) return { error: __('μετά το = γράψε τον παρονομαστή, π.χ. = ?/6') };
    den = Number(m[1]);
  }
  const fig = { shape: L.shape || 'circle', n: L.n, k: L.k };
  if (L.rows) fig.rows = L.rows;
  return { data: Object.assign(base, { task: 'write', fig, fig2: { shape: fig.shape, n: fig.n, k: 0 }, eq: !opt.exact, den, pick: opt.pick }) };
}
