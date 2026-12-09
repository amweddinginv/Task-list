// Workout level: a Black Ops-style level button in the Tasks header, fed by public.workout_sets.
// XP rules (also stored as the table comment):
//   set XP = weight_lb * implements * reps / 10, +100 per workout day, +50 per exercise record per day.
//   Weeks run Monday to Sunday, judged once Sunday is over, starting with the week of RULES_START.
//   4+ workout days: kill streak +1 and 250 XP * min(streak, 5). Fewer: if a pass is held, it is used
//   automatically and the week costs nothing (streak and multiplier kept, no streak bonus). Otherwise the
//   streak resets to 0 and two levels are lost per missed workout, never below level 1 of the current prestige.
//   Passes: one for every 4 weeks in a row of the kill streak, and one for each prestige reached. Hold at most 2.
//   Levels 1-55 per prestige (level n to n+1 costs 300 + 20(n-1) XP), prestige 1-10, then Prestige Master,
//   1000 XP per level up to 1000.
//   Bonuses (public.recovery_logs), once each per day: +50 XP for training at Movati, +25 XP for a sauna, +25 XP for a cold shower.
//   Recovery days don't count toward the 4 workouts.
//   Multiplier on a week's set XP = streak snowball x week bonus.
//     Snowball: 1 + 0.1 per week already in the kill streak, up to x2.5 (15 weeks). A missed week resets it to x1.
//   Extra-day rewards, paid live, shrinking like real muscle gains do (more weekly volume helps, with diminishing returns):
//     +250 XP for a 5th workout day, +150 for a 6th, +50 for a 7th.
//     Week bonus: x1.25 at 4 workout days, x1.4 at 5, x1.5 at 6 or 7 (applies live, as soon as it is reached).

export const RULES_START = '2026-12-07';
export const RECOVERY_XP = { movati: 50, sauna: 25, cold_shower: 25, marathon: 5000 };
export const weekBonus = days => days >= 6 ? 1.5 : days >= 5 ? 1.4 : days >= WEEK_GOAL ? 1.25 : 1;
const EXTRA = [250, 150, 50];                         // 5th, 6th, 7th workout day
export const extraDayXp = days => EXTRA.slice(0, Math.max(0, Math.min(days, 7) - 4)).reduce((a, b) => a + b, 0);
export const snowball = streak => Math.min(2.5, 1 + 0.1 * streak);
export const multiplierFor = (days, streak) => weekBonus(days) * snowball(streak);
const MAXL = 55, MAXP = 10, MASTER = 1000, MXP = 1000, WEEK_GOAL = 4, LEVELS_PER_MISS = 2, MAX_PASSES = 2;
export const MUSCLES = ['Shoulders', 'Back', 'Chest', 'Arms', 'Legs', 'Core'];
// Bodyweight moves (pull-ups, dips): load = bodyweight - machine assistance + added weight, so more assistance earns less XP.
export const BODYWEIGHT_LB = 173;
export const loadOf = s => s.bodyweight
  ? Math.max(0, BODYWEIGHT_LB - Number(s.assist_lb || 0) + Number(s.weight_lb || 0))
  : Number(s.weight_lb) * (s.implements || 1);
const RANKS = [[1, 'Private'], [4, 'Private First Class'], [8, 'Lance Corporal'], [12, 'Corporal'], [16, 'Sergeant'], [20, 'Staff Sergeant'], [24, 'Gunnery Sergeant'], [28, 'Master Sergeant'], [32, 'Second Lieutenant'], [35, 'First Lieutenant'], [38, 'Captain'], [41, 'Major'], [44, 'Lieutenant Colonel'], [47, 'Colonel'], [50, 'Brigadier General'], [52, 'Major General'], [54, 'General'], [55, 'Commander']];
const rankOf = l => RANKS.filter(r => l >= r[0]).pop()[1];

const need = l => 300 + 20 * (l - 1);                 // XP from level l to l + 1
const cum = l => { let s = 0; for (let i = 1; i < l; i++) s += need(i); return s; }; // XP to reach level l
const PRES = cum(MAXL) + need(MAXL);                  // XP for one full prestige (levels 1 to 55, then level 55's bar)

