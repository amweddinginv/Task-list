// "Notes" layout: an iPhone Notes-style checklist app (light mode).
// Lists are rows in public.projects and items are rows in public.tasks, owned by the signed-in user.
export function initNotes({ sb, $, esc }) {
  const Y = '#E8B43A';
  const I = {
    back: '<svg viewBox="0 0 12 20" width="12" height="20"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    more: '<svg viewBox="0 0 28 28" width="28" height="28"><circle cx="14" cy="14" r="12.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8.6" cy="14" r="1.7" fill="currentColor"/><circle cx="14" cy="14" r="1.7" fill="currentColor"/><circle cx="19.4" cy="14" r="1.7" fill="currentColor"/></svg>',
    compose: '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5H7.5A3.5 3.5 0 004 8.5v12A3.5 3.5 0 007.5 24h12a3.5 3.5 0 003.5-3.5V15"/><path d="M21.6 3.6a2.1 2.1 0 013 3L14.2 17l-4 1 1-4z"/></svg>',
    checklist: '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="8" r="2.8"/><path d="M5.2 8l1 1 1.8-2"/><circle cx="6.5" cy="19" r="2.8"/><path d="M13 8h11M13 19h11"/></svg>',
    search: '<svg viewBox="0 0 16 16" width="16" height="16"><circle cx="6.8" cy="6.8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.6 10.6L14.5 14.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    mic: '<svg viewBox="0 0 16 20" width="13" height="17"><rect x="4.5" y="1" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M2 9.5a6 6 0 0012 0M8 15.5V19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    trash: '<svg viewBox="0 0 20 22" width="20" height="22" fill="currentColor"><path d="M7 1.5h6a1 1 0 011 1V4h4.2a.8.8 0 010 1.6H17l-1 13.4a2 2 0 01-2 1.8H6a2 2 0 01-2-1.8L3 5.6H1.8a.8.8 0 010-1.6H6V2.5a1 1 0 011-1zm1 2.5h4V3.2H8z"/></svg>',
    tick: '<svg viewBox="0 0 14 14" width="13" height="13"><path d="M3 7.3l2.6 2.6L11 4.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  let user = null, lists = new Map(), items = new Map(), loaded = false, channel = null;
  let screen = 'lists', openId = null, query = '';
  let undo = null;               // { list, items, timer }
  const timers = new Map(), queues = new Map();
  const root = () => $('#notesView');

  // ---------- helpers ----------
  const newTaskId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const itemsOf = id => [...items.values()].filter(t => t.project_id === id);
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created ?? 0) - (b.created ?? 0);
  const sortedItems = id => { const all = itemsOf(id); return [...all.filter(t => !t.done).sort(byOrder), ...all.filter(t => t.done).sort(byOrder)]; };
  const edited = l => Math.max(+new Date(l.updated_at || l.created_at || 0), ...itemsOf(l.id).map(t => +new Date(t.updated_at || 0)));
  const nextOrder = id => Math.max(0, ...itemsOf(id).map(t => t.order ?? 0)) + 1000;
  function shortDate(ms) {
    const d = new Date(ms), now = new Date(), day = 86400000;
    const d0 = new Date(d); d0.setHours(0, 0, 0, 0); const n0 = new Date(now); n0.setHours(0, 0, 0, 0);
    const diff = Math.round((n0 - d0) / day);
    if (diff === 0) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
    return d.toLocaleDateString(undefined, { year: '2-digit', month: 'numeric', day: 'numeric' });
  }
  function section(ms) {
    const d = new Date(ms), n = new Date(); n.setHours(0, 0, 0, 0);
    const diff = (n - new Date(d).setHours(0, 0, 0, 0)) / 86400000;
    if (diff <= 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff < 7) return 'Previous 7 Days';
    if (diff < 30) return 'Previous 30 Days';
    return d.getFullYear() === new Date().getFullYear() ? d.toLocaleDateString(undefined, { month: 'long' }) : String(d.getFullYear());
  }
  function preview(l) {
    const open = sortedItems(l.id).filter(t => !t.done && t.title.trim()).map(t => t.title.trim());
    if (open.length) return open.join(', ');
    return itemsOf(l.id).length ? 'All done' : 'No additional text';
  }
  // One write at a time per row, so edits land in order.
  function write(key, fn) {
    const next = (queues.get(key) || Promise.resolve()).then(fn).then(r => { if (r && r.error) throw r.error; }).catch(err => { console.error(err); toast("Couldn't save. Check your connection."); });
    queues.set(key, next);
    return next;
  }
  function later(key, ms, fn) { clearTimeout(timers.get(key)); timers.set(key, setTimeout(() => { timers.delete(key); fn(); }, ms)); }
  function flushAll() { for (const [k, t] of timers) { clearTimeout(t); timers.delete(k); const f = pendingFns.get(k); if (f) f(); } }
  const pendingFns = new Map();
  function debounced(key, ms, fn) { pendingFns.set(key, fn); later(key, ms, () => { pendingFns.delete(key); fn(); }); }

  // ---------- data ----------
  async function load() {
    const [pl, it] = await Promise.all([
      sb.from('projects').select('*').eq('archived', false),
      sb.from('tasks').select('id,title,done,completed_at,order,created,project_id,updated_at'),
    ]);
    if (pl.error || it.error) { root().innerHTML = `<div class="nt-empty">Can't reach your lists right now.</div>`; return; }
    lists = new Map(pl.data.map(l => [l.id, l]));
    items = new Map(it.data.filter(t => t.project_id).map(t => [t.id, t]));
    loaded = true;
    if (openId && !lists.has(openId)) { openId = null; screen = 'lists'; }
    render();
  }
  function subscribe() {
    if (channel) sb.removeChannel(channel);
    channel = sb.channel('notes-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, p => {
        if (p.eventType === 'DELETE') lists.delete(p.old.id);
        else if (!p.new.archived && !(undo && undo.list.id === p.new.id)) lists.set(p.new.id, { ...(lists.get(p.new.id) || {}), ...p.new, name: timers.has('l' + p.new.id) ? lists.get(p.new.id).name : p.new.name });
        softRender();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, p => {
        if (p.eventType === 'DELETE') { items.delete(p.old.id); softRender(); return; }
        const r = p.new; if (!r.project_id) return;
        if (timers.has('t' + r.id)) return; // the user is still typing in this item
        items.set(r.id, { ...(items.get(r.id) || {}), ...r });
        softRender();
      })
      .subscribe(s => { if (s === 'SUBSCRIBED' && loaded) load(); });
  }
  // Re-render without stealing focus from what's being typed.
  function softRender() {
    const a = document.activeElement;
    if (a && root().contains(a) && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT')) {
      if (screen === 'lists') { renderListRows(); }
      return;
    }
    render();
  }

  // ---------- lists screen ----------
  function render() {
    const r = root(); if (!r || r.hidden) return;
    if (!loaded) { r.innerHTML = '<div class="nt-empty">Loading…</div>'; return; }
    if (screen === 'note' && lists.has(openId)) return renderNote();
    screen = 'lists';
    r.innerHTML = `
      <div class="nt-page nt-lists">
        <header class="nt-nav"><span></span><button class="nt-icon" data-n="menu" aria-label="More">${I.more}</button></header>
        <h1 class="nt-large">Lists</h1>
        <label class="nt-search">${I.search}<input id="ntSearch" type="search" placeholder="Search" value="${esc(query)}" autocomplete="off" enterkeyhint="search">${I.mic}</label>
        <div id="ntRows"></div>
        <div class="nt-toolbar"><span></span><span class="nt-count" id="ntCount"></span><button class="nt-icon nt-yellow" data-n="new" aria-label="New list">${I.compose}</button></div>
      </div>`;
    renderListRows();
  }
  function renderListRows() {
    const box = $('#ntRows'); if (!box) return;
    const q = query.trim().toLowerCase();
    const all = [...lists.values()].filter(l => !(undo && undo.list.id === l.id))
      .filter(l => !q || (l.name || '').toLowerCase().includes(q) || itemsOf(l.id).some(t => (t.title || '').toLowerCase().includes(q)))
      .sort((a, b) => edited(b) - edited(a));
    $('#ntCount').textContent = `${lists.size - (undo ? 1 : 0)} ${lists.size - (undo ? 1 : 0) === 1 ? 'List' : 'Lists'}`;
    if (!all.length) {
      box.innerHTML = q ? `<div class="nt-empty">No Results</div>` : `<div class="nt-empty">No Lists<small>Tap ${I.compose} to make one.</small></div>`;
      return;
    }
    const groups = [];
    all.forEach(l => { const s = section(edited(l)); const g = groups.find(x => x.s === s); g ? g.l.push(l) : groups.push({ s, l: [l] }); });
    box.innerHTML = groups.map(g => `
      <h2 class="nt-sec">${esc(g.s)}</h2>
      <div class="nt-group">${g.l.map(l => `
        <div class="nt-swipe" data-row="${esc(l.id)}">
          <button class="nt-del" data-n="del" data-id="${esc(l.id)}" aria-label="Delete">${I.trash}</button>
          <div class="nt-row" data-open="${esc(l.id)}" role="button" tabindex="0">
            <b>${esc(l.name.trim() || 'New List')}</b>
            <span><time>${esc(shortDate(edited(l)))}</time>${esc(preview(l))}</span>
          </div>
        </div>`).join('')}</div>`).join('');
  }

  // ---------- note (one list) ----------
  function renderNote() {
    const l = lists.get(openId);
    const its = sortedItems(openId);
    root().innerHTML = `
      <div class="nt-page nt-note">
        <header class="nt-nav nt-nav-note">
          <button class="nt-back" data-n="back">${I.back}<span>Lists</span></button>
          <span class="nt-nav-right"><button class="nt-done" data-n="done" hidden>Done</button><button class="nt-icon" data-n="notemenu" aria-label="More">${I.more}</button></span>
        </header>
        <div class="nt-scroll">
          <p class="nt-date">${esc(new Date(edited(l)).toLocaleString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }))} at ${esc(new Date(edited(l)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))}</p>
          <textarea class="nt-title" id="ntTitle" rows="1" placeholder="Title" maxlength="120" enterkeyhint="next">${esc(l.name)}</textarea>
          <div class="nt-items" id="ntItems">${its.map(itemHTML).join('')}</div>
          <div class="nt-tail" data-n="tail"></div>
        </div>
        <div class="nt-toolbar"><button class="nt-icon nt-yellow" data-n="additem" aria-label="Add item">${I.checklist}</button><span></span><button class="nt-icon nt-yellow" data-n="new" aria-label="New list">${I.compose}</button></div>
      </div>`;
    root().querySelectorAll('textarea').forEach(autosize);
  }
  const itemHTML = t => `
    <div class="nt-item ${t.done ? 'on' : ''}" data-item="${esc(t.id)}">
      <button class="nt-circle" data-n="tick" aria-label="${t.done ? 'Untick' : 'Tick'}">${I.tick}</button>
      <textarea rows="1" maxlength="300" enterkeyhint="next" aria-label="Item">${esc(t.title)}</textarea>
    </div>`;
  function autosize(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }

  function openList(id) { flushAll(); openId = id; screen = 'note'; render(); window.scrollTo(0, 0); }
  async function closeList() {
    flushAll();
    const l = lists.get(openId), id = openId;
    openId = null; screen = 'lists'; render();
    // Like Notes: an untouched new list is thrown away.
    if (l && !l.name.trim() && !itemsOf(id).some(t => t.title.trim())) removeList(id, false);
  }
  async function newList() {
    flushAll();
    if (screen === 'note' && openId) { const l = lists.get(openId); if (l && !l.name.trim() && !itemsOf(openId).some(t => t.title.trim())) { $('#ntTitle').focus(); return; } }
    const row = { id: crypto.randomUUID(), user_id: user.id, name: '', color: Y, status: 'working', order: Date.now(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    lists.set(row.id, row);
    openList(row.id);
    $('#ntTitle').focus();
    const { id, user_id, name, color, status, order } = row;
    write('l' + row.id, () => sb.from('projects').insert({ id, user_id, name, color, status, order }));
  }
  function addItem(afterId, text = '') {
    const its = sortedItems(openId).filter(t => !t.done);
    let order;
    if (afterId) {
      const i = its.findIndex(t => t.id === afterId), a = its[i], b = its[i + 1];
      order = a ? (b ? (a.order + b.order) / 2 : a.order + 1000) : nextOrder(openId);
    } else order = nextOrder(openId);
    const t = { id: newTaskId(), user_id: user.id, title: text, done: false, completed_at: null, order, created: Date.now(), project_id: openId, updated_at: new Date().toISOString() };
    items.set(t.id, t);
    const html = itemHTML(t);
    const after = afterId && root().querySelector(`[data-item="${afterId}"]`);
    const box = $('#ntItems');
    if (after) after.insertAdjacentHTML('afterend', html);
    else { const firstDone = box.querySelector('.nt-item.on'); firstDone ? firstDone.insertAdjacentHTML('beforebegin', html) : box.insertAdjacentHTML('beforeend', html); }
    const el = root().querySelector(`[data-item="${t.id}"] textarea`);
    el.focus();
    write('t' + t.id, () => sb.from('tasks').insert({ id: t.id, user_id: user.id, title: t.title, done: false, order: t.order, created: t.created, project_id: t.project_id, important: false, priority: 'normal' }));
    return el;
  }
  function deleteItem(id) {
    items.delete(id); clearTimeout(timers.get('t' + id)); timers.delete('t' + id); pendingFns.delete('t' + id);
    write('t' + id, () => sb.from('tasks').delete().eq('id', id));
  }
  function toggle(id) {
    const t = items.get(id); if (!t) return;
    const done = !t.done;
    Object.assign(t, { done, completed_at: done ? Date.now() : null, updated_at: new Date().toISOString() });
    const row = root().querySelector(`[data-item="${id}"]`);
    if (row) row.classList.toggle('on', done);
    write('t' + id, () => sb.from('tasks').update({ done, completed_at: t.completed_at }).eq('id', id));
    // "Move checked items to bottom", after a short beat so the tick is visible.
    setTimeout(() => { if (screen === 'note' && !isTyping()) reorderItems(); }, 450);
  }
  function reorderItems() {
    const box = $('#ntItems'); if (!box) return;
    const els = new Map([...box.querySelectorAll('[data-item]')].map(e => [e.dataset.item, e]));
    const first = new Map([...els].map(([k, e]) => [k, e.getBoundingClientRect().top]));
    sortedItems(openId).forEach(t => { const e = els.get(t.id); if (e) box.appendChild(e); });
    els.forEach((e, k) => { const dy = first.get(k) - e.getBoundingClientRect().top; if (dy) { e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); } });
  }
  const isTyping = () => { const a = document.activeElement; return a && a.tagName === 'TEXTAREA' && root().contains(a); };

  // ---------- delete list (swipe) with undo ----------
  function removeList(id, withUndo = true) {
    const l = lists.get(id); if (!l) return;
    finalizeUndo();
    const its = itemsOf(id);
    const commit = async () => {
      lists.delete(id); its.forEach(t => items.delete(t.id));
      await write('l' + id, async () => { const r = await sb.from('tasks').delete().eq('project_id', id); if (r.error) return r; return sb.from('projects').delete().eq('id', id); });
    };
    if (!withUndo) { commit(); renderListRows(); return; }
    undo = { list: l, commit, timer: setTimeout(finalizeUndo, 5000) };
    renderListRows();
    toast('List deleted', 'Undo', () => { clearTimeout(undo.timer); undo = null; renderListRows(); });
  }
  function finalizeUndo() { if (!undo) return; clearTimeout(undo.timer); const u = undo; undo = null; u.commit(); hideToast(); }

  // ---------- toast / sheets ----------
  let toastTimer;
  function toast(msg, action, fn) {
    const el = $('#ntToast');
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
    el.hidden = false;
    if (action) el.querySelector('button').onclick = () => { hideToast(); fn(); };
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, action ? 5000 : 2500);
  }
  function hideToast() { const el = $('#ntToast'); if (el) el.hidden = true; }
  function actionSheet(title, options) {
    return new Promise(resolve => {
      const el = $('#ntSheet');
      el.innerHTML = `<div class="nt-as"><div class="nt-as-group">${title ? `<p>${esc(title)}</p>` : ''}${options.map((o, i) => `<button data-i="${i}" class="${o.danger ? 'red' : ''}">${esc(o.label)}</button>`).join('')}</div><button class="nt-as-cancel" data-i="-1">Cancel</button></div>`;
      el.hidden = false;
      el.onclick = e => { const b = e.target.closest('[data-i]'); if (!b && e.target !== el) return; el.hidden = true; el.innerHTML = ''; const i = b ? +b.dataset.i : -1; resolve(i >= 0 ? options[i].value : null); };
    });
  }
  function passwordSheet() {
    const el = $('#ntSheet');
    el.innerHTML = `<form class="nt-pw" id="ntPw"><h3>Change Password</h3>
      <input type="password" id="ntPw1" placeholder="New password" autocomplete="new-password" minlength="8" required>
      <input type="password" id="ntPw2" placeholder="Confirm new password" autocomplete="new-password" minlength="8" required>
      <p class="nt-pw-err" id="ntPwErr" hidden></p>
      <div><button type="button" data-pw="cancel">Cancel</button><button type="submit" class="b">Save</button></div></form>`;
    el.hidden = false;
    el.onclick = e => { if (e.target === el || e.target.closest('[data-pw="cancel"]')) { el.hidden = true; el.innerHTML = ''; } };
    $('#ntPw1').focus();
    $('#ntPw').onsubmit = async e => {
      e.preventDefault();
      const a = $('#ntPw1').value, b = $('#ntPw2').value, err = $('#ntPwErr');
      if (a.length < 8) { err.textContent = 'Use at least 8 characters.'; err.hidden = false; return; }
      if (a !== b) { err.textContent = "The passwords don't match."; err.hidden = false; return; }
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) { err.textContent = error.message; err.hidden = false; return; }
      el.hidden = true; el.innerHTML = ''; toast('Password changed');
    };
  }

  // ---------- events ----------
  document.addEventListener('click', async e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
    if (Date.now() < suppressClick) return;
    const n = e.target.closest('[data-n]');
    const act = n && n.dataset.n;
    if (act === 'new') { newList(); return; }
    if (act === 'back') { closeList(); return; }
    if (act === 'done') { document.activeElement && document.activeElement.blur(); return; }
    if (act === 'del') { removeList(n.dataset.id); return; }
    if (act === 'menu') {
      const pick = await actionSheet(user.email, [{ label: 'Change Password', value: 'pw' }, { label: 'Sign Out', value: 'out', danger: true }]);
      if (pick === 'pw') passwordSheet();
      if (pick === 'out') { flushAll(); finalizeUndo(); await sb.auth.signOut(); }
      return;
    }
    if (act === 'notemenu') {
      const pick = await actionSheet('', [{ label: 'Untick All', value: 'untick' }, { label: 'Delete Ticked Items', value: 'clear' }, { label: 'Delete List', value: 'delete', danger: true }]);
      if (pick === 'untick') { itemsOf(openId).filter(t => t.done).forEach(t => toggle(t.id)); }
      if (pick === 'clear') { itemsOf(openId).filter(t => t.done).forEach(t => deleteItem(t.id)); renderNote(); }
      if (pick === 'delete') { const id = openId; openId = null; screen = 'lists'; render(); removeList(id); }
      return;
    }
    if (act === 'tick') { const id = n.closest('[data-item]').dataset.item; toggle(id); return; }
    if (act === 'additem' || act === 'tail') {
      const its = sortedItems(openId).filter(t => !t.done);
      const last = its[its.length - 1];
      if (last && !last.title.trim()) { root().querySelector(`[data-item="${last.id}"] textarea`).focus(); return; }
      addItem(last && last.id);
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open && !e.target.closest('.nt-swipe.open')) { openList(open.dataset.open); return; }
    if (e.target.closest('.nt-swipe.open')) { closeSwipes(); }
  });
  document.addEventListener('input', e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
    if (e.target.id === 'ntSearch') { query = e.target.value; renderListRows(); return; }
    if (e.target.tagName !== 'TEXTAREA') return;
    autosize(e.target);
    if (e.target.id === 'ntTitle') {
      const l = lists.get(openId), id = openId; if (!l) return;
      l.name = e.target.value.replace(/\n/g, ' '); l.updated_at = new Date().toISOString();
      debounced('l' + id, 600, () => write('l' + id, () => sb.from('projects').update({ name: lists.get(id) ? lists.get(id).name : l.name }).eq('id', id)));
      return;
    }
    const row = e.target.closest('[data-item]'); if (!row) return;
    const t = items.get(row.dataset.item); if (!t) return;
    t.title = e.target.value.replace(/\n/g, ' '); t.updated_at = new Date().toISOString();
    debounced('t' + t.id, 600, () => write('t' + t.id, () => sb.from('tasks').update({ title: t.title }).eq('id', t.id)));
  });
  document.addEventListener('keydown', e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target) || e.target.tagName !== 'TEXTAREA') return;
    if (e.isComposing) return;
    if (e.target.id === 'ntTitle') {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = sortedItems(openId).find(t => !t.done);
        if (first) root().querySelector(`[data-item="${first.id}"] textarea`).focus(); else addItem(null);
      }
      return;
    }
    const row = e.target.closest('[data-item]'); if (!row) return;
    const id = row.dataset.item;
    if (e.key === 'Enter') {
      e.preventDefault();
      const ta = e.target, pos = ta.selectionStart ?? ta.value.length;
      if (!ta.value.trim()) { ta.blur(); return; }   // Return on an empty item ends the list, like Notes
      // Split the text at the cursor, like pressing Return in Notes.
      const rest = ta.value.slice(pos);
      if (rest) { ta.value = ta.value.slice(0, pos); ta.dispatchEvent(new Event('input', { bubbles: true })); }
      const el = addItem(id, rest);
      if (rest) { el.dispatchEvent(new Event('input', { bubbles: true })); el.setSelectionRange(0, 0); }
      autosize(el);
      return;
    }
    if (e.key === 'Backspace' && e.target.selectionStart === 0 && e.target.selectionEnd === 0) {
      const visible = [...root().querySelectorAll('[data-item]')];
      const i = visible.indexOf(row), prev = visible[i - 1];
      if (!e.target.value) {
        e.preventDefault();
        deleteItem(id); row.remove();
        const target = prev ? prev.querySelector('textarea') : $('#ntTitle');
        target.focus(); const L = target.value.length; target.setSelectionRange(L, L);
      }
    }
  });
  document.addEventListener('focusin', e => {
    const r = root(); if (!r || r.hidden) return;
    const done = r.querySelector('[data-n="done"]'); if (done) done.hidden = !(r.contains(e.target) && e.target.tagName === 'TEXTAREA');
  });
  document.addEventListener('focusout', e => {
    const r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
    setTimeout(() => {
      const done = r.querySelector('[data-n="done"]'); if (done && !isTyping()) done.hidden = true;
      if (screen === 'note' && !isTyping()) {
        // Flush typing, drop empty items, put ticked ones at the bottom.
        flushAll();
        itemsOf(openId).filter(t => !t.title.trim()).forEach(t => { deleteItem(t.id); const el = r.querySelector(`[data-item="${t.id}"]`); if (el) el.remove(); });
        reorderItems();
      }
    }, 0);
  });

  // Swipe a list row to the left to show Delete; a long swipe deletes straight away.
  let sw = null, suppressClick = 0;
  const W = 78;
  function closeSwipes(except) { root().querySelectorAll('.nt-swipe.open').forEach(s => { if (s !== except) { s.classList.remove('open'); s.querySelector('.nt-row').style.transform = ''; } }); }
  document.addEventListener('pointerdown', e => {
    const r = root(); if (!r || r.hidden) return;
    const s = e.target.closest('.nt-swipe'); if (!s || e.target.closest('.nt-del')) { if (!e.target.closest('.nt-swipe')) closeSwipes(); return; }
    closeSwipes(s);
    sw = { s, row: s.querySelector('.nt-row'), x0: e.clientX, y0: e.clientY, base: s.classList.contains('open') ? -W : 0, id: e.pointerId, on: false };
  });
  document.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x0, dy = e.clientY - sw.y0;
    if (!sw.on) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.3) { sw.on = true; sw.row.style.transition = 'none'; } else if (Math.abs(dy) > 10) { sw = null; return; } else return; }
    e.preventDefault();
    sw.x = Math.min(0, sw.base + dx);
    sw.row.style.transform = `translateX(${sw.x}px)`;
    sw.s.style.setProperty('--sw', Math.max(W, -sw.x) + 'px');
  }, { passive: false });
  document.addEventListener('touchmove', e => { if (sw && sw.on) e.preventDefault(); }, { passive: false });
  function swipeEnd(e) {
    if (!sw || (e && e.pointerId !== sw.id)) return;
    const s = sw; sw = null;
    if (!s.on) return;
    suppressClick = Date.now() + 300;
    s.row.style.transition = '';
    const full = s.x < -(s.s.offsetWidth * 0.6);
    if (full) { s.row.style.transform = `translateX(-100%)`; setTimeout(() => removeList(s.s.dataset.row), 180); return; }
    const open = s.x < -W / 2;
    s.s.classList.toggle('open', open);
    s.row.style.transform = open ? `translateX(-${W}px)` : '';
    s.s.style.setProperty('--sw', W + 'px');
  }
  document.addEventListener('pointerup', swipeEnd);
  document.addEventListener('pointercancel', swipeEnd);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flushAll(); finalizeUndo(); } else if (user && !root().hidden) load(); });
  window.addEventListener('pagehide', () => { flushAll(); finalizeUndo(); });

  return {
    start(u) { user = u; loaded = false; screen = 'lists'; openId = null; root().hidden = false; document.body.classList.add('nt-mode'); render(); load(); subscribe(); },
    stop() { flushAll(); finalizeUndo(); if (channel) sb.removeChannel(channel); channel = null; user = null; lists = new Map(); items = new Map(); root().hidden = true; root().innerHTML = ''; document.body.classList.remove('nt-mode'); },
  };
}
