import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY, FILES_BUCKET } from './config.js';
import { initCalendar } from './calendar.js';
import { initMood } from './mood.js';
import { initNotes } from './notes.js';
import { initLevel } from './level.js';

const ICON = {
  check:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2l2.3 2.3 4.7-5"/></svg>',
  starOff:'<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M10 2.5l2.3 4.7 5.2.8-3.8 3.7.9 5.1L10 14.4l-4.6 2.4.9-5.1L2.5 8l5.2-.8z"/></svg>',
  starOn:'<svg viewBox="0 0 20 20" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M10 2.5l2.3 4.7 5.2.8-3.8 3.7.9 5.1L10 14.4l-4.6 2.4.9-5.1L2.5 8l5.2-.8z"/></svg>',
  note:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 1.5h5l2 2v7h-7z"/><path d="M4 6h4M4 8h3"/></svg>',
  link:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M5 7l2-2"/><path d="M6.5 3.5l1-1a2 2 0 012.8 2.8l-1 1M5.5 8.5l-1 1a2 2 0 01-2.8-2.8l1-1"/></svg>',
  clip:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M9.5 5.5L5.8 9.2a2.3 2.3 0 01-3.3-3.3L6.4 2a1.5 1.5 0 012.2 2.2L4.8 8a.8.8 0 01-1.1-1.1L7 3.6"/></svg>',
  cal:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="1.5" y="2.5" width="9" height="8" rx="1"/><path d="M1.5 5h9M4 1.5v2M8 1.5v2"/></svg>',
  repeat:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5V5a2 2 0 012-2h6M8.5 1.5L10 3 8.5 4.5M10 6.5V7a2 2 0 01-2 2H2M3.5 10.5L2 9l1.5-1.5"/></svg>',
  x:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l6 6M9 3l-6 6"/></svg>',
  save:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 1.5v6M3.5 5L6 7.5 8.5 5M2 10h8"/></svg>',
  trash:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4"/></svg>',
  close:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  back:'<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M9 2L4 7l5 5"/></svg>',
  sun:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></svg>',
  sunOn:'<svg viewBox="0 0 16 16" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" fill="none"/></svg>',
  bell:'<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11V7a4 4 0 018 0v4l1 1.5H3z"/><path d="M6.5 14a1.6 1.6 0 003 0"/></svg>',
  bellOn:'<svg viewBox="0 0 16 16" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11V7a4 4 0 018 0v4l1 1.5H3z"/><path d="M6.5 14a1.6 1.6 0 003 0" fill="none"/></svg>'
};
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
let user = null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr = v => Array.isArray(v) ? v : [];

$('#today').textContent = new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});