export function place(xp) {
  xp = Math.max(0, xp);
  let p = 0;
  while (p < MAXP && xp >= PRES) { xp -= PRES; p++; }
  if (p === MAXP && xp >= PRES) {
    xp -= PRES;
    const l = Math.min(MASTER, 1 + Math.floor(xp / MXP));
    return { master: true, p, l, left: l >= MASTER ? MXP : Math.round(xp % MXP), next: MXP };
  }
  let l = 1;
  while (l < MAXL && xp >= need(l)) { xp -= need(l); l++; }
  return { master: false, p, l, left: Math.round(xp), next: need(l) };
}

// Remove `n` levels from a total, keeping prestige and the progress into the level.
function loseLevels(total, n) {
  const st = place(total);
  if (st.master) {
    const base = MAXP * PRES + PRES;                   // start of Prestige Master
    return Math.max(base, total - n * MXP);
  }
  const base = st.p * PRES;
  const l = Math.max(1, st.l - n);
  return base + cum(l) + Math.min(st.left, Math.max(0, need(l) - 1));
}

const pad = n => String(n).padStart(2, '0');
export const localDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return localDate(d); };
export const mondayOf = s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localDate(d); };

export function compute(rows, todayStr, recovery = []) {
  const byDay = new Map();
  for (const r of rows) { if (!byDay.has(r.performed_on)) byDay.set(r.performed_on, []); byDay.get(r.performed_on).push(r); }
  const days = [...byDay.keys()].sort();
  const recSeen = new Set(), rec = [];
  for (const x of recovery) { const k = x.performed_on + x.kind; if (RECOVERY_XP[x.kind] && !recSeen.has(k)) { recSeen.add(k); rec.push(x); } }
  let recoveryWeek = 0;
  const best = {};                                     // exercise -> { load, reps }
  const muscleXp = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  let total = 0, streak = 0, records = 0, passes = 0, passesEarned = 0, bestStreak = 0;
  const tierOf = t => { const st = place(t); return st.master ? MAXP + 1 : st.p; };
  let tier = 0;
  const history = [];                                  // judged weeks, newest last
  const thisMon = mondayOf(todayStr);
  const first = [days[0], ...rec.map(x => x.performed_on), RULES_START].filter(Boolean).sort()[0];
  const firstMon = mondayOf(first);
  for (let mon = firstMon; mon <= thisMon; mon = addDays(mon, 7)) {
    const end = addDays(mon, 6);
    const weekDays = days.filter(d => d >= mon && d <= end);
    for (const x of rec) if (x.performed_on >= mon && x.performed_on <= end) { total += RECOVERY_XP[x.kind]; if (mon === thisMon) recoveryWeek += RECOVERY_XP[x.kind]; }
    const mult = multiplierFor(weekDays.length, streak);
    for (const d of weekDays) {
      const sets = byDay.get(d);
      total += 100;
      const dayBest = {};
      for (const s of sets) {
        const load = loadOf(s);
        const xp = load * s.reps / 10;
        total += xp * mult;
        if (muscleXp[s.muscle] !== undefined) muscleXp[s.muscle] += xp;
        const b = dayBest[s.exercise];
        if (!b || load > b.load || (load === b.load && s.reps > b.reps)) dayBest[s.exercise] = { load, reps: s.reps };
      }
      for (const [ex, b] of Object.entries(dayBest)) {
        const prev = best[ex];
        if (prev && (b.load > prev.load || (b.load === prev.load && b.reps > prev.reps))) { total += 50; records++; }
        if (!prev || b.load > prev.load || (b.load === prev.load && b.reps > prev.reps)) best[ex] = b;
      }
    }
    total += extraDayXp(weekDays.length);
    const t = tierOf(total);
    if (t > tier) { passes = Math.min(MAX_PASSES, passes + (t - tier)); passesEarned += t - tier; tier = t; }
    if (mon < RULES_START || mon >= thisMon) continue; // not judged: before the rules, or still running
    if (weekDays.length >= WEEK_GOAL) {
      streak++;
      const bonus = 250 * Math.min(streak, 5);
      total += bonus;
      bestStreak = Math.max(bestStreak, streak);
      if (streak % 4 === 0) { passes = Math.min(MAX_PASSES, passes + 1); passesEarned++; }
      history.push({ mon, days: weekDays.length, ok: true, bonus });
    } else if (passes > 0) {
      passes--;
      history.push({ mon, days: weekDays.length, ok: false, passUsed: true });
    } else {
      const lost = (WEEK_GOAL - weekDays.length) * LEVELS_PER_MISS;
      const before = total;
      total = loseLevels(total, lost);
      streak = 0;
      history.push({ mon, days: weekDays.length, ok: false, lost, xpLost: Math.round(before - total) });
    }
    const t2 = tierOf(total);
    if (t2 > tier) { passes = Math.min(MAX_PASSES, passes + (t2 - tier)); passesEarned += t2 - tier; tier = t2; }
  }
  const weekCount = days.filter(d => d >= thisMon).length;
  const fundDays = days.filter(d => d >= RULES_START).length;
  return { total: Math.round(total), state: place(total), streak, bestStreak, tier, passesEarned, fundDays, records, passes, muscleXp, weekCount, recoveryWeek, multiplier: multiplierFor(weekCount, streak), snow: snowball(streak), weekBonus: weekBonus(weekCount), judged: thisMon >= RULES_START, history };
}

// ---------- camos (per muscle, like weapon camos) ----------
// Woodland, Desert, Urban: total sets logged for the muscle. Gold: a strength target.
// Diamond: the muscle's diamond challenge, unlocked once every muscle is Gold.
// Dark Matter: every muscle Diamond plus a logged marathon (recovery_logs kind 'marathon').
// A challenge is met by one set ever: exercise name matches, load (weight_lb * implements) and reps reach the target.
// Bodyweight moves log weight 0; timed holds log seconds as reps.
export const CAMO_SETS = [['Woodland', 25], ['Desert', 100], ['Urban', 250]];
export const CAMOS = {
  Shoulders: { gold: [{ m: /overhead press/i, load: 95, reps: 8, txt: 'Overhead press 95 lb × 8' }], diamond: [{ m: /overhead press/i, load: 135, reps: 5, txt: 'Overhead press 135 lb × 5' }] },
  Back: { gold: [{ m: /pull-?ups?/i, load: 0, reps: 8, txt: '8 strict pull-ups' }], diamond: [{ m: /pull-?ups?/i, load: 0, reps: 15, txt: '15 strict pull-ups' }] },
  Chest: { gold: [{ m: /incline.*dumbbell|dumbbell.*incline/i, load: 100, reps: 10, txt: 'Incline dumbbell press, 50s × 10' }], diamond: [{ m: /incline.*dumbbell|dumbbell.*incline/i, load: 140, reps: 10, txt: 'Incline dumbbell press, 70s × 10' }] },
  Arms: { gold: [{ m: /curl/i, load: 70, reps: 8, txt: 'Curl 70 lb × 8' }], diamond: [{ m: /curl/i, load: 100, reps: 8, txt: 'Curl 100 lb × 8' }, { m: /\bdips?\b/i, load: 0, reps: 20, txt: '20 dips' }] },
  Legs: { gold: [{ m: /squat/i, load: 175, reps: 5, txt: 'Squat 175 lb × 5' }], diamond: [{ m: /squat/i, load: 260, reps: 5, txt: 'Squat 260 lb × 5' }] },
  Core: { gold: [{ m: /hanging (knee|leg) raise|toes.to.bar/i, load: 0, reps: 10, txt: '10 hanging leg raises' }], diamond: [{ m: /toes.to.bar/i, load: 0, reps: 15, txt: '15 toes-to-bar' }, { m: /plank/i, load: 0, reps: 180, txt: '3-minute plank' }] },
};
// Assisted sets never count toward a challenge; for bodyweight moves the target load is the added weight.
const met = (rows, c) => rows.some(r => c.m.test(r.exercise) && !Number(r.assist_lb || 0) && (r.bodyweight ? Number(r.weight_lb || 0) : loadOf(r)) >= c.load && r.reps >= c.reps);
export function camos(rows, recovery = []) {
  const out = {};
  for (const m of MUSCLES) {
    const mine = rows.filter(r => r.muscle === m), sets = mine.length;
    let camo = null, next = null;
    for (const [name, n] of CAMO_SETS) { if (sets >= n) camo = name; else { next = { name, txt: `${n - sets} more ${m.toLowerCase()} sets` }; break; } }
    const diamondReady = CAMOS[m].diamond.every(c => met(rows, c));
    const gold = diamondReady || CAMOS[m].gold.every(c => met(rows, c));
    out[m] = { camo, next, sets, gold, diamondReady };
    if (gold && !next) out[m].camo = 'Gold';
    else if (!next) out[m].next = { name: 'Gold', txt: CAMOS[m].gold.map(c => c.txt).join(' and ') };
  }
  const allGold = MUSCLES.every(m => out[m].camo === 'Gold');
  for (const m of MUSCLES) {
    if (out[m].camo !== 'Gold') continue;
    if (allGold && out[m].diamondReady) { out[m].camo = 'Diamond'; out[m].next = null; }
    else out[m].next = { name: 'Diamond', txt: (allGold ? '' : 'Gold on every muscle, then ') + CAMOS[m].diamond.map(c => c.txt).join(' and ') };
  }
  const allDiamond = MUSCLES.every(m => out[m].camo === 'Diamond');
  const marathon = recovery.some(x => x.kind === 'marathon');
  return { muscles: out, darkMatter: allDiamond && marathon, allDiamond, marathon };
}