// The artifact talked to window.claude storage; here the same calls go to Supabase.
const fromRow = r => ({
  id: r.id, title: r.title, important: !!r.important, priority: r.priority || 'normal', done: !!r.done,
  completedAt: r.completed_at ?? null, created: r.created, order: r.order, due: r.due ?? null, repeat: r.repeat ?? null,
  reminderAt: r.reminder_at ?? null, remindedAt: r.reminded_at ?? null, projectId: r.project_id ?? null, tag: r.tag ?? null, pending: !!r.pending,
  notes: r.notes || '', steps: arr(r.steps), links: arr(r.links), files: arr(r.files)
});
const KEYMAP = { completedAt:'completed_at', reminderAt:'reminder_at', remindedAt:'reminded_at', projectId:'project_id' };
const toRow = f => { const o = {}; for(const [k,v] of Object.entries(f)){ if(k==='id') continue; o[KEYMAP[k]||k] = v; } return o; };
const must = ({error}) => { if(error) throw error; };
const col = {
  doc: id => ({
    update: fields => sb.from('tasks').update(toRow(fields)).eq('id', id).then(must),
    set: data => sb.from('tasks').upsert({ id, user_id: user.id, ...toRow(data) }).then(must),
    delete: () => sb.from('tasks').delete().eq('id', id).then(must)
  })
};
const assets = {
  async upload(file, {type, taskId}){
    if(file.size > 20 * 1024 * 1024){ const e = new Error(); e.code = 'too_large'; throw e; }
    const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file';
    const path = `${user.id}/${taskId}/${Date.now().toString(36)}-${safe}`;
    const { error } = await sb.storage.from(FILES_BUCKET).upload(path, file, { contentType: type, upsert: false });
    if(error){ const e = new Error(error.message); e.code = /exceed|too large|size/i.test(error.message) ? 'too_large' : 'upload'; throw e; }
    return { id: path, contentType: type, sizeBytes: file.size };
  },
  delete: path => sb.storage.from(FILES_BUCKET).remove([path])
};
const downloads = {
  async save({filename, data}){
    const file = new File([data], filename, { type: data.type });
    if(navigator.canShare && navigator.canShare({ files: [file] })){
      try { await navigator.share({ files: [file] }); return; }
      catch(err){ if(err && err.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
};
const assetsChecked = true;
// Signed links for private files, cached for about an hour.
const urlCache = new Map();
const blobUrl = path => { const c = urlCache.get(path); return c && c.exp > Date.now() ? c.url : ''; };
let urlBusy = false;
async function ensureUrls(paths){
  const need = paths.filter(p => !blobUrl(p));
  if(!need.length || urlBusy) return;
  urlBusy = true;
  try {
    const { data } = await sb.storage.from(FILES_BUCKET).createSignedUrls(need, 3600);
    (data || []).forEach(d => { if(d.signedUrl) urlCache.set(d.path, { url: d.signedUrl, exp: Date.now() + 3300000 }); });
  } finally { urlBusy = false; }
  renderPanel();
}
async function signedUrl(path){
  if(blobUrl(path)) return blobUrl(path);
  const { data, error } = await sb.storage.from(FILES_BUCKET).createSignedUrl(path, 3600);
  if(error) throw error;
  urlCache.set(path, { url: data.signedUrl, exp: Date.now() + 3300000 });
  return data.signedUrl;
}
let tasks = new Map();
let selected = null;
let showDone = false;
let canWrite = true;
let query = '';
let uploading = 0;
let drag = null, suppressUntil = 0, openSwipe = null;
const SWIPE = 88;
try { showDone = localStorage.getItem('showDone') === '1'; } catch(e){}

// ---------- dates ----------
const pad = n => String(n).padStart(2,'0');
const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseYmd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, m-1, d); };
const today0 = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
function dayDiff(s){ return Math.round((parseYmd(s) - today0()) / 86400000); }
function dueText(s){
  const n = dayDiff(s);
  if(n === 0) return 'Today';
  if(n === 1) return 'Tomorrow';
  if(n === -1) return 'Yesterday';
  const d = parseYmd(s);
  const opts = {weekday:'short', month:'short', day:'numeric'};
  if(d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString(undefined, opts);
}
function dueClass(s){ const n = dayDiff(s); return n < 0 ? 'due-over' : (n === 0 ? 'due-today' : ''); }
const REPEATS = [['', 'Never'], ['daily','Daily'], ['weekdays','Weekdays'], ['weekly','Weekly'], ['monthly','Monthly'], ['yearly','Yearly']];
const repeatName = r => (REPEATS.find(x=>x[0]===r)||['',''])[1];
function addMonths(d, n){
  const day = d.getDate(); const x = new Date(d.getFullYear(), d.getMonth()+n, 1);
  const last = new Date(x.getFullYear(), x.getMonth()+1, 0).getDate();
  x.setDate(Math.min(day, last)); return x;
}
function nextDue(due, repeat){
  let d = due ? parseYmd(due) : today0();
  switch(repeat){
    case 'daily': d = addDays(d,1); break;
    case 'weekdays': do { d = addDays(d,1); } while(d.getDay()===0 || d.getDay()===6); break;
    case 'weekly': d = addDays(d,7); break;
    case 'monthly': d = addMonths(d,1); break;
    case 'yearly': d = addMonths(d,12); break;
  }
  return ymd(d);
}

// ---------- writes: one at a time per task ----------
const queues = new Map();
let savingTimer;
function flash(msg){
  const el = $('#saving'); el.textContent = msg; el.classList.add('show');
  clearTimeout(savingTimer); savingTimer = setTimeout(()=>el.classList.remove('show'), 1600);
}
const inflight = new Map(); // id -> writes not yet confirmed; live updates for these wait
let inflightTotal = 0;
function write(id, fn){
  if(!user || !canWrite) return Promise.resolve();
  const prev = queues.get(id) || Promise.resolve();
  inflight.set(id, (inflight.get(id)||0) + 1); inflightTotal++;
  const next = prev.then(fn).then(()=>flash('Saved')).catch(err=>{
    console.error(err);
    if(err && /JWT|auth/i.test(err.message||'')){ flash('Please sign in again.'); return; }
    flash('Could not save. Check your connection.');
  }).finally(()=>{
    const n = (inflight.get(id)||1) - 1; inflightTotal--;
    if(n > 0) inflight.set(id, n); else inflight.delete(id);
    if(!inflightTotal && needRefetch){ needRefetch = false; refetch(); }
  });
  queues.set(id, next);
  return next;
}
function patch(id, fields){
  const t = tasks.get(id); if(!t) return;
  Object.assign(t, fields);
  render();
  return write(id, ()=>col.doc(id).update(fields));
}
function createTask(id, data){
  tasks.set(id, {id, ...data});
  render();
  return write(id, ()=>col.doc(id).set(data));
}
function newId(){ return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

// ---------- sorting & search ----------
function prio(t){ return t.important ? 'high' : (t.priority === 'low' ? 'low' : 'normal'); }
function ord(t){ return typeof t.order === 'number' ? t.order : (t.created||0); }
function edgeOrder(dir, exceptId){
  const v = [...tasks.values()].filter(x=>x.id!==exceptId && typeof x.order==='number').map(x=>x.order);
  if(!v.length) return 1000;
  return dir < 0 ? Math.min(...v) - 1000 : Math.max(...v) + 1000;
}
function matches(t){
  if(!query) return true;
  const q = query.toLowerCase();
  const hay = [t.title, t.notes, ...arr(t.steps).map(s=>s.title), ...arr(t.links).map(l=>l.label+' '+l.url), ...arr(t.files).map(f=>f.name)].join(' ').toLowerCase();
  return hay.includes(q);
}
function inProject(t){
  if(curProject === 'all') return true;
  if(curProject === 'none' || curProject === 'board') return !t.projectId || !projects.has(t.projectId);
  return t.projectId === curProject;
}
// ---------- tags and the "Later Problem" list ----------
const TAGS = [['avenjineers', 'Avenjineers', '#a25ddc'], ['1p13', '1P13', '#7a003c'], ['life', 'Life', '#00a86b'], ['other', 'Other', '#8a8886']];
const TAG = Object.fromEntries(TAGS.map(([v, l, c]) => [v, { label: l, color: c }]));
let lpTag = 'all', lpSort = 'priority';
try { lpTag = localStorage.getItem('lpTag') || 'all'; lpSort = localStorage.getItem('lpSort') || 'priority'; } catch(e){}
const prioRank = t => t.important ? 0 : (t.priority === 'low' ? 2 : 1);
function sorted(done){
  const later = curProject === 'board';
  return [...tasks.values()].filter(t=>!!t.done===done && matches(t) && inProject(t) && (!later || lpTag === 'all' || t.tag === lpTag)).sort((a,b)=>{
    if(done) return (b.completedAt||0)-(a.completedAt||0);
    if(later){
      // Ranked by priority (Important, Normal, Low), or with "Pending update" ones on top.
      if(lpSort === 'pending' && a.pending !== b.pending) return a.pending ? -1 : 1;
      if(prioRank(a) !== prioRank(b)) return prioRank(a) - prioRank(b);
    }
    return ord(a)-ord(b);
  });
}
function renderLaterTools(){
  const pool = [...tasks.values()].filter(t => !t.done && (!t.projectId || !projects.has(t.projectId)));
  const n = v => pool.filter(t => v === 'all' || t.tag === v).length;
  $('#lpTags').innerHTML = [['all', 'All', 'var(--accent)'], ...TAGS].map(([v, l, c]) =>
    `<button class="lp-tag ${lpTag === v ? 'on' : ''}" data-lptag="${v}" style="--tc:${c}">${l} <small>${n(v)}</small></button>`).join('');
  const pend = pool.filter(t => t.pending && (lpTag === 'all' || t.tag === lpTag)).length;
  $('#lpSort').innerHTML = `<button data-lpsort="priority" class="${lpSort === 'priority' ? 'on' : ''}">Priority</button><button data-lpsort="pending" class="${lpSort === 'pending' ? 'on' : ''}">Pending${pend ? ` (${pend})` : ''}</button>`;
}
$('#genTitle').addEventListener('click', e => {
  const t = e.target.closest('[data-lptag]'), s = e.target.closest('[data-lpsort]');
  if(t){ lpTag = t.dataset.lptag; try { localStorage.setItem('lpTag', lpTag); } catch(err){} renderList(); }
  if(s){ lpSort = s.dataset.lpsort; try { localStorage.setItem('lpSort', lpSort); } catch(err){} renderList(); }
});

// ---------- reminders ----------
function remindText(iso){
  const d = new Date(iso);
  const time = d.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
  return dueText(ymd(d)) + ', ' + time;
}
// The due time is stored as reminder_at: the notification fires at the due date + time.
const dueTime = t => { if(!t.reminderAt) return ''; const d = new Date(t.reminderAt); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const withTime = (dateStr, hhmm) => { const [h,m] = hhmm.split(':').map(Number); const d = parseYmd(dateStr); d.setHours(h, m, 0, 0); return d.toISOString(); };
const timeText = iso => new Date(iso).toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
function dueLabel(t){ return dueText(t.due) + (t.reminderAt ? ', ' + timeText(t.reminderAt) : ''); }
function isOver(t){ const n = dayDiff(t.due); return n < 0 || (n === 0 && t.reminderAt && new Date(t.reminderAt) < new Date()); }
function dueCls(t){ return isOver(t) ? 'due-over' : (dayDiff(t.due) === 0 ? 'due-today' : ''); }
function dueFields(t, dateStr){
  const f = {due: dateStr};
  if(!dateStr){ f.repeat = null; f.reminderAt = null; f.remindedAt = null; }
  else if(t.reminderAt){ f.reminderAt = withTime(dateStr, dueTime(t)); f.remindedAt = null; }
  return f;
}
const toLocalInput = iso => { if(!iso) return ''; const d = new Date(iso); return ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const fromLocalInput = v => v ? new Date(v).toISOString() : null;

// ---------- list ----------
function rowHTML(t){
  const p = prio(t);
  const steps = arr(t.steps), links = arr(t.links), files = arr(t.files);
  const meta = [];
  if(t.due && !t.done) meta.push(`<span class="${dueCls(t)}">${t.reminderAt ? ICON.bell : ICON.cal}${isOver(t)?'Overdue, ':''}${esc(dueLabel(t))}</span>`);
  else if(t.reminderAt && !t.done) meta.push(`<span class="bell" title="Reminder">${ICON.bell}${esc(remindText(t.reminderAt))}</span>`);
  if(t.repeat) meta.push(`<span title="Repeats ${esc(repeatName(t.repeat).toLowerCase())}">${ICON.repeat}</span>`);
  const pj = curProject === 'all' && t.projectId && projects.get(t.projectId);
  if(pj) meta.push(`<span class="pj-chip" style="--pc:${esc(pj.color)}">${esc(pj.name)}</span>`);
  if(steps.length) meta.push(`<span>${steps.filter(s=>s.done).length} of ${steps.length}</span>`);
  if(p==='low' && !t.done) meta.push(`<span class="chip low">Low priority</span>`);
  if(t.pending && !t.done) meta.push(`<span class="chip pending-chip">Pending update</span>`);
  if(t.tag && TAG[t.tag]) meta.push(`<span class="tag-chip" style="--tc:${TAG[t.tag].color}">${TAG[t.tag].label}</span>`);
  if(t.notes && String(t.notes).trim()) meta.push(`<span title="Has notes">${ICON.note}Note</span>`);
  if(links.length) meta.push(`<span title="Links">${ICON.link}${links.length}</span>`);
  if(files.length) meta.push(`<span title="Files">${ICON.clip}${files.length}</span>`);
  return `<div class="swipe ${openSwipe===t.id?'open':''}" data-id="${esc(t.id)}">
  <button class="swipe-del" data-act="swipe-del" tabindex="-1" aria-label="Delete task">${ICON.trash}Delete</button>
  <div class="task ${t.done?'done':''} ${t.done?'':p} ${selected===t.id?'selected':''}" data-id="${esc(t.id)}" role="button" tabindex="0">
    <button class="check ${t.done?'on':''}" data-act="toggle" aria-label="${t.done?'Mark as not completed':'Mark as completed'}">${ICON.check}</button>
    <div class="body"><div class="title">${esc(t.title||'Untitled task')}</div><div class="meta">${meta.join('')}</div></div>
    <button class="star ${t.important?'on':''}" data-act="star" aria-label="${t.important?'Remove importance':'Mark as important'}" aria-pressed="${!!t.important}">${t.important?ICON.starOn:ICON.starOff}</button>
  </div></div>`;
}
// ---------- keep scroll positions across re-renders ----------
// Re-rendering replaces whole blocks of HTML (list, board, project strip, details panel).
// Rebuilt scroll boxes start at 0, so remember where everything was and put it back.
function saveScroll(){
  const s = { x: window.scrollX, y: window.scrollY, strip: $('#projects').scrollLeft, board: null, cols: {} };
  const b = document.querySelector('#board .tr-board');
  if(b) s.board = b.scrollLeft;
  document.querySelectorAll('#board .tr-col[data-col]').forEach(c => { const k = c.querySelector('.tr-cards'); if(k) s.cols[c.dataset.col] = k.scrollTop; });
  return s;
}
function restoreScroll(s){
  const strip = $('#projects');
  if(strip.scrollLeft !== s.strip) strip.scrollLeft = s.strip;
  const b = document.querySelector('#board .tr-board');
  if(b && s.board != null && b.scrollLeft !== s.board) b.scrollLeft = s.board;
  document.querySelectorAll('#board .tr-col[data-col]').forEach(c => {
    const k = c.querySelector('.tr-cards'), v = s.cols[c.dataset.col];
    if(k && v && k.scrollTop !== v) k.scrollTop = v;
  });
  if(window.scrollY !== s.y || window.scrollX !== s.x) window.scrollTo(s.x, s.y);
}
function renderList(){
  const s = saveScroll();
  try { renderListNow(); } finally { restoreScroll(s); }
}
function renderListNow(){
  if(drag && drag.active) return;
  renderProjects();
  const boardMode = curProject === 'board';
  $('#board').hidden = !boardMode;
  $('#genTitle').hidden = !boardMode;
  if(boardMode) renderLaterTools();
  $('#addInput').placeholder = boardMode ? (lpTag !== 'all' ? `Add a later problem (${TAG[lpTag].label})` : 'Add a later problem') : 'Add a task';
  if(boardMode && !(bdAdding && document.activeElement && document.activeElement.closest && document.activeElement.closest('#board'))) $('#board').innerHTML = boardHTML();
  const open = sorted(false), done = sorted(true);
  const list = $('#list');
  if(!query && curProject !== 'all' && !open.length && !done.length){
    list.innerHTML = boardMode ? (lpTag !== 'all' ? `<div class="state"><strong>Nothing tagged ${TAG[lpTag].label}</strong>Add one above and it gets this tag.</div>` : `<div class="state"><strong>No later problems</strong>Things without a project (errands, house stuff) go here.</div>`)
      : `<div class="state"><strong>No tasks here yet</strong>Add one above and it goes into this project.</div>`;
    $('#doneToggle').hidden = true; $('#doneList').hidden = true; return;
  }
  if(query && !open.length && !done.length){
    list.innerHTML = `<div class="state"><strong>No matches</strong>Nothing found for "${esc(query)}".</div>`;
  } else if(!tasks.size){
    list.innerHTML = `<div class="state"><strong>No tasks yet</strong>Type in "Add a task" above, or ask Claude in chat to add some.</div>`;
  } else if(!open.length){
    list.innerHTML = query ? '' : `<div class="state"><strong>All done</strong>Everything is ticked off.</div>`;
  } else list.innerHTML = open.map(rowHTML).join('');
  const showD = showDone || !!query;
  const tg = $('#doneToggle');
  tg.hidden = !done.length;
  tg.classList.toggle('open', showD);
  tg.setAttribute('aria-expanded', String(showD));
  $('#doneCount').textContent = done.length;
  const dl = $('#doneList');
  dl.hidden = !showD || !done.length;
  dl.innerHTML = done.map(rowHTML).join('');
}

// ---------- panel ----------
function editing(){
  const a = document.activeElement;
  return a && $('#panel').contains(a) && (a.tagName==='TEXTAREA' || (a.tagName==='INPUT' && a.type!=='file'));
}
const IMG = /^image\//, VID = /^video\//;
function fmtSize(b){ if(!b && b!==0) return ''; if(b<1024) return b+' B'; if(b<1048576) return (b/1024).toFixed(0)+' KB'; return (b/1048576).toFixed(1)+' MB'; }
function extOf(name){ const m = /\.([a-z0-9]{1,5})$/i.exec(name||''); return m ? m[1].toUpperCase() : 'FILE'; }
function renderPanel(force){
  const panel = $('#panel');
  const t = selected && tasks.get(selected);
  if(!t){ panel.hidden = true; return; }
  panel.hidden = false;
  if(!force && editing()) return;
  const steps = arr(t.steps), links = arr(t.links), files = arr(t.files);
  const p = prio(t);
  const tday = ymd(today0()), tmrw = ymd(addDays(today0(),1));
  const created = t.created ? new Date(t.created).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : '';
  const dn = t.due ? dayDiff(t.due) : null;
  const oldScroll = panel.querySelector('.p-scroll');
  const keepTop = oldScroll && panel.dataset.task === t.id ? oldScroll.scrollTop : 0;
  panel.dataset.task = t.id;
  panel.innerHTML = `
    <button class="back" data-act="close">${ICON.back}Tasks</button>
    <div class="p-scroll">
      <div class="card">
        <div class="p-head">
          <button class="check ${t.done?'on':''}" data-act="toggle-sel" aria-label="${t.done?'Mark as not completed':'Mark as completed'}">${ICON.check}</button>
          <textarea class="p-title" id="pTitle" rows="1" aria-label="Task title" maxlength="300">${esc(t.title)}</textarea>
          <button class="star ${t.important?'on':''}" data-act="star-sel" aria-label="${t.important?'Remove importance':'Mark as important'}">${t.important?ICON.starOn:ICON.starOff}</button>
        </div>
        <div class="steps">${steps.map((s,i)=>`
          <div class="step ${s.done?'done':''}">
            <button class="check ${s.done?'on':''}" data-act="step-toggle" data-i="${i}" aria-label="Toggle step">${ICON.check}</button>
            <input id="step-${esc(s.id||i)}" data-step="${i}" value="${esc(s.title)}" aria-label="Step" maxlength="300">
            <button class="x" data-act="step-del" data-i="${i}" aria-label="Delete step">${ICON.x}</button>
          </div>`).join('')}
        </div>
        <form class="add-step" id="stepForm"><span aria-hidden="true">+</span><input id="stepInput" placeholder="${steps.length?'Next step':'Add step'}" aria-label="Add step" maxlength="300"></form>
      </div>

      <div class="card">
        <div class="row-label">${ICON.cal}DUE DATE</div>
        <div class="seg">
          <button data-act="due" data-v="today" class="${t.due===tday?'on':''}">Today</button>
          <button data-act="due" data-v="tomorrow" class="${t.due===tmrw?'on':''}">Tomorrow</button>
          <button data-act="due" data-v="nextweek">Next week</button>
        </div>
        <label class="date-field">${ICON.cal}<input type="date" id="dueInput" value="${esc(t.due||'')}" aria-label="Pick a due date"></label>
        <label class="date-field">${ICON.bell}<input type="time" id="timeInput" value="${esc(dueTime(t))}" aria-label="Due time (you get a notification then)">${t.reminderAt ? `<button class="x" type="button" data-act="time-clear" aria-label="Remove due time">${ICON.x}</button>` : '<span class="hint">Add time</span>'}</label>
        ${t.due ? `<div class="due-now ${isOver(t)?'over':(dn===0?'today':'')}">${isOver(t)?'Overdue, due ':'Due '}${esc(dueLabel(t))}${t.reminderAt ? `<span class="notif">${t.remindedAt ? '· notified' : '· notification on'}</span>` : ''}<button class="x" data-act="due-clear" aria-label="Remove due date">${ICON.x}</button></div>` : ''}
        <div class="row-label">${ICON.repeat}REPEAT</div>
        <div class="seg">${REPEATS.map(([v,l])=>`<button data-act="repeat" data-v="${v}" class="${(t.repeat||'')===v?'on':''}">${l}</button>`).join('')}</div>
      </div>

      <div class="card">
        <div class="row-label">PROJECT</div>
        <div class="seg pj-seg">
          <button data-act="pj" data-v="" class="${!t.projectId || !projects.has(t.projectId) ? 'on' : ''}">None</button>
          ${sortedProjects().map(pj => `<button data-act="pj" data-v="${esc(pj.id)}" class="${t.projectId === pj.id ? 'on' : ''}" style="--pc:${esc(pj.color)}"><span class="dot" style="background:${esc(pj.color)}"></span>${esc(pj.name)}</button>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="row-label">TAG</div>
        <div class="seg">
          <button data-act="tag" data-v="" class="${!t.tag ? 'on' : ''}">None</button>
          ${TAGS.map(([v, l, c]) => `<button data-act="tag" data-v="${v}" class="${t.tag === v ? 'on' : ''}"><span class="dot" style="background:${c}"></span>${l}</button>`).join('')}
        </div>
        <div class="row-label">STATUS</div>
        <div class="seg">
          <button data-act="pend" data-v="0" class="${!t.pending ? 'on' : ''}">Active</button>
          <button data-act="pend" data-v="1" class="${t.pending ? 'on' : ''}"><span class="dot" style="background:#fdab3d"></span>Pending update</button>
        </div>
      </div>

      <div class="card">
        <div class="row-label">PRIORITY</div>
        <div class="seg">
          <button data-p="high" class="${p==='high'?'on':''}"><span class="dot" style="background:var(--high)"></span>Important</button>
          <button data-p="normal" class="${p==='normal'?'on':''}">Normal</button>
          <button data-p="low" class="${p==='low'?'on':''}"><span class="dot" style="background:var(--low)"></span>Low</button>
        </div>
      </div>

      <div class="card">
        <div class="row-label">${ICON.clip}FILES</div>
        <div class="files">${files.map((f,i)=>`
          <div class="file">
            <button class="thumb" data-act="file-open" data-i="${i}" aria-label="Open ${esc(f.name)}">${IMG.test(f.type||'') ? (blobUrl(f.id) ? `<img src="${esc(blobUrl(f.id))}" alt="" loading="lazy">` : '') : esc(extOf(f.name))}</button>
            <div class="fmeta" data-act="file-open" data-i="${i}"><div class="fname">${esc(f.name||'File')}</div><div class="fsize">${esc(fmtSize(f.size))}</div></div>
            <button class="x" data-act="file-save" data-i="${i}" aria-label="Save ${esc(f.name)}">${ICON.save}</button>
            <button class="x" data-act="file-del" data-i="${i}" aria-label="Remove ${esc(f.name)}">${ICON.x}</button>
          </div>`).join('')}
        </div>
        ${uploading ? `<p class="note" style="padding:4px 14px 0">Uploading ${uploading} file${uploading>1?'s':''}…</p>` : ''}
        ${assets ? `<label class="add-file"><span aria-hidden="true">+</span>Add a file<input class="vh" type="file" id="fileInput" multiple accept="image/*,video/mp4,video/webm,video/quicktime,application/pdf,.pdf,.txt,.csv,.md,.json"></label>`
          : `<p class="note" style="padding:0 14px 12px">${assetsChecked ? 'Only the list owner can add files.' : 'Checking file access…'}</p>`}
      </div>

      <div class="card">
        <div class="row-label">${ICON.link}LINKS</div>
        <div class="links">${links.map((l,i)=>`
          <div class="link">${ICON.link}<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label||l.url)}</a>
          <button class="x" data-act="link-del" data-i="${i}" aria-label="Remove link">${ICON.x}</button></div>`).join('')}
        </div>
        <form class="link-form" id="linkForm">
          <input id="linkUrl" placeholder="Paste a link" aria-label="Link address" inputmode="url">
          <div class="row"><input id="linkLabel" placeholder="Name (optional)" aria-label="Link name"><button class="btn" type="submit">Add</button></div>
        </form>
      </div>

      <div class="card">
        <textarea class="notes" id="pNotes" placeholder="Add note" aria-label="Notes">${esc(t.notes||'')}</textarea>
      </div>
    </div>
    <div class="p-foot">
      <button class="icon-btn" data-act="close" aria-label="Close details">${ICON.close}</button>
      <span>${created ? 'Created '+esc(created) : ''}${t.done && t.completedAt ? ' · Completed '+esc(new Date(t.completedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})) : ''}</span>
      <button class="del-btn" data-act="del">${ICON.trash}<span>Delete task</span></button>
    </div>`;
  autosize($('#pTitle'));
  if(keepTop) panel.querySelector('.p-scroll').scrollTop = keepTop;
  ensureUrls(files.filter(f=>IMG.test(f.type||'')).map(f=>f.id));
}
function autosize(el){ if(!el) return; el.style.height='auto'; el.style.height=el.scrollHeight+'px'; }
function render(force){
  const s = saveScroll();
  try { renderListNow(); renderPanel(force); } finally { restoreScroll(s); }
}

// ---------- completion ----------
let actx = null;
function ding(){
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if(actx.state === 'suspended') actx.resume();
    const now = actx.currentTime;
    [[1318.5, 0], [1975.5, 0.09]].forEach(([f, t]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.18, now + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.6);
      o.connect(g).connect(actx.destination);
      o.start(now + t); o.stop(now + t + 0.65);
    });
  } catch(err){}
}
function complete(id){
  const t = tasks.get(id); if(!t || t.done) return;
  const rep = t.repeat;
  if(rep){
    const nid = newId();
    const next = nextDue(t.due, rep);
    // Keep the reminder at the same time of day, moved by the same number of days as the due date.
    let reminderAt = null;
    if(t.reminderAt){
      const shift = Math.round((parseYmd(next) - parseYmd(t.due || ymd(today0()))) / 86400000);
      const r = new Date(t.reminderAt); r.setDate(r.getDate() + shift);
      reminderAt = r.toISOString();
    }
    createTask(nid, {
      title: t.title, important: !!t.important, priority: t.priority || 'normal', done: false,
      notes: t.notes || '', steps: arr(t.steps).map(s=>({...s, done:false})), links: arr(t.links).map(l=>({...l})),
      files: arr(t.files).map(f=>({...f})), created: Date.now(), completedAt: null,
      order: ord(t), due: next, repeat: rep, reminderAt, projectId: t.projectId || null
    });
    if(selected === id) selected = nid;
    flash('Next one due ' + dueText(nextDue(t.due, rep)));
  }
  patch(id, {done:true, completedAt: Date.now(), repeat: null});
}
function toggleDone(id, btn){
  const t = tasks.get(id); if(!t) return;
  if(!t.done){
    ding();
    if(btn){
      btn.classList.add('pop');
      const row = btn.closest('.task'); if(row) row.classList.add('finishing');
      setTimeout(() => complete(id), 650);
    } else complete(id);
    return;
  }
  patch(id, {done:false, completedAt:null});
}
function setPriority(id, p){
  const cur = tasks.get(id); if(!cur) return;
  const f = {important: p==='high', priority: p==='low' ? 'low' : 'normal'};
  if(p==='high' && !cur.important) f.order = edgeOrder(-1, id);
  if(p==='low' && cur.priority!=='low') f.order = edgeOrder(1, id);
  patch(id, f);
  renderPanel(true);
}

// ---------- delete with undo ----------
let pendingDelete = null, toastTimer = null;
function showToast(msg, ms, action){
  const el = $('#toast');
  $('#toastMsg').textContent = msg;
  const bar = $('#toastBar');
  bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `shrink ${ms}ms linear forwards`;
  $('#toastBtn').onclick = action;
  $('#toastBtn').hidden = !action;
  el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>{ el.hidden = true; }, ms);
}
function hideToast(){ clearTimeout(toastTimer); $('#toast').hidden = true; }
function deleteTask(id){
  const t = tasks.get(id); if(!t) return;
  finalizeDelete();
  const {id:_, ...data} = t;
  tasks.delete(id);
  if(selected === id) selected = null;
  openSwipe = null;
  render();
  write(id, ()=>col.doc(id).delete());
  pendingDelete = {id, data, timer: setTimeout(finalizeDelete, 6000)};
  showToast('Task deleted', 6000, undoDelete);
}
function undoDelete(){
  const p = pendingDelete; if(!p) return;
  clearTimeout(p.timer); pendingDelete = null; hideToast();
  createTask(p.id, p.data);
  flash('Restored');
}
function finalizeDelete(){
  const p = pendingDelete; if(!p) return;
  clearTimeout(p.timer); pendingDelete = null;
  purgeFiles(arr(p.data.files));
}
function purgeFiles(files){
  if(!assets) return;
  files.forEach(f => {
    const used = [...tasks.values()].some(t => arr(t.files).some(x => x.id === f.id));
    if(!used) assets.delete(f.id).catch(()=>{});
  });
}

// ---------- files ----------
const TEXT_TYPES = {txt:'text/plain', csv:'text/csv', md:'text/markdown', json:'application/json'};
const OK_TYPES = /^(image\/(png|jpeg|gif|webp|heic|heif|svg\+xml)|video\/(mp4|webm|quicktime)|application\/pdf|text\/(plain|csv|markdown)|application\/json)$/;
function typeFor(file){
  const ext = (/\.([a-z0-9]+)$/i.exec(file.name)||[])[1]?.toLowerCase() || '';
  if(TEXT_TYPES[ext]) return TEXT_TYPES[ext];
  if(OK_TYPES.test(file.type)) return file.type;
  const map = {png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', gif:'image/gif', webp:'image/webp', svg:'image/svg+xml', pdf:'application/pdf', mp4:'video/mp4', webm:'video/webm', mov:'video/quicktime', heic:'image/heic', heif:'image/heif'};
  return map[ext] || '';
}
async function uploadFiles(id, list){
  if(!assets) return;
  const added = [];
  uploading += list.length; renderPanel(true);
  for(const file of list){
    const type = typeFor(file);
    try {
      if(!type){ const e = new Error(); e.code = 'unsupported_type'; throw e; }
      let res;
      try { res = await assets.upload(file, {type, taskId:id}); }
      catch(err){ if(err && err.code === 'store_unavailable'){ await new Promise(r=>setTimeout(r, 1200)); res = await assets.upload(file, {type, taskId:id}); } else throw err; }
      added.push({id: res.id, name: file.name, type: res.contentType || type, size: res.sizeBytes || file.size});
    } catch(err){
      const c = err && err.code;
      flash(c==='too_large' ? `${file.name} is over the size limit (20 MB)` :
            c==='unsupported_type' ? `${file.name}: photos, videos, PDFs and text files only` :
            c==='quota_or_state' ? 'File storage is full' :
            c==='rate_limited' ? 'Too many uploads at once. Try again in a moment.' :
            `Could not upload ${file.name}`);
    }
    uploading--;
  }
  const t = tasks.get(id);
  if(t && added.length) patch(id, {files: [...arr(t.files), ...added]});
  renderPanel(true);
}
async function openViewer(f){
  const v = $('#viewer');
  let src;
  try { src = await signedUrl(f.id); } catch(err){ flash('That file is no longer available'); return; }
  const media = IMG.test(f.type||'') ? `<img src="${esc(src)}" alt="${esc(f.name)}">`
    : VID.test(f.type||'') ? `<video src="${esc(src)}" controls playsinline></video>` : '';
  v.innerHTML = `<div class="viewer-bar"><span>${esc(f.name)}</span><div>${downloads?'<button data-v="save">Save</button>':''}<button data-v="close">Close</button></div></div><div class="viewer-body">${media}</div>`;
  v.hidden = false;
  v.onclick = e => {
    const b = e.target.closest('[data-v]');
    if(b && b.dataset.v === 'save'){ saveFile(f); return; }
    if((b && b.dataset.v === 'close') || e.target === v || e.target.classList.contains('viewer-body')){ v.hidden = true; v.innerHTML = ''; }
  };
}
async function saveFile(f){
  if(!downloads){ flash('Saving files is not available here'); return; }
  try {
    const { data, error } = await sb.storage.from(FILES_BUCKET).download(f.id);
    if(error || !data) throw new Error('missing');
    await downloads.save({filename: f.name || ('file.' + extOf(f.name).toLowerCase()), data});
  } catch(err){
    if(err && err.code === 'dismissed') return;
    flash(err && err.message === 'missing' ? 'That file is no longer available' : 'Could not save the file');
  }
}

// ---------- add ----------
$('#addInput').addEventListener('input', e => { $('#addGo').hidden = !e.target.value.trim(); });
$('#addForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#addInput').value.trim(); if(!v || !col) return;
  if(!canWrite){ setStatus('This list is read-only for you.'); return; }
  $('#addInput').value=''; $('#addGo').hidden = true;
  createTask(newId(), {title:v, important:false, priority:'normal', done:false, notes:'', steps:[], links:[], files:[], created:Date.now(), completedAt:null, order: edgeOrder(1), projectId: projects.has(curProject) ? curProject : null,
    ...(curProject === 'board' && lpTag !== 'all' ? { tag: lpTag } : {})});
});

// ---------- search ----------
const searchEl = $('#search');
searchEl.addEventListener('input', () => { query = searchEl.value.trim(); $('#searchClear').hidden = !query; openSwipe = null; renderList(); });
searchEl.addEventListener('keydown', e => { if(e.key === 'Escape'){ searchEl.value=''; query=''; $('#searchClear').hidden = true; renderList(); } });
$('#searchClear').addEventListener('click', e => { e.preventDefault(); searchEl.value=''; query=''; $('#searchClear').hidden = true; renderList(); searchEl.focus(); });

// ---------- list clicks ----------
function onListClick(e){
  if(Date.now() < suppressUntil) return;
  const wrap = e.target.closest('.swipe'); if(!wrap) return;
  const id = wrap.dataset.id;
  const act = e.target.closest('[data-act]')?.dataset.act;
  if(act==='swipe-del'){ e.stopPropagation(); deleteTask(id); return; }
  if(openSwipe){ openSwipe = null; renderList(); return; }
  if(act==='toggle'){ e.stopPropagation(); toggleDone(id, e.target.closest('.check')); return; }
  if(act==='star'){ e.stopPropagation(); const t=tasks.get(id); setPriority(id, t.important?'normal':'high'); return; }
  selected = id; render(true);
}
$('#list').addEventListener('click', onListClick);
$('#doneList').addEventListener('click', onListClick);
[$('#list'),$('#doneList')].forEach(l=>l.addEventListener('keydown', e=>{
  if((e.key==='Enter'||e.key===' ') && e.target.classList.contains('task')){ e.preventDefault(); selected=e.target.dataset.id; render(true); }
  if((e.key==='Delete'||e.key==='Backspace') && e.target.classList.contains('task')){ e.preventDefault(); deleteTask(e.target.dataset.id); }
}));
$('#doneToggle').addEventListener('click', ()=>{
  if(query) return;
  showDone = !showDone;
  try{ localStorage.setItem('showDone', showDone?'1':'0'); }catch(e){}
  renderList();
});

// ---------- panel events ----------
const panel = $('#panel');
panel.addEventListener('click', e => {
  const id = selected; const t = tasks.get(id); if(!t) return;
  const b = e.target.closest('[data-act],[data-p]'); if(!b) return;
  if(b.dataset.p){ setPriority(id, b.dataset.p); return; }
  const i = +b.dataset.i;
  const steps = arr(t.steps).map(s=>({...s}));
  const links = arr(t.links).map(l=>({...l}));
  const files = arr(t.files).map(f=>({...f}));
  switch(b.dataset.act){
    case 'close': selected=null; render(); break;
    case 'toggle-sel': toggleDone(id, b); break;
    case 'star-sel': setPriority(id, t.important?'normal':'high'); break;
    case 'step-toggle': steps[i].done=!steps[i].done; patch(id,{steps}); renderPanel(true); break;
    case 'step-del': steps.splice(i,1); patch(id,{steps}); renderPanel(true); break;
    case 'link-del': links.splice(i,1); patch(id,{links}); renderPanel(true); break;
    case 'due': {
      const v = b.dataset.v; const base = today0(); let d = base;
      if(v==='tomorrow') d = addDays(base,1);
      if(v==='nextweek') d = addDays(base, ((8 - base.getDay()) % 7) || 7);
      patch(id, dueFields(t, ymd(d))); renderPanel(true); break;
    }
    case 'pj': patch(id, {projectId: b.dataset.v || null}); renderPanel(true); break;
    case 'tag': patch(id, {tag: b.dataset.v || null}); renderPanel(true); break;
    case 'pend': patch(id, {pending: b.dataset.v === '1'}); renderPanel(true); break;
    case 'due-clear': patch(id, dueFields(t, null)); renderPanel(true); break;
    case 'time-clear': e.preventDefault(); patch(id, {reminderAt:null, remindedAt:null}); renderPanel(true); break;
    case 'repeat': {
      const v = b.dataset.v || null;
      const f = {repeat: v};
      if(v && !t.due) f.due = ymd(today0());
      patch(id, f); renderPanel(true); break;
    }
    case 'file-open': {
      const f = files[i]; if(!f) break;
      if(IMG.test(f.type||'') || VID.test(f.type||'')) openViewer(f); else saveFile(f);
      break;
    }
    case 'file-save': if(files[i]) saveFile(files[i]); break;
    case 'file-del': {
      const [gone] = files.splice(i,1);
      patch(id,{files}); renderPanel(true);
      if(gone) purgeFiles([gone]);
      break;
    }
    case 'del': deleteTask(id); break;
  }
});
panel.addEventListener('change', e => {
  const id = selected; if(!tasks.get(id)) return;
  if(e.target.id === 'dueInput'){
    const v = e.target.value;
    patch(id, dueFields(tasks.get(id), v || null));
    e.target.blur(); renderPanel(true);
  }
  if(e.target.id === 'timeInput'){
    const t = tasks.get(id), v = e.target.value;
    if(!v){ if(t.reminderAt) patch(id, {reminderAt:null, remindedAt:null}); return; }
    const due = t.due || ymd(today0());
    const iso = withTime(due, v);
    if(iso !== t.reminderAt || due !== t.due) patch(id, {due, reminderAt: iso, remindedAt: null});
    if(!pushOn) flash('Tap the bell at the top to turn on notifications');
  }
  if(e.target.id === 'fileInput'){
    const list = [...(e.target.files||[])];
    e.target.value = '';
    if(list.length) uploadFiles(id, list);
  }
});
panel.addEventListener('submit', e => {
  e.preventDefault();
  const id = selected; const t = tasks.get(id); if(!t) return;
  if(e.target.id==='stepForm'){
    const v = $('#stepInput').value.trim(); if(!v) return;
    const steps = [...arr(t.steps), {id:'s'+Date.now().toString(36), title:v, done:false}];
    patch(id,{steps}); renderPanel(true); $('#stepInput').focus();
  }
  if(e.target.id==='linkForm'){
    let url = $('#linkUrl').value.trim(); if(!url) return;
    if(!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try { new URL(url); } catch(err){ flash('That link does not look right'); return; }
    const label = $('#linkLabel').value.trim();
    patch(id,{links:[...arr(t.links), {url, label}]}); renderPanel(true);
  }
});
let typeTimer;
function commitText(el){
  const id = selected; const t = tasks.get(id); if(!t || !el) return;
  if(el.id==='pTitle'){ const v = el.value.replace(/\s+/g,' ').trim(); if(v && v!==t.title) patch(id,{title:v}); }
  else if(el.id==='pNotes'){ if(el.value!==(t.notes||'')) patch(id,{notes:el.value}); }
  else if(el.dataset.step!=null){
    const i=+el.dataset.step; const steps=arr(t.steps).map(s=>({...s}));
    const v = el.value.trim();
    if(steps[i] && v && v!==steps[i].title){ steps[i].title=v; patch(id,{steps}); }
  }
}
const isText = el => el.id==='pTitle' || el.id==='pNotes' || el.dataset.step!=null;
panel.addEventListener('input', e => {
  if(e.target.id==='pTitle') autosize(e.target);
  if(isText(e.target)){ clearTimeout(typeTimer); const el=e.target; typeTimer=setTimeout(()=>commitText(el), 800); }
});
panel.addEventListener('focusout', e => {
  if(isText(e.target)){
    clearTimeout(typeTimer); commitText(e.target);
    setTimeout(()=>{ if(!editing()) renderPanel(true); }, 0);
  }
  if(e.target.id==='timeInput') setTimeout(()=>{ if(!editing()) renderPanel(true); }, 0);
});
panel.addEventListener('keydown', e => {
  if(e.target.id==='pTitle' && e.key==='Enter'){ e.preventDefault(); e.target.blur(); }
  if(e.target.dataset.step!=null && e.key==='Enter'){ e.preventDefault(); e.target.blur(); }
});
document.addEventListener('keydown', e => {
  if(e.key!=='Escape') return;
  if(!$('#viewer').hidden){ $('#viewer').hidden = true; $('#viewer').innerHTML=''; return; }
  if(selected && !editing()){ selected=null; render(); }
});

// ---------- drag to reorder and swipe to delete ----------
const listEl = $('#list');
function onDown(e){
  if(e.pointerType === 'mouse' && e.button !== 0) return;
  const row = e.target.closest('.swipe');
  if(!row || e.target.closest('[data-act]') || !canWrite) return;
  const d = {row, task:row.querySelector('.task'), canDrag:listEl.contains(row) && !query, startX:e.clientX, startY:e.clientY, pointerId:e.pointerId, type:e.pointerType, active:false, swiping:false};
  drag = d;
  if(e.pointerType !== 'mouse' && d.canDrag) d.timer = setTimeout(()=>{ if(drag === d && !d.swiping) beginDrag(d); }, 350);
}
listEl.addEventListener('pointerdown', onDown);
$('#doneList').addEventListener('pointerdown', onDown);
function beginDrag(d){
  // On the board (and for whole cards) use the free drag, so tasks can go into any card.
  if(d.hd || d.noSwipe || curProject === 'board'){ d.kanban = !d.hd; startDragCommon(d); return; }
  if(openSwipe){ openSwipe = null; document.querySelectorAll('.swipe.open').forEach(s=>s.classList.remove('open')); }
  const rows = [...listEl.querySelectorAll('.swipe')];
  d.index = rows.indexOf(d.row);
  if(d.index < 0){ drag = null; return; }
  d.active = true;
  d.rows = rows;
  d.rects = rows.map(r => r.getBoundingClientRect());
  d.h = d.rects[d.index].height + 2;
  d.target = d.index;
  d.row.classList.add('dragging');
  document.body.classList.add('is-dragging');
  try { d.row.setPointerCapture(d.pointerId); } catch(err){}
  if(d.type !== 'mouse' && navigator.vibrate){ try { navigator.vibrate(10); } catch(err){} }
}
document.addEventListener('pointermove', e => {
  const d = drag; if(!d || e.pointerId !== d.pointerId) return;
  const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
  if(!d.active && !d.swiping && d.noSwipe){
    if(d.type === 'mouse'){ if(Math.hypot(dx, dy) > 5) beginDrag(d); }
    else if(Math.abs(dx) > 8 || Math.abs(dy) > 8){ clearTimeout(d.timer); drag = null; }
    if(!d.active) return;
  }
  if(d.active && (d.kanban || d.hd)){
    e.preventDefault();
    moveGhost(d, e.clientX, e.clientY);
    (d.hd ? hPlace : kdPlace)(d, e.clientX, e.clientY);
    return;
  }
  if(!d.active && !d.swiping){
    if(Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2){
      clearTimeout(d.timer);
      d.swiping = true;
      d.base = d.row.classList.contains('open') ? -SWIPE : 0;
      document.querySelectorAll('.swipe.open').forEach(s=>{ if(s !== d.row) s.classList.remove('open'); });
      d.task.style.transition = 'none';
    }
    else if(d.type === 'mouse'){ if(Math.abs(dy) > 5 && d.canDrag) beginDrag(d); }
    else if(Math.abs(dx) > 8 || Math.abs(dy) > 8){ clearTimeout(d.timer); drag = null; }
    if(!d.active && !d.swiping) return;
    if(d.kanban){ e.preventDefault(); moveGhost(d, e.clientX, e.clientY); kdPlace(d, e.clientX, e.clientY); return; }
  }
  if(d.swiping){
    e.preventDefault();
    d.x = Math.min(0, Math.max(-SWIPE * 1.3, d.base + dx));
    d.task.style.transform = `translateX(${d.x}px)`;
    return;
  }
  e.preventDefault();
  const first = d.rects[0].top, last = d.rects[d.rects.length-1].bottom, me = d.rects[d.index];
  const y = Math.max(first - me.top, Math.min(last - me.bottom, dy));
  d.row.style.transform = `translateY(${y}px)`;
  const center = me.top + me.height/2 + y;
  let t = d.index;
  for(let i = 0; i < d.index; i++){ const r = d.rects[i]; if(center < r.top + r.height/2){ t = i; break; } }
  if(t === d.index){ for(let i = d.rects.length-1; i > d.index; i--){ const r = d.rects[i]; if(center > r.top + r.height/2){ t = i; break; } } }
  d.target = t;
  d.rows.forEach((r, i) => {
    if(i === d.index) return;
    let s = 0;
    if(d.index < t && i > d.index && i <= t) s = -d.h;
    if(d.index > t && i >= t && i < d.index) s = d.h;
    r.style.transform = s ? `translateY(${s}px)` : '';
  });
}, {passive:false});
document.addEventListener('touchmove', e => { if(drag && (drag.active || drag.swiping)) e.preventDefault(); }, {passive:false});
document.addEventListener('pointerdown', e => {
  if(openSwipe && !e.target.closest('.swipe.open')){ openSwipe = null; document.querySelectorAll('.swipe.open').forEach(s=>s.classList.remove('open')); }
});
function endDrag(e){
  const d = drag; if(!d || (e && e.pointerId !== d.pointerId)) return;
  clearTimeout(d.timer);
  drag = null;
  if(d.swiping){
    suppressUntil = Date.now() + 350;
    const open = (d.x || 0) < -SWIPE / 2;
    d.task.style.transition = '';
    d.task.style.transform = '';
    d.row.classList.toggle('open', open);
    openSwipe = open ? d.row.dataset.id : null;
    return;
  }
  if(!d.active) return;
  suppressUntil = Date.now() + 350;
  if(d.kanban || d.hd){
    cancelAnimationFrame(d.raf);
    document.body.classList.remove('is-dragging');
    if(e && e.type === 'pointercancel' && d.type !== 'mouse'){ d.ph.remove(); d.ghost.remove(); d.row.style.display = ''; renderList(); return; }
    (d.hd ? hEnd : kdEnd)(d);
    return;
  }
  d.rows.forEach(r => { r.style.transform = ''; });
  d.row.classList.remove('dragging');
  document.body.classList.remove('is-dragging');
  if(d.target === d.index){ renderList(); return; }
  const open = sorted(false);
  const moved = open.splice(d.index, 1)[0];
  open.splice(d.target, 0, moved);
  const before = open[d.target-1], after = open[d.target+1];
  let o;
  if(before && after) o = (ord(before) + ord(after)) / 2;
  else if(before) o = ord(before) + 1000;
  else if(after) o = ord(after) - 1000;
  else o = 1000;
  patch(moved.id, {order:o});
}
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);

// ---------- data ----------
function setStatus(s){ $('#status').textContent = s || ''; }
$('#list').innerHTML = `<div class="state"><strong>Loading your tasks…</strong></div>`;

// ---------- projects (Monday-style) ----------
let projects = new Map();
let archived = new Map();           // finished cards, kept so they can be restored
let curProject = 'all';
try { curProject = localStorage.getItem('project') || 'all'; } catch(e){}
const PJ_COLORS = ['#00a86b', '#2564cf', '#e2445c', '#fdab3d', '#a25ddc', '#ff7575', '#579bfc', '#037f4c', '#ff642e', '#9d50dd'];
const PJ_STATUS = { not_started: ['Not started', '#c4c4c4'], working: ['Working on it', '#fdab3d'], stuck: ['Stuck', '#e2445c'], done: ['Done', '#00c875'] };
const sortedProjects = () => [...projects.values()].sort((a, b) => a.order - b.order || String(a.created_at).localeCompare(String(b.created_at)));
function pjStats(id){
  const list = [...tasks.values()].filter(t => id === 'none' ? (!t.projectId || !projects.has(t.projectId)) : id === 'all' ? true : t.projectId === id);
  const done = list.filter(t => t.done).length;
  return { total: list.length, done, open: list.length - done, pct: list.length ? Math.round(done / list.length * 100) : 0,
    over: list.filter(t => !t.done && t.due && dayDiff(t.due) < 0).length };
}
// Today's progress for a card (America/Toronto day): tasks due today or overdue, plus anything ticked today.
// Future and undated tasks only count if they were completed today.
const TZ = 'America/Toronto';
const tzDayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const tzDay = ms => tzDayFmt.format(new Date(ms));   // "YYYY-MM-DD"
function todayStats(id){
  const today = tzDay(Date.now());
  const list = [...tasks.values()].filter(t => t.projectId === id && (
    t.due === today ||
    (!t.done && t.due && t.due < today) ||
    (t.done && t.completedAt && tzDay(t.completedAt) === today)));
  const done = list.filter(t => t.done).length;
  return { total: list.length, done, pct: list.length ? Math.round(done / list.length * 100) : null };
}
// Re-draw just after local midnight so "today" starts fresh.
function msToTorontoMidnight(){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return (24 * 3600 - (+p.hour * 3600 + +p.minute * 60 + +p.second)) * 1000 + 1500;
}
(function scheduleMidnight(){ setTimeout(() => { if(user && layout !== 'notes') render(); scheduleMidnight(); }, msToTorontoMidnight()); })();
const todayBar = (d, big) => d.total ? `<span class="pj-bar${big ? ' big' : ''}" title="Today: ${d.done} of ${d.total} done"><i style="width:${d.pct}%"></i></span>` : '';
const todayText = (d, open) => d.total ? `${d.done} of ${d.total} today · ${d.pct}%` : (open ? `Nothing due today · ${open} open` : 'Nothing due today');
function setProject(v){
  curProject = v; openSwipe = null;
  try { localStorage.setItem('project', v); } catch(e){}
  render();
}
function statusPill(st){ const [l, c] = PJ_STATUS[st] || PJ_STATUS.working; return `<span class="pj-status" style="background:${c}">${l}</span>`; }
function renderProjects(){
  const all = pjStats('all');
  const cards = sortedProjects().map(pj => {
    const s = pjStats(pj.id), d = todayStats(pj.id);
    return `<button class="pj-card ${curProject === pj.id ? 'on' : ''}" data-pj="${esc(pj.id)}" style="--pc:${esc(pj.color)}">
      <span class="pj-name">${esc(pj.name)}</span>
      ${statusPill(pj.status)}
      ${todayBar(d)}
      <small>${s.total ? todayText(d, s.open) : 'No tasks yet'}${s.over ? ` · <em>${s.over} overdue</em>` : ''}</small>
    </button>`;
  }).join('');
  $('#projects').classList.toggle('compact', curProject === 'board');
  $('#projects').innerHTML = `
    <button class="pj-card pj-all ${curProject === 'all' ? 'on' : ''}" data-pj="all"><span class="pj-name">All tasks</span><small>${all.open} open</small></button>
    <button class="pj-card pj-all ${curProject === 'board' ? 'on' : ''}" data-pj="board"><span class="pj-name">▦ Overview</span><small>Every project</small></button>
    ${cards}
    <button class="pj-card pj-new" data-pj="new"><span class="pj-name">+ New project</span></button>
    ${archived.size ? `<button class="pj-card pj-all pj-arch" data-pj="archived"><span class="pj-name">Archived</span><small>${archived.size} finished</small></button>` : ''}`;
  const pj = projects.get(curProject);
  if(pj){
    const s = pjStats(pj.id), d = todayStats(pj.id);
    $('#pjHead').innerHTML = `<div class="pj-head" style="--pc:${esc(pj.color)}">
      <div class="pj-head-top"><span class="pj-dot"></span><b>${esc(pj.name)}</b>${statusPill(pj.status)}<button class="pj-more" data-pjact="menu" aria-label="Project options">⋯</button></div>
      ${todayBar(d, true)}
      <small>${todayText(d, s.open)}${s.over ? ` · <em>${s.over} overdue</em>` : ''}</small>
      ${s.total && !s.open ? `<button class="pj-finish" data-pjact="finish">✓ Finish card</button>` : ''}
    </div>`;
  } else if(curProject === 'none'){
    const s = pjStats('none');
    $('#pjHead').innerHTML = `<div class="pj-head" style="--pc:#8a8886"><div class="pj-head-top"><span class="pj-dot"></span><b>No project</b></div><small>${s.open} open · tasks not in any project</small></div>`;
  } else $('#pjHead').innerHTML = '';
}
let bdAdding = null;                 // project id whose "Add a card" box is open
const bdShowDone = new Set();        // columns showing their finished cards
function cardHTML(t){
  const steps = arr(t.steps), files = arr(t.files), links = arr(t.links);
  const labels = [];
  if(t.important) labels.push(`<i class="lb" style="background:#e2445c">Important</i>`);
  if(!t.done && t.due && isOver(t)) labels.push(`<i class="lb" style="background:#c9372c">Overdue</i>`);
  else if(!t.done && t.due && dayDiff(t.due) === 0) labels.push(`<i class="lb" style="background:#579bfc">Today</i>`);
  if(!t.done && t.priority === 'low') labels.push(`<i class="lb" style="background:#00a86b">Low</i>`);
  const meta = [];
  if(t.due && !t.done) meta.push(`<span class="${isOver(t) ? 'over' : ''}">${ICON.cal}${esc(Math.abs(dayDiff(t.due)) <= 1 ? dueText(t.due) : parseYmd(t.due).toLocaleDateString(undefined, {month:'short', day:'numeric'}))}</span>`);
  if(t.notes && String(t.notes).trim()) meta.push(`<span>${ICON.note}</span>`);
  if(files.length) meta.push(`<span>${ICON.clip}${files.length}</span>`);
  if(links.length) meta.push(`<span>${ICON.link}${links.length}</span>`);
  if(steps.length) meta.push(`<span class="${steps.every(x => x.done) ? 'all' : ''}">☑ ${steps.filter(x => x.done).length}/${steps.length}</span>`);
  return `<div class="tr-card ${t.done ? 'done' : ''}" data-open="${esc(t.id)}" ${t.done ? '' : `data-id="${esc(t.id)}"`} role="button" tabindex="0">
    ${labels.length ? `<div class="tr-labels">${labels.join('')}</div>` : ''}
    <div class="tr-title"><button class="tr-check ${t.done ? 'on' : ''}" data-cardcheck="${esc(t.id)}" aria-label="${t.done ? 'Mark as not completed' : 'Mark as completed'}">${ICON.check}</button><span>${esc(t.title || 'Untitled task')}</span></div>
    ${meta.length ? `<div class="tr-meta">${meta.join('')}</div>` : ''}
  </div>`;
}
function boardHTML(){
  const cols = sortedProjects();
  if(!cols.length) return `<div class="state"><strong>No projects yet</strong>Tap "+ New project" above.</div>`;
  return `<div class="tr-board">${cols.map(pj => {
    const list = [...tasks.values()].filter(t => t.projectId === pj.id && matches(t));
    const open = list.filter(t => !t.done).sort((a, b) => ord(a) - ord(b));
    const done = list.filter(t => t.done).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    const s = pjStats(pj.id), d = todayStats(pj.id);
    return `<section class="tr-col" data-col="${esc(pj.id)}" style="--pc:${esc(pj.color)}">
      <header class="tr-head" title="Drag to move this card">
        <button class="tr-name" data-pj="${esc(pj.id)}">${esc(pj.name)}</button>
        <span class="tr-count" title="${s.open} of ${s.total} left">${s.open}</span>
        <button class="tr-menu" data-colmenu="${esc(pj.id)}" aria-label="Card options">⋯</button>
      </header>
      <div class="tr-sub">${statusPill(pj.status)}${d.total ? `${todayBar(d)}<small title="Today: ${d.done} of ${d.total} done">${d.pct}%</small>` : ''}</div>
      ${s.total && !s.open ? `<button class="tr-finish" data-finish="${esc(pj.id)}">✓ Finish card</button>` : ''}
      <div class="tr-cards">
        ${open.map(cardHTML).join('')}
        ${done.length ? `<button class="tr-done" data-showdone="${esc(pj.id)}">${bdShowDone.has(pj.id) ? '▾' : '▸'} ${done.length} done</button>` : ''}
        ${bdShowDone.has(pj.id) ? done.map(cardHTML).join('') : ''}
      </div>
      ${bdAdding === pj.id
        ? `<form class="tr-addform" data-addform="${esc(pj.id)}"><textarea rows="2" placeholder="Type a task, then press Enter…" maxlength="300"></textarea><div><button class="btn" type="submit">Add task</button><button type="button" class="tr-x" data-addcancel aria-label="Cancel">${ICON.x}</button></div></form>`
        : `<button class="tr-add" data-addto="${esc(pj.id)}">+ Add a task</button>`}
    </section>`;
  }).join('')}
  <button class="tr-col tr-newcol" data-pj="new">+ Add a card</button>
  ${archived.size ? `<button class="tr-col tr-newcol tr-arch" data-pj="archived">Archived cards (${archived.size})</button>` : ''}</div>`;
}
async function newProject(){
  const name = (prompt('Project name') || '').trim();
  if(!name) return;
  const order = Math.max(0, ...[...projects.values()].map(p => p.order)) + 1000;
  const color = PJ_COLORS[projects.size % PJ_COLORS.length];
  const { data, error } = await sb.from('projects').insert({ user_id: user.id, name: name.slice(0, 80), color, order, status: 'working' }).select().single();
  if(error){ flash('Could not create the project'); return; }
  projects.set(data.id, data); setProject(data.id); flash('Project created');
}
async function updateProject(id, fields){
  const pj = projects.get(id); if(!pj) return;
  projects.set(id, { ...pj, ...fields }); render();
  const { error } = await sb.from('projects').update(fields).eq('id', id);
  if(error){ projects.set(id, pj); render(); flash('Could not save'); } else flash('Saved');
}
// Finish a card: mark it done and archive it (nothing is deleted).
async function finishProject(id){
  const pj = projects.get(id); if(!pj) return;
  const fields = { status: 'done', archived: true };
  projects.delete(id); archived.set(id, { ...pj, ...fields });
  if(curProject === id) setProject('board'); else render();
  ding();
  const { error } = await sb.from('projects').update(fields).eq('id', id);
  if(error){ archived.delete(id); projects.set(id, pj); render(); flash('Could not finish the card'); return; }
  showToast(`Finished "${pj.name}"`, 6000, () => { hideToast(); restoreProject(id, pj.status); });
}
async function restoreProject(id, status){
  const pj = archived.get(id); if(!pj) return;
  const order = Math.max(0, ...[...projects.values()].map(p => p.order)) + 1000;
  const fields = { archived: false, status: status || (pj.status === 'done' ? 'working' : pj.status), order };
  archived.delete(id); projects.set(id, { ...pj, ...fields }); render();
  const { error } = await sb.from('projects').update(fields).eq('id', id);
  if(error){ projects.delete(id); archived.set(id, pj); render(); flash('Could not restore the card'); return; }
  flash(`Restored "${pj.name}"`);
}
async function openArchived(){
  const list = [...archived.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if(!list.length){ flash('No archived cards'); return; }
  const id = await choose('Archived cards', list.map(pj => { const s = pjStats(pj.id); return { label: `${pj.name} · ${s.done}/${s.total} done`, value: pj.id }; }));
  if(!id) return;
  const pj = archived.get(id); if(!pj) return;
  const pick = await choose(pj.name, [{ label: 'Restore to the board', value: 'restore' }, { label: 'Delete card forever (keeps its tasks)', value: 'delete', danger: true }]);
  if(pick === 'restore') restoreProject(id);
  if(pick === 'delete'){
    archived.delete(id); render();
    const { error } = await sb.from('projects').delete().eq('id', id);
    if(error){ archived.set(id, pj); render(); flash('Could not delete'); } else flash('Card deleted');
  }
}
async function projectMenu(pid = curProject){
  const pj = projects.get(pid); if(!pj) return;
  const pick = await choose(pj.name, [
    { label: 'Finish & archive card', value: 'finish' },
    { label: 'Rename', value: 'rename' }, { label: 'Change status', value: 'status' },
    { label: 'Change colour', value: 'color' }, { label: 'Move left', value: 'left' }, { label: 'Move right', value: 'right' },
    { label: 'Delete project (keeps its tasks)', value: 'delete', danger: true },
  ]);
  if(pick === 'finish'){
    const s = pjStats(pj.id);
    if(s.open && !(await choose(`${s.open} task${s.open > 1 ? 's are' : ' is'} still open. Finish "${pj.name}" anyway?`, [{ label: 'Finish & archive', value: true }]))) return;
    finishProject(pj.id); return;
  }
  if(pick === 'rename'){ const n = (prompt('Project name', pj.name) || '').trim(); if(n) updateProject(pj.id, { name: n.slice(0, 80) }); }
  if(pick === 'status'){ const st = await choose('Status', Object.entries(PJ_STATUS).map(([v, [l]]) => ({ label: l, value: v }))); if(st) updateProject(pj.id, { status: st }); }
  if(pick === 'color'){
    const names = ['Green', 'Blue', 'Red', 'Orange', 'Purple', 'Pink', 'Sky', 'Dark green', 'Tangerine', 'Violet'];
    const c = await choose('Colour', PJ_COLORS.map((v, i) => ({ label: names[i], value: v })));
    if(c) updateProject(pj.id, { color: c });
  }
  if(pick === 'left' || pick === 'right'){
    const list = sortedProjects(), i = list.findIndex(p => p.id === pj.id), j = pick === 'left' ? i - 1 : i + 1;
    if(j < 0 || j >= list.length) return;
    const other = list[j];
    await updateProject(pj.id, { order: other.order }); await updateProject(other.id, { order: pj.order });
  }
  if(pick === 'delete'){
    const ok = await choose(`Delete "${pj.name}"? Its tasks stay in All tasks.`, [{ label: 'Delete project', value: true, danger: true }]);
    if(!ok) return;
    projects.delete(pj.id); if(curProject === pj.id) setProject('all'); else render();
    const { error } = await sb.from('projects').delete().eq('id', pj.id);
    if(error) flash('Could not delete'); else flash('Project deleted');
  }
}
$('#projects').addEventListener('click', e => {
  const b = e.target.closest('[data-pj]'); if(!b) return;
  if(Date.now() < suppressUntil) return;
  if(b.dataset.pj === 'new'){ newProject(); return; }
  if(b.dataset.pj === 'archived'){ openArchived(); return; }
  setProject(b.dataset.pj);
  b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
});
$('#pjHead').addEventListener('click', e => {
  if(e.target.closest('[data-pjact="menu"]')) projectMenu();
  if(e.target.closest('[data-pjact="finish"]')) finishProject(curProject);
});
function boardAdd(pid, title){
  createTask(newId(), {title, important:false, priority:'normal', done:false, notes:'', steps:[], links:[], files:[], created:Date.now(), completedAt:null, order: edgeOrder(1), projectId: pid});
}
$('#board').addEventListener('click', e => {
  if(Date.now() < suppressUntil) return;
  const fin = e.target.closest('[data-finish]');
  if(fin){ finishProject(fin.dataset.finish); return; }
  const menu = e.target.closest('[data-colmenu]');
  if(menu){ projectMenu(menu.dataset.colmenu); return; }
  if(e.target.closest('[data-pj="archived"]')){ openArchived(); return; }
  const chk = e.target.closest('[data-cardcheck]');
  if(chk){ e.stopPropagation(); toggleDone(chk.dataset.cardcheck, chk); return; }
  const add = e.target.closest('[data-addto]');
  if(add){ bdAdding = add.dataset.addto; $('#board').innerHTML = boardHTML(); const ta = $('#board .tr-addform textarea'); if(ta) ta.focus(); return; }
  if(e.target.closest('[data-addcancel]')){ bdAdding = null; $('#board').innerHTML = boardHTML(); return; }
  const sd = e.target.closest('[data-showdone]');
  if(sd){ const id = sd.dataset.showdone; bdShowDone.has(id) ? bdShowDone.delete(id) : bdShowDone.add(id); $('#board').innerHTML = boardHTML(); return; }
  if(e.target.closest('.tr-addform')) return;
  const o = e.target.closest('[data-open]');
  if(o){ selected = o.dataset.open; render(true); return; }
  const g = e.target.closest('[data-pj]');
  if(g){ if(g.dataset.pj === 'new') newProject(); else setProject(g.dataset.pj); }
});
$('#board').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.closest('[data-addform]'); if(!f) return;
  const ta = f.querySelector('textarea'), v = ta.value.trim();
  if(!v) return;
  ta.value = '';
  boardAdd(f.dataset.addform, v);
  $('#board').innerHTML = boardHTML();
  const again = $('#board .tr-addform textarea'); if(again) again.focus();   // keep adding, like Trello
});
$('#board').addEventListener('keydown', e => {
  if(e.target.matches('.tr-addform textarea') && e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); e.target.closest('form').requestSubmit(); }
  if(e.target.matches('.tr-addform textarea') && e.key === 'Escape'){ bdAdding = null; $('#board').innerHTML = boardHTML(); }
  if(e.target.classList.contains('tr-card') && e.key === 'Enter'){ selected = e.target.dataset.open; render(true); }
});
// ---------- board dragging ----------
// Tasks: drag up and down inside a card, into another card, or between a card and the General list.
// Cards: drag a card's header (or its tile in the strip at the top) left and right.
// Mouse: just drag. Touch: press and hold, then drag.
const orderBetween = (a, b) => a != null && b != null ? (a + b) / 2 : a != null ? a + 1000 : b != null ? b - 1000 : 1000;
function makeGhost(d){
  const r = d.row.getBoundingClientRect();
  const g = d.row.cloneNode(true);
  g.classList.add('kd-ghost'); g.classList.remove('selected', 'open');
  g.removeAttribute('data-id'); g.removeAttribute('data-col'); g.removeAttribute('data-pj');
  g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
  document.body.appendChild(g);
  d.ghost = g; d.offX = d.startX - r.left; d.offY = d.startY - r.top; d.w = r.width; d.h = r.height;
  moveGhost(d, d.startX, d.startY);
}
function moveGhost(d, x, y){ d.lastX = x; d.lastY = y; d.ghost.style.transform = `translate(${x - d.offX}px, ${y - d.offY}px)`; }
function startDragCommon(d){
  if(openSwipe){ openSwipe = null; document.querySelectorAll('.swipe.open').forEach(s => s.classList.remove('open')); }
  d.active = true;
  makeGhost(d);
  const ph = document.createElement('div');
  ph.className = d.hd ? 'kd-hph' : 'kd-ph';
  if(d.hd) ph.style.width = d.w + 'px'; else ph.style.height = d.h + 'px';
  d.row.parentElement.insertBefore(ph, d.row);
  d.row.style.display = 'none';
  d.ph = ph;
  d.from = { parent: ph.parentElement, next: d.row.nextElementSibling };
  document.body.classList.add('is-dragging');
  // Capture on the page itself: the dragged element is hidden and may move around.
  try { document.documentElement.setPointerCapture(d.pointerId); } catch(err){}
  if(d.type !== 'mouse' && navigator.vibrate){ try { navigator.vibrate(10); } catch(err){} }
  const tick = () => { if(drag !== d) return; autoScroll(d); d.raf = requestAnimationFrame(tick); };
  d.raf = requestAnimationFrame(tick);
}
function autoScroll(d){
  const x = d.lastX, y = d.lastY, E = 48, S = 14;
  let moved = false;
  const box = d.hd ? document.querySelector(d.hd.box) : document.querySelector('.tr-board');
  if(box){
    const r = box.getBoundingClientRect();
    if(y >= r.top && y <= r.bottom){
      if(x < r.left + E && box.scrollLeft > 0){ box.scrollLeft -= S; moved = true; }
      else if(x > r.right - E && box.scrollLeft < box.scrollWidth - box.clientWidth){ box.scrollLeft += S; moved = true; }
    }
  }
  if(!d.hd){
    const under = document.elementFromPoint(x, y);
    const cards = under && under.closest('.tr-cards');
    if(cards){
      const r = cards.getBoundingClientRect();
      if(y < r.top + 30 && cards.scrollTop > 0){ cards.scrollTop -= 8; moved = true; }
      else if(y > r.bottom - 30 && cards.scrollTop < cards.scrollHeight - cards.clientHeight){ cards.scrollTop += 8; moved = true; }
    }
    if(y < 60 && window.scrollY > 0){ window.scrollBy(0, -10); moved = true; }
    else if(y > innerHeight - 90){ window.scrollBy(0, 10); moved = true; }
  }
  if(moved) (d.hd ? hPlace : kdPlace)(d, x, y);
}
// Tasks
function kdPlace(d, x, y){
  const under = document.elementFromPoint(x, y);
  if(!under) return;
  document.querySelectorAll('.tr-col.over').forEach(c => c.classList.remove('over'));
  const col = under.closest('.tr-col[data-col]');
  let box = null, items = [], tail = null;
  if(col){
    col.classList.add('over');
    box = col.querySelector('.tr-cards');
    items = [...box.querySelectorAll('.tr-card[data-id]')];
    tail = box.querySelector('.tr-done');
  } else if(under.closest('#list') || under.closest('#genTitle') || under.closest('#addForm')){
    box = $('#list');
    items = [...box.querySelectorAll(':scope > .swipe')];
  }
  if(!box) return;
  items = items.filter(el => el !== d.row);
  const before = items.find(el => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
  if(before){ if(d.ph.nextElementSibling !== before) box.insertBefore(d.ph, before); }
  else if(items.length){ const last = items[items.length - 1]; if(last.nextElementSibling !== d.ph) last.after(d.ph); }
  else if(tail){ if(d.ph.nextElementSibling !== tail) box.insertBefore(d.ph, tail); }
  else if(d.ph.parentElement !== box || box.querySelector('.state')) { const st = box.querySelector('.state'); st ? st.before(d.ph) : box.appendChild(d.ph); }
}
function kdEnd(d){
  document.querySelectorAll('.tr-col.over').forEach(c => c.classList.remove('over'));
  const ph = d.ph, box = ph.parentElement;
  const col = box && box.closest('.tr-col[data-col]');
  const inList = box && box.id === 'list';
  const sib = (el, dir) => { let s = el[dir]; while(s && !(s.dataset && s.dataset.id && s !== d.row)) s = s[dir]; return s; };
  const prev = sib(ph, 'previousElementSibling'), next = sib(ph, 'nextElementSibling');
  const same = ph.parentElement === d.from.parent && (ph.nextElementSibling === d.row || ph.nextElementSibling === d.from.next);
  ph.remove(); d.ghost.remove(); d.row.style.display = '';
  if(!(col || inList) || same){ renderList(); return; }
  const id = d.row.dataset.id || d.row.dataset.open, t = tasks.get(id); if(!t){ renderList(); return; }
  const pid = col ? col.dataset.col : null;
  const a = prev && tasks.get(prev.dataset.id), b = next && tasks.get(next.dataset.id);
  const f = { order: orderBetween(a ? ord(a) : null, b ? ord(b) : null) };
  const curPid = t.projectId && projects.has(t.projectId) ? t.projectId : null;
  if(curPid !== pid) f.projectId = pid;
  patch(id, f);
  if('projectId' in f) flash('Moved to ' + (pid ? (projects.get(pid) || {}).name : 'General'));
}
// Cards (columns on the board, tiles in the top strip)
function hPlace(d, x){
  const box = d.ph.parentElement;
  const items = [...box.querySelectorAll(d.hd.item)].filter(el => el !== d.row && projects.has(el.dataset.col || el.dataset.pj));
  const before = items.find(el => { const r = el.getBoundingClientRect(); return x < r.left + r.width / 2; });
  if(before){ if(d.ph.nextElementSibling !== before) box.insertBefore(d.ph, before); }
  else if(items.length){ const last = items[items.length - 1]; if(last.nextElementSibling !== d.ph) last.after(d.ph); }
}
function hEnd(d){
  const ph = d.ph, key = el => el && (el.dataset.col || el.dataset.pj);
  const isCard = el => el && el !== d.row && projects.has(key(el)) && el.matches(d.hd.item);
  let p = ph.previousElementSibling; while(p && !isCard(p)) p = p.previousElementSibling;
  let n = ph.nextElementSibling; while(n && !isCard(n)) n = n.nextElementSibling;
  const same = ph.nextElementSibling === d.row || ph.nextElementSibling === d.from.next;
  ph.remove(); d.ghost.remove(); d.row.style.display = '';
  if(same){ renderList(); return; }
  const id = key(d.row), a = projects.get(key(p)), b = projects.get(key(n));
  updateProject(id, { order: orderBetween(a ? a.order : null, b ? b.order : null) });
}
function boardDown(e, hdFor){
  if(e.pointerType === 'mouse' && e.button !== 0) return;
  if(!canWrite || query) return;
  if(e.target.closest('textarea, input, form, [data-cardcheck], [data-colmenu], [data-finish], [data-addto], [data-showdone]')) return;
  let row = null, hd = null;
  if(hdFor === 'strip'){
    row = e.target.closest('.pj-card[data-pj]');
    if(!row || !projects.has(row.dataset.pj)) return;
    hd = { box: '#projects', item: '.pj-card[data-pj]' };
  } else {
    row = e.target.closest('.tr-card[data-id]');
    if(!row){
      const head = e.target.closest('.tr-head'); if(!head) return;
      row = head.closest('.tr-col[data-col]'); if(!row) return;
      hd = { box: '.tr-board', item: '.tr-col[data-col]' };
    }
  }
  const d = { row, hd, noSwipe: true, canDrag: true, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, type: e.pointerType, active: false, swiping: false };
  drag = d;
  if(e.pointerType !== 'mouse') d.timer = setTimeout(() => { if(drag === d && !d.active) beginDrag(d); }, 350);
}
$('#board').addEventListener('pointerdown', e => boardDown(e, 'board'));
$('#projects').addEventListener('pointerdown', e => boardDown(e, 'strip'));
// Stop the long-press menu on cards so press-and-hold can start a drag.
['#board', '#projects'].forEach(s => $(s).addEventListener('contextmenu', e => { if(e.target.closest('.tr-card, .tr-head, .pj-card')) e.preventDefault(); }));

// ---------- live data from Supabase ----------
let channel = null, needRefetch = false, loaded = false, openTaskId = new URLSearchParams(location.search).get('task');
async function refetch(){
  if(!user) return;
  if(inflightTotal){ needRefetch = true; return; }
  const [{ data, error }, pjRes] = await Promise.all([sb.from('tasks').select('*'), sb.from('projects').select('*')]);
  if(!pjRes.error){
    projects = new Map(pjRes.data.filter(p => !p.archived).map(p => [p.id, p]));
    archived = new Map(pjRes.data.filter(p => p.archived).map(p => [p.id, p]));
    if(!projects.has(curProject) && !['all','board','none'].includes(curProject)) curProject = 'all';
  }
  if(error){ setStatus("Can't reach your saved tasks right now. They'll appear when the connection is back."); return; }
  if(inflightTotal){ needRefetch = true; return; }
  const next = new Map();
  data.forEach(r => next.set(r.id, fromRow(r)));
  if(pendingDelete) next.delete(pendingDelete.id);
  tasks = next; loaded = true; setStatus('');
  if(openTaskId && tasks.has(openTaskId)){ selected = openTaskId; openTaskId = null; history.replaceState(null, '', '/'); render(true); return; }
  if(selected && !tasks.has(selected)) selected = null;
  render();
}
function onChange(payload){
  if(payload.eventType === 'DELETE'){
    const id = payload.old && payload.old.id; if(!id || inflight.has(id)) return;
    if(!tasks.has(id)) return;
    tasks.delete(id); if(selected === id) selected = null; render(); return;
  }
  const r = payload.new; if(!r || !r.id) return;
  if(inflight.has(r.id)) return;          // our own write is still going; its final echo will follow
  if(pendingDelete && pendingDelete.id === r.id) return;
  tasks.set(r.id, fromRow(r));
  render();
}
function subscribe(){
  if(channel) sb.removeChannel(channel);
  channel = sb.channel('tasks-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, p => {
      const id = (p.old && p.old.id) || (p.new && p.new.id);
      if(p.eventType === 'DELETE'){ projects.delete(id); archived.delete(id); }
      else if(p.new.archived){ projects.delete(id); archived.set(id, p.new); }
      else { archived.delete(id); projects.set(id, p.new); }
      if(!projects.has(curProject) && !['all','board','none'].includes(curProject)) curProject = 'all';
      render();
    })
    .subscribe(status => {
      if(status === 'SUBSCRIBED') refetch();
      if(status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setTimeout(() => { if(user) subscribe(); }, 4000);
    });
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && user){ refetch(); if(settings && settings.weather_enabled) refreshLocation(false); $('#today').textContent = new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}); } });
window.addEventListener('online', () => { if(user) refetch(); });

function startData(){
  $('#list').innerHTML = `<div class="state"><strong>Loading your tasks…</strong></div>`;
  refetch();
  subscribe();
  setTimeout(()=>{ if(!loaded) setStatus("Can't reach your saved tasks yet. They'll appear when the connection is back."); }, 10000);
}

// A notification can ask the app to open another app (fallback when the system can't open it directly).
{
  const go = new URLSearchParams(location.search).get('go');
  if(go && /^https:\/\/maps\.apple\.com\//.test(go)){ history.replaceState(null, '', '/'); location.href = go; }
}

// ---------- no zooming (iPhone ignores user-scalable=no, so block pinch here too) ----------
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if(e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });

// ---------- tabs ----------
const cal = initCalendar({ sb, $, esc, flash, info: (m) => info(m), getUser: () => user });
const moodTab = initMood({ sb, $, esc, flash, getUser: () => user });
const levelUi = initLevel({ sb, $, esc, flash, getUser: () => user });
let openEventId = new URLSearchParams(location.search).get('event');
let openMoodDay = new URLSearchParams(location.search).get('mood');
let tab = localStorage.getItem('tab') || 'tasks';
if(openEventId) tab = 'cal';
if(openMoodDay) tab = 'mood';
function applyTab(){
  $('#app').hidden = tab !== 'tasks';
  $('#calView').hidden = tab !== 'cal';
  $('#moodView').hidden = tab !== 'mood';
  document.querySelectorAll('#tabbar [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if(tab === 'cal') cal.show(); else cal.hide();
  if(tab === 'mood') moodTab.show(); else moodTab.hide();
}
function setTab(t){ tab = t; try{ localStorage.setItem('tab', t); }catch(e){} if(user) applyTab(); }
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if(b) setTab(b.dataset.tab); });

// ---------- sign in (email + password; works inside the home screen app) ----------
let signUpMode = false, recovering = false;
const authErr = m => { $('#authErr').textContent = m || ''; $('#authErr').hidden = !m; };
const authOk = m => { $('#authOk').textContent = m || ''; $('#authOk').hidden = !m; };
function setMode(up){
  signUpMode = up;
  $('#loginMsg').textContent = up ? 'Create your account. Pick a password you will remember.' : 'Sign in to see your tasks.';
  $('#loginBtn').textContent = up ? 'Create account' : 'Sign in';
  $('#modeBtn').textContent = up ? 'Already have an account? Sign in' : 'First time here? Create your account';
  $('#password').setAttribute('autocomplete', up ? 'new-password' : 'current-password');
  $('#password').placeholder = up ? 'Password (8+ characters)' : 'Password';
  if(up) $('#password').setAttribute('minlength', '8'); else $('#password').removeAttribute('minlength');
  $('#forgotBtn').hidden = up;
  authErr(''); authOk('');
}
$('#modeBtn').addEventListener('click', () => setMode(!signUpMode));
function niceAuthError(error){
  const m = (error && error.message) || '';
  if(/invalid login/i.test(m)) return 'Wrong email or password.';
  if(/not confirmed/i.test(m)) return 'Open the email we sent you and tap "Confirm email address" first, then sign in here.';
  if(/closed|not allowed|signups|database error/i.test(m)) return 'This list belongs to someone else.';
  if(/rate|seconds|too many/i.test(m)) return 'Too many tries. Please wait a few minutes.';
  if(/password/i.test(m)) return 'Use a password with at least 8 characters.';
  return m || 'Something went wrong. Try again.';
}
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); authErr(''); authOk('');
  const email = $('#email').value.trim(), password = $('#password').value;
  if(!email || !password) return;
  const btn = $('#loginBtn'); const label = btn.textContent;
  btn.disabled = true; btn.textContent = signUpMode ? 'Creating…' : 'Signing in…';
  let res;
  if(signUpMode) res = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
  else res = await sb.auth.signInWithPassword({ email, password });
  btn.disabled = false; btn.textContent = label;
  if(res.error){ authErr(niceAuthError(res.error)); return; }
  if(signUpMode && !res.data.session){
    setMode(false);
    authOk('Almost done. Open the email from Supabase and tap "Confirm email address". Then come back here and tap Sign in.');
  }
});
$('#forgotBtn').addEventListener('click', async () => {
  authErr(''); authOk('');
  const email = $('#email').value.trim();
  if(!email){ authErr('Type your email first, then tap "Forgot password?" again.'); return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
  if(error){ authErr(niceAuthError(error)); return; }
  authOk('We sent you an email. Tap the link in it to choose a new password, then sign in here with it.');
});
$('#newPassForm').addEventListener('submit', async e => {
  e.preventDefault(); authErr('');
  const { error } = await sb.auth.updateUser({ password: $('#newPass').value });
  if(error){ authErr(niceAuthError(error)); return; }
  recovering = false; $('#newPassForm').hidden = true; $('#loginForm').hidden = false;
  flash('Password saved');
  showSignedIn((await sb.auth.getUser()).data.user);
});
$('#signOutBtn').addEventListener('click', async () => {
  if(!confirm('Sign out of your tasks?')) return;
  await sb.auth.signOut();
});

const notes = initNotes({ sb, $, esc });
let layout = null;               // 'board' or 'notes', from user_settings.layout
async function layoutFor(u){
  const key = 'layout:' + u.id;
  const { data, error } = await sb.from('user_settings').select('layout').eq('user_id', u.id).maybeSingle();
  if(!error){ const l = (data && data.layout) || 'board'; try { localStorage.setItem(key, l); } catch(e){} return l; }
  try { return localStorage.getItem(key) || 'board'; } catch(e){ return 'board'; }
}
async function showSignedIn(u){
  if(u && (!user || user.id !== u.id)){
    // Pick the layout before showing anything, so nobody sees the other layout flash up.
    $('#auth').hidden = true;
    layout = await layoutFor(u);
  }
  if(u && layout === 'notes' && !recovering){
    const was = user && user.id;
    user = u;
    ['#app', '#calView', '#moodView', '#tabbar'].forEach(s => $(s).hidden = true);
    if(was !== u.id) notes.start(u);
    return;
  }
  if(!u && layout === 'notes'){ notes.stop(); layout = null; }
  const was = user && user.id;
  user = u;
  if(recovering){ $('#auth').hidden = false; $('#app').hidden = true; $('#calView').hidden = true; $('#moodView').hidden = true; $('#tabbar').hidden = true; return; }
  $('#auth').hidden = !!u; $('#tabbar').hidden = !u;
  if(u) applyTab(); else { $('#app').hidden = true; $('#calView').hidden = true; $('#moodView').hidden = true; }
  if(u && was !== u.id){ startData(); refreshBell(); loadSettings(); cal.start(); moodTab.start(); levelUi.start(); if(openMoodDay){ setTab('mood'); moodTab.open(openMoodDay); openMoodDay = null; history.replaceState(null, '', '/'); } if(openEventId){ setTab('cal'); cal.openEvent(openEventId); openEventId = null; history.replaceState(null, '', '/'); } }
  if(!u){
    if(channel){ sb.removeChannel(channel); channel = null; }
    cal.stop(); moodTab.stop(); levelUi.stop();
    tasks = new Map(); selected = null; loaded = false;
    $('#loginForm').hidden = false; $('#newPassForm').hidden = true; $('#password').value = '';
  }
}
sb.auth.onAuthStateChange((event, session) => {
  if(event === 'PASSWORD_RECOVERY'){
    recovering = true;
    setTimeout(() => { $('#auth').hidden = false; $('#app').hidden = true; $('#loginForm').hidden = true; $('#newPassForm').hidden = false; }, 0);
    return;
  }
  if(event === 'TOKEN_REFRESHED' && channel) sb.realtime.setAuth(session.access_token);
  // run outside the auth callback to avoid blocking supabase-js
  setTimeout(() => showSignedIn(session ? session.user : null), 0);
});

// ---------- morning weather ----------
let settings = null;
const localDate = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hourLabel = h => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, {hour:'numeric'});
function setSun(){
  const on = !!(settings && settings.weather_enabled);
  const b = $('#sunBtn');
  b.innerHTML = on ? ICON.sunOn : ICON.sun;
  b.classList.toggle('on', on);
  b.setAttribute('aria-label', on ? `Morning weather is on (${hourLabel(settings.weather_hour)}${settings.place ? ', ' + settings.place : ''})` : 'Turn on morning weather');
}
async function loadSettings(){
  const { data } = await sb.from('user_settings').select('*').maybeSingle();
  settings = data; setSun();
  if(settings && settings.weather_enabled) refreshLocation(false);
}
function position(){
  return new Promise((resolve, reject) => {
    if(!navigator.geolocation) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 20000, maximumAge: 30 * 60000 });
  });
}
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };
async function placeName(lat, lon){
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
    const j = await r.json();
    return j.city || j.locality || j.principalSubdivision || '';
  } catch(err){ return ''; }
}
// Keep the saved location current. Without `ask`, only runs when location is already allowed.
async function refreshLocation(ask, extra = {}){
  if(!ask){
    try { const p = navigator.permissions && await navigator.permissions.query({ name: 'geolocation' }); if(!p || p.state !== 'granted') return; } catch(err){ return; }
  }
  const pos = await position();
  const lat = Math.round(pos.coords.latitude * 100) / 100, lon = Math.round(pos.coords.longitude * 100) / 100; // about 1 km
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto';
  const moved = !settings || settings.lat == null || km(settings.lat, settings.lon, lat, lon) > 3 || settings.tz !== tz || !settings.place;
  if(!moved && !Object.keys(extra).length) return;
  const place = moved ? await placeName(lat, lon) : settings.place;
  const row = { user_id: user.id, lat, lon, place, tz, location_updated_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...extra };
  const { data, error } = await sb.from('user_settings').upsert(row).select().single();
  if(error) throw error;
  settings = data; setSun();
}
function choose(question, options){
  return new Promise(resolve => {
    const el = $('#calChoice');
    el.innerHTML = `<div class="ch-card"><p>${esc(question)}</p>${options.map((o, i) => `<button data-i="${i}" class="${o.danger ? 'danger' : ''}">${esc(o.label)}</button>`).join('')}<button data-i="-1" class="cancel">Cancel</button></div>`;
    el.hidden = false;
    el.onclick = e => {
      const b = e.target.closest('[data-i]'); if(!b && e.target !== el) return;
      const i = b ? +b.dataset.i : -1;
      el.hidden = true; el.innerHTML = '';
      resolve(i >= 0 ? options[i].value : null);
    };
  });
}
async function sendWeatherNow(){
  const { data, error } = await sb.functions.invoke('send-reminders', { body: { weather: true } });
  if(error || !data) { flash('Could not get the weather right now'); return; }
  if(!data.sent) info(`${data.title}\n${data.body}`, 12000); else flash("Sent today's weather");
}
$('#sunBtn').addEventListener('click', async () => {
  if(!settings || !settings.weather_enabled){
    try {
      const hr = (settings && settings.weather_hour) || 7, now = new Date();
      // We send today's forecast right away, so skip today's scheduled one if its time has already come.
      await refreshLocation(true, { weather_enabled: true, weather_hour: hr, weather_sent_on: now.getHours() >= hr ? localDate(now) : null });
      flash(`Morning weather on: ${hourLabel(settings.weather_hour)}${settings.place ? ' for ' + settings.place : ''}`);
      if(pushOn) sendWeatherNow();
      else info(`Morning weather is on for ${hourLabel(settings.weather_hour)}. Tap the bell too, so the notification can reach you.`);
    } catch(err){
      console.error(err);
      info(err && err.code === 1
        ? 'Location is blocked. On iPhone: Settings > Privacy & Security > Location Services > Safari Websites > While Using the App. Then tap the sun again.'
        : 'Could not get your location. Try again in a moment.');
    }
    return;
  }
  const pick = await choose(`Morning weather at ${hourLabel(settings.weather_hour)}${settings.place ? ' for ' + settings.place : ''}`, [
    { label: "Send today's weather now", value: 'now' },
    { label: 'Update my location', value: 'loc' },
    { label: 'Change the time', value: 'time' },
    { label: 'Turn off morning weather', value: 'off', danger: true },
  ]);
  if(pick === 'now') sendWeatherNow();
  if(pick === 'loc'){ try { if(settings) settings.place = null; await refreshLocation(true, {}); flash('Location: ' + (settings.place || 'updated')); } catch(err){ flash('Could not get your location'); } }
  if(pick === 'time'){
    const h = await choose('Send the weather at', [5, 6, 7, 8, 9, 10].map(h => ({ label: hourLabel(h), value: h })));
    if(h != null){ const { data } = await sb.from('user_settings').update({ weather_hour: h, weather_sent_on: new Date().getHours() >= h ? localDate(new Date()) : null }).eq('user_id', user.id).select().single(); if(data){ settings = data; setSun(); flash('Weather at ' + hourLabel(h)); } }
  }
  if(pick === 'off'){ const { data } = await sb.from('user_settings').update({ weather_enabled: false }).eq('user_id', user.id).select().single(); if(data){ settings = data; setSun(); flash('Morning weather off'); } }
});

// ---------- push notifications ----------
let pushOn = false;
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64ToBytes(b64){
  const s = (b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(s); return Uint8Array.from(raw, c => c.charCodeAt(0));
}
function setBell(on){
  pushOn = on;
  const b = $('#bellBtn');
  b.innerHTML = on ? ICON.bellOn : ICON.bell;
  b.classList.toggle('on', on);
  b.setAttribute('aria-label', on ? 'Notifications are on. Send a test' : 'Turn on notifications');
}
async function refreshBell(){
  setBell(false);
  if(!pushSupported || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if(sub){ await saveSub(sub); setBell(true); }
  } catch(err){}
}
async function saveSub(sub){
  const j = sub.toJSON();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto';
  const { error } = await sb.from('push_subscriptions').upsert({ user_id: user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, tz }, { onConflict: 'endpoint' });
  if(error) throw error;
}
function info(msg, ms = 9000){ showToast(msg, ms, null); }
$('#bellBtn').addEventListener('click', async () => {
  if(!pushSupported){
    info(isIOS && !standalone
      ? 'First add this app to your Home Screen: tap Share, then "Add to Home Screen". Open it from there and tap the bell again.'
      : 'This browser cannot show notifications.');
    return;
  }
  try {
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if(perm !== 'granted'){ info(isIOS ? 'Notifications are blocked. Turn them on in Settings > Notifications > Tasks.' : 'Notifications are blocked for this site in your browser settings.'); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
    await saveSub(sub);
    setBell(true);
    const { data, error } = await sb.functions.invoke('send-reminders', { body: { test: true } });
    if(error || !data || !data.sent) flash('Notifications are on');
    else flash('Notifications are on. Sent a test.');
  } catch(err){
    console.error(err);
    info('Could not turn on notifications. Try again in a moment.');
  }
});

// Open a task when a notification is tapped.
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('message', e => {
    if(e.data && e.data.mood){ setTab('mood'); moodTab.open(e.data.mood); return; }
    if(e.data && e.data.event){ setTab('cal'); cal.openEvent(e.data.event); return; }
    const id = e.data && e.data.task;
    if(id && tasks.has(id)){ selected = id; render(true); }
    else if(id){ openTaskId = id; refetch(); }
  });
}