export function muscleLevel(xp) {
  let l = 1;
  const n = k => Math.round(150 * 1.15 ** (k - 1));
  while (xp >= n(l)) { xp -= n(l); l++; }
  return { l, left: Math.round(xp), next: n(l) };
}

// ---------- badges (original drawings) ----------
const G = '#e8c25a', SV = '#d6dbe3', BZ = '#c9824a';
const chev = y => `<path d="M11 ${y + 6} 20 ${y} 29 ${y + 6}" stroke="${G}" stroke-width="3.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
const rock = y => `<path d="M11 ${y} Q20 ${y + 6} 29 ${y}" stroke="${G}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
const bar = (x, c) => `<rect x="${x}" y="10" width="6" height="20" rx="1.5" fill="${c}"/>`;
const star = (cx, cy, r, c) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); } return `<path d="${d}Z" fill="${c}"/>`; };
const leaf = c => `<path d="M20 9c6 4 9 9 6 15-2 3-4 4-6 7-2-3-4-4-6-7-3-6 0-11 6-15Z" fill="${c}"/><path d="M20 13v18" stroke="#2b2b2b" stroke-width="1.4"/>`;
const wing = c => `<path d="M20 12c-3 0-5 2-5 5l-8-3 3 7-4 1 9 4c1 2 3 4 5 5 2-1 4-3 5-5l9-4-4-1 3-7-8 3c0-3-2-5-5-5Z" fill="${c}"/>`;
const STRIPES = [[0, 1, 0], [4, 1, 1], [8, 2, 0], [12, 2, 1], [16, 3, 0], [20, 3, 1], [24, 3, 2], [28, 3, 3]];
function insignia(l) {
  let g = '';
  if (l < 32) {
    const st = STRIPES.filter(x => l >= x[0]).pop();
    let y = 20 - (st[1] * 5 + st[2] * 5) / 2 - 1;
    for (let i = 0; i < st[1]; i++) { g += chev(y); y += 5.5; }
    y += 1;
    for (let i = 0; i < st[2]; i++) { g += rock(y); y += 5; }
  } else if (l < 35) g = bar(17, BZ);
  else if (l < 38) g = bar(17, SV);
  else if (l < 41) g = bar(12, SV) + bar(22, SV);
  else if (l < 44) g = leaf(G);
  else if (l < 47) g = leaf(SV);
  else if (l < 50) g = wing(SV);
  else {
    const n = l < 52 ? 1 : l < 54 ? 2 : l < 55 ? 4 : 5;
    const xs = { 1: [20], 2: [14, 26], 4: [8, 16, 24, 32], 5: [6, 13, 20, 27, 34] }[n];
    g = xs.map(x => star(x, 20, n > 2 ? 4.6 : 6.5, SV)).join('');
    if (l >= 55) g += `<path d="M6 30q14 8 28 0" stroke="${G}" stroke-width="2" fill="none"/>`;
  }
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="10" fill="#2b2b2b" stroke="#454545"/>${g}</svg>`;
}
const PSHAPE = ['M20 3a17 17 0 1 0 .01 0Z', 'M20 2 36 8v12c0 10-7 16-16 18C11 36 4 30 4 20V8Z', 'M20 2 36 11v18L20 38 4 29V11Z', 'M20 2 38 20 20 38 2 20Z', 'M20 2l5 12 13 1-10 8 3 13-11-7-11 7 3-13L2 15l13-1Z', 'M8 4h24l6 8-6 24H8L2 12Z', 'M20 2 34 6 38 20 34 34 20 38 6 34 2 20 6 6Z', 'M20 2c8 6 18 6 18 6v12c0 10-8 16-18 18C10 36 2 30 2 20V8s10 0 18-6Z', 'M20 2 26 8h10v10l4 4-4 4v10H26l-6 4-6-4H4V26l-4-4 4-4V8h10Z', 'M20 1l4 7 8-3-1 8 8 3-6 6 6 6-8 3 1 8-8-3-4 7-4-7-8 3 1-8-8-3 6-6-6-6 8-3-1-8 8 3Z'];
const PCOL = p => p <= 3 ? ['#c9824a', '#7a4a24'] : p <= 6 ? ['#dfe4ec', '#7d8796'] : p <= 9 ? ['#ffcf4a', '#b07a00'] : ['#ef4444', '#7f1d1d'];
export function badge(st) {
  if (st.master) return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6 4 12l5 6-5 3 9 4 7 12 7-12 9-4-5-3 5-6Z" fill="#6d28d9"/><path d="M20 10 30 20 20 32 10 20Z" fill="#c084fc"/>${star(20, 20, 5.5, '#fff')}</svg>`;
  if (!st.p) return insignia(st.l);
  const c = PCOL(st.p), d = PSHAPE[st.p - 1];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${d}" fill="${c[1]}"/><path d="${d}" fill="${c[0]}" transform="translate(4 4) scale(.8)"/><text x="20" y="24.5" text-anchor="middle" font-family="ui-monospace,monospace" font-weight="700" font-size="11" fill="${c[1]}">${st.p}</text></svg>`;
}
const flame = '<svg class="lv-flame" viewBox="0 0 12 14" aria-hidden="true"><path d="M6 0c1 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-8Z"/></svg>';

// ---------- loot fund (public.loot) ----------
// Earned: $5 per workout day from RULES_START, $25 per pass earned, $100 per prestige reached, $50 per Gold camo.
// Spend rows are subtracted. Wish rows unlock at a milestone: best streak (weeks), prestige reached, or Gold camos.
export const LOOT = { day: 5, pass: 25, prestige: 100, gold: 50 };
export function lootFund(r, cm, loot) {
  const golds = MUSCLES.filter(m => ['Gold', 'Diamond'].includes(cm.muscles[m].camo)).length;
  const earned = r.fundDays * LOOT.day + r.passesEarned * LOOT.pass + r.tier * LOOT.prestige + golds * LOOT.gold;
  const spent = loot.filter(x => x.kind === 'spend').reduce((a, x) => a + Number(x.amount), 0);
  const have = { streak: r.bestStreak, prestige: r.tier, gold: golds };
  const wishes = loot.filter(x => x.kind === 'wish').map(w => {
    const unlocked = !w.unlock_type || have[w.unlock_type] >= w.unlock_value;
    const need = w.unlock_type === 'streak' ? `${w.unlock_value}-week streak` : w.unlock_type === 'prestige' ? `Prestige ${w.unlock_value}` : w.unlock_type === 'gold' ? `${w.unlock_value} Gold camo${w.unlock_value > 1 ? 's' : ''}` : '';
    return { ...w, unlocked, need };
  });
  return { earned, spent, balance: earned - spent, wishes };
}
const money = n => '$' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// ---------- UI ----------
export function initLevel({ sb, $, esc, flash, getUser }) {
  const btn = $('#lvlBtn'), pop = $('#lvlPop');
  let rows = [], recovery = [], loot = [], channel = null, openM = null;

  function title(st) { return st.master ? `Master level ${st.l}` : st.p ? `Prestige ${st.p}, level ${st.l}` : `Level ${st.l}`; }
  function short(st) { return st.master ? `Master ${st.l}` : st.p ? `P${st.p} · ${st.l}` : `Level ${st.l}`; }

  function render() {
    const r = compute(rows, localDate(new Date()), recovery);
    const st = r.state;
    const pct = st.next ? Math.min(100, st.left / st.next * 100) : 100;
    btn.hidden = false;
    const cm = camos(rows, recovery);
    const lf = lootFund(r, cm, loot);
    btn.classList.toggle('dm', cm.darkMatter);
    btn.innerHTML = `<span class="lv-badge">${badge(st)}</span><span class="lv-cw"><small>${short(st)}</small><span class="lv-mini"><i style="width:${pct.toFixed(1)}%"></i></span></span>`;
    btn.setAttribute('aria-label', `${title(st)}, ${st.master ? 'Prestige Master' : rankOf(st.l)}. Show workout stats`);
    const left = Math.max(0, WEEK_GOAL - r.weekCount);
    const warn = !r.judged ? '' : left
      ? (r.passes ? `<p class="lv-warn">${left} more by Sunday or a pass gets used</p>` : `<p class="lv-warn">${left} more by Sunday or lose ${left * LEVELS_PER_MISS} levels and your streak</p>`)
      : `<p class="lv-warn ok">Week secured. ${r.weekCount >= 7 ? 'Every day this week: x1.5 and +450 XP' : r.weekCount >= 6 ? 'x1.5 and +400 XP. A 7th day adds +50' : r.weekCount >= 5 ? 'x1.4 and +250 XP. A 6th day gives x1.5 and +150' : 'Week bonus x1.25. A 5th day gives x1.4 and +250 XP'}</p>`;
    const lastWeek = r.history[r.history.length - 1];
    const lastLine = lastWeek && lastWeek.mon === addDays(mondayOf(localDate(new Date())), -7)
      ? (lastWeek.ok ? `Last week: ${lastWeek.days} workouts, +${lastWeek.bonus} XP` : lastWeek.passUsed ? `Last week: ${lastWeek.days} of 4, a pass saved your streak` : `Last week: ${lastWeek.days} of 4, lost ${lastWeek.lost} levels`) : '';
    pop.innerHTML = `
      <div class="lv-top"><span class="lv-badge big">${badge(st)}</span><div><b>${title(st)}</b><span>${st.master ? 'Prestige Master' : (st.p ? `Prestige ${st.p} · ` : '') + rankOf(st.l)}</span></div></div>
      <div class="lv-xp"><i style="width:${pct.toFixed(1)}%"></i></div>
      <div class="lv-xpl"><span>${st.next ? `${st.left.toLocaleString()} / ${st.next.toLocaleString()} XP` : 'Max level'}</span><span>${st.master ? `of ${MASTER}` : st.l >= MAXL ? (st.p < MAXP ? `to Prestige ${st.p + 1}` : 'to Prestige Master') : `level ${st.l} of ${MAXL}`}</span></div>
      <div class="lv-pres" aria-label="Prestige ${st.p} of ${MAXP}">${Array.from({ length: MAXP }, (_, i) => `<i class="${i < st.p ? 'on' : ''}"></i>`).join('')}<i class="m${st.master ? ' on' : ''}"></i></div>
      <div class="lv-row"><span>This week</span><span class="lv-pips">${[0, 1, 2, 3].map(i => `<i class="${i < r.weekCount ? 'on' : ''}"></i>`).join('')}</span></div>
      ${warn}
      ${r.recoveryWeek ? `<p class="lv-last">Movati, sauna and cold shower bonuses this week: +${r.recoveryWeek} XP</p>` : ''}
      <div class="lv-row lv-ks"><span>Kill streak</span><b>${flame}${r.streak} week${r.streak === 1 ? '' : 's'}</b></div>
      <div class="lv-row"><span>Passes</span><span class="lv-pass" aria-label="${r.passes} of ${MAX_PASSES} passes">${Array.from({ length: MAX_PASSES }, (_, i) => `<i class="${i < r.passes ? 'on' : ''}"></i>`).join('')}</span></div>
      <div class="lv-row"><span>XP multiplier</span><b class="lv-mult">x${(Math.round(r.multiplier * 100) / 100).toFixed(2)}</b></div>
      ${lastLine ? `<p class="lv-last">${esc(lastLine)}</p>` : ''}
      <div class="lv-mus">${MUSCLES.map(m => { const k = muscleLevel(r.muscleXp[m]), c = cm.muscles[m]; const tip = `${c.camo ? c.camo + ' camo' : 'No camo yet'}${c.next ? `. Next, ${c.next.name}: ${c.next.txt}` : ''}`; return `<button type="button" class="lv-mn" data-m="${m}" aria-expanded="${openM === m}"><i class="cam ${c.camo ? 'c-' + c.camo.toLowerCase() : ''}" aria-hidden="true"></i>${m}</button><span class="lv-mb"><i style="width:${(k.left / k.next * 100).toFixed(1)}%"></i></span><span class="lv-ml">${k.l}</span>${openM === m ? `<p class="lv-tip">${esc(tip)}</p>` : ''}`; }).join('')}</div>
      ${cm.darkMatter ? '<p class="lv-dm">Dark Matter unlocked</p>' : cm.allDiamond ? '<p class="lv-last">Every muscle is Diamond. Finish a marathon for Dark Matter</p>' : ''}
      <div class="lv-loot"><div class="lv-row"><span>Loot fund</span><b class="lv-money">${money(lf.balance)}</b></div>${lf.wishes.filter(w => !w.bought).slice(0, 3).map(w => `<p class="lv-wish ${w.unlocked ? 'ok' : ''}"><span>${esc(w.item)} · ${money(w.amount)}</span><span>${w.unlocked ? (lf.balance >= w.amount ? 'Unlocked' : `Unlocked, ${money(w.amount - lf.balance)} to go`) : 'Locked: ' + esc(w.need)}</span></p>`).join('')}</div>`;
    const key = 'lvlSeen:' + (getUser() || {}).id;
    const now = `${st.master ? 'M' : st.p}:${st.l}`;
    let seen = null; try { seen = localStorage.getItem(key); } catch (e) { /* private mode */ }
    if (seen && seen !== now) {
      const [sp, sl] = seen.split(':');
      const up = (sp === 'M' ? 99 : +sp) * 10000 + +sl < (st.master ? 99 : st.p) * 10000 + st.l;
      flash(up ? `Level up! ${title(st)}` : `Level lost. Now ${title(st).toLowerCase()}`);
    }
    try { localStorage.setItem(key, now); } catch (e) { /* private mode */ }
  }

  async function load() {
    const u = getUser(); if (!u) return;
    const [a, b, c] = await Promise.all([
      sb.from('workout_sets').select('performed_on,exercise,muscle,weight_lb,implements,reps,bodyweight,assist_lb').eq('user_id', u.id).order('performed_on').order('created_at'),
      sb.from('recovery_logs').select('performed_on,kind').eq('user_id', u.id).order('performed_on'),
      sb.from('loot').select('kind,item,amount,unlock_type,unlock_value,happened_on').eq('user_id', u.id).order('created_at'),
    ]);
    if (a.error) return;
    rows = a.data || [];
    recovery = b.error ? [] : (b.data || []);
    loot = c.error ? [] : (c.data || []);
    const bought = new Set(loot.filter(x => x.kind === 'spend').map(x => x.item.toLowerCase()));
    loot = loot.map(x => x.kind === 'wish' ? { ...x, bought: bought.has(x.item.toLowerCase()) } : x);
    render();
  }
  function subscribe() {
    const u = getUser(); if (!u || channel) return;
    channel = sb.channel('workout-live').on('postgres_changes', { event: '*', schema: 'public', table: 'workout_sets', filter: `user_id=eq.${u.id}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recovery_logs', filter: `user_id=eq.${u.id}` }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'loot', filter: `user_id=eq.${u.id}` }, () => load()).subscribe();
  }
  function setOpen(o) {
    pop.hidden = !o; btn.setAttribute('aria-expanded', String(o));
  }
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(pop.hidden); });
  pop.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('.lv-mn'); if (!b) return; openM = openM === b.dataset.m ? null : b.dataset.m; render(); });
  document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { setOpen(false); btn.focus(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && getUser()) load(); });

  return {
    start() { rows = []; recovery = []; loot = []; load(); subscribe(); },
    stop() { if (channel) sb.removeChannel(channel); channel = null; rows = []; btn.hidden = true; setOpen(false); },
  };
}
