/* sostarko.me admin — vanilla JS, no build step. CSP-safe (no inline handlers). */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const state = { categories: [], links: [], icons: [] };

  // ---------- DOM helper (never uses innerHTML with data) ----------
  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
  }

  // ---------- API ----------
  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(`/api/admin${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'sostarko-admin', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.status === 401 && path !== '/login') { showLogin(); }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.details = data.details;
      throw err;
    }
    return data;
  }

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg, isError = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' err' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 2800);
  }

  // ---------- Views ----------
  function showLogin(passwordSet = true) {
    $('#view-app').hidden = true;
    $('#session-actions').hidden = true;
    $('#view-login').hidden = false;
    $('#no-password').hidden = passwordSet;
    $('#login-password').focus();
  }

  async function showApp() {
    $('#view-login').hidden = true;
    $('#view-app').hidden = false;
    $('#session-actions').hidden = false;
    await load();
    showTab();
  }

  // ---------- Tabs (#content / #config) ----------
  const TABS = ['content', 'config'];
  function showTab() {
    const name = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'content';
    for (const t of TABS) {
      $(`#tab-${t}`).hidden = t !== name;
      $(`#tab-btn-${t}`).setAttribute('aria-selected', String(t === name));
    }
    if (name === 'config') loadConfig();
  }
  window.addEventListener('hashchange', () => { if (!$('#view-app').hidden) showTab(); });

  // ---------- Config ----------
  function setStatus(sel, on) {
    const el = $(sel);
    el.textContent = on ? 'on' : 'off';
    el.className = 'badge' + (on ? ' on' : '');
  }

  function fillConfig(cfg) {
    const form = $('#form-config');
    fillForm(form, cfg);
    setStatus('#status-ga', Boolean(cfg.ga_measurement_id));
    setStatus('#status-clarity', Boolean(cfg.clarity_project_id));
  }

  async function loadConfig() {
    const form = $('#form-config');
    form.querySelector('[data-error]').textContent = '';
    try { fillConfig((await api('/config')).config); }
    catch (e) { toast(e.message, true); }
  }

  $('#form-config').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    form.querySelector('[data-error]').textContent = '';
    try {
      const { config } = await api('/config', { method: 'PUT', body: readForm(form) });
      fillConfig(config);
      toast('Config saved');
    } catch (e) { showErrors(form, e); }
  });

  async function load() {
    const data = await api('/data');
    state.categories = data.categories;
    state.links = data.links;
    state.icons = data.icons;
    render();
  }

  function render() {
    const board = $('#board');
    board.replaceChildren();
    if (!state.categories.length) {
      board.append(h('div', { class: 'panel empty' }, 'No categories yet. Click “+ Category” to create one.'));
      return;
    }
    state.categories.forEach((cat, ci) => {
      const links = state.links.filter((l) => l.category_id === cat.id);
      const header = h('div', { class: 'cat-head' },
        h('div', { class: 'order' },
          h('button', { class: 'btn', type: 'button', title: 'Move up', 'aria-label': `Move ${cat.name} up`, disabled: ci === 0, onclick: () => moveCategory(ci, -1) }, '▲'),
          h('button', { class: 'btn', type: 'button', title: 'Move down', 'aria-label': `Move ${cat.name} down`, disabled: ci === state.categories.length - 1, onclick: () => moveCategory(ci, 1) }, '▼')),
        h('div', { class: 'cat-title' },
          h('h2', {}, cat.name),
          h('span', { class: 'badge' + (cat.kind === 'social' ? ' accent' : '') }, cat.kind === 'social' ? 'social icons' : 'cards'),
          h('span', { class: 'badge' }, `#${cat.slug}`),
          cat.is_visible ? null : h('span', { class: 'badge off' }, 'hidden'),
          h('span', { class: 'muted small' }, `${links.length} link${links.length === 1 ? '' : 's'}`)),
        h('div', { class: 'cat-actions' },
          h('button', { class: 'btn', type: 'button', onclick: () => openLink(null, cat.id) }, '+ Link'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => openCategory(cat) }, 'Edit'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => removeCategory(cat, links.length) }, 'Delete')));

      const list = links.length
        ? h('ul', { class: 'links' }, links.map((l, li) => linkRow(l, li, links)))
        : h('div', { class: 'empty' }, 'No links in this category.');

      board.append(h('section', { class: 'panel cat' }, header, list));
    });
  }

  function linkRow(l, index, siblings) {
    return h('li', { class: 'link' + (l.is_visible ? '' : ' is-hidden') },
      h('div', { class: 'order' },
        h('button', { class: 'btn', type: 'button', 'aria-label': `Move ${l.title} up`, disabled: index === 0, onclick: () => moveLink(siblings, index, -1) }, '▲'),
        h('button', { class: 'btn', type: 'button', 'aria-label': `Move ${l.title} down`, disabled: index === siblings.length - 1, onclick: () => moveLink(siblings, index, 1) }, '▼')),
      h('div', { class: 'link-main' },
        h('div', { class: 'link-title' }, l.title,
          l.icon ? h('span', { class: 'badge' }, l.icon) : null,
          l.github_url ? h('span', { class: 'badge accent' }, 'GitHub') : null,
          l.is_visible ? null : h('span', { class: 'badge off' }, 'hidden')),
        h('a', { class: 'link-url', href: l.url, target: '_blank', rel: 'noopener' }, l.url),
        l.description ? h('div', { class: 'link-desc' }, l.description) : null),
      h('div', { class: 'link-actions' },
        h('button', { class: 'btn ghost', type: 'button', onclick: () => toggleLink(l) }, l.is_visible ? 'Hide' : 'Show'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => openLink(l) }, 'Edit'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => removeLink(l) }, 'Delete')));
  }

  // ---------- Ordering ----------
  async function moveCategory(index, dir) {
    const ids = state.categories.map((c) => c.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    await saveOrder('categories', ids);
  }

  async function moveLink(siblings, index, dir) {
    const ids = siblings.map((l) => l.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    await saveOrder('links', ids);
  }

  async function saveOrder(table, ids) {
    try {
      await api('/reorder', { method: 'PUT', body: { table, ids } });
      await load();
    } catch (e) { toast(e.message, true); }
  }

  // ---------- Confirm ----------
  function confirmDialog(title, text) {
    const dlg = $('#dlg-confirm');
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    dlg.returnValue = '';
    dlg.showModal();
    return new Promise((resolve) => dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true }));
  }

  // ---------- Form helpers ----------
  function fillForm(form, values) {
    for (const el of form.elements) {
      if (!el.name || !(el.name in values)) continue;
      if (el.type === 'checkbox') el.checked = Boolean(values[el.name]);
      else el.value = values[el.name] ?? '';
    }
  }

  function readForm(form) {
    const out = {};
    for (const el of form.elements) {
      if (!el.name || el.name === 'username') continue;
      out[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    return out;
  }

  function showErrors(form, err) {
    const box = form.querySelector('[data-error]');
    const details = err.details ? Object.values(err.details).join(' ') : '';
    box.textContent = details || err.message;
  }

  function wireDialog(dlg) {
    dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
  }

  // ---------- Categories ----------
  function openCategory(cat) {
    const dlg = $('#dlg-category');
    const form = $('#form-category');
    form.reset();
    form.querySelector('[data-error]').textContent = '';
    $('#dlg-category-title').textContent = cat ? 'Edit category' : 'New category';
    fillForm(form, cat || { id: '', name: '', slug: '', description: '', kind: 'list', is_visible: 1 });
    form.dataset.sort = cat ? cat.sort_order : '';
    dlg.showModal();
  }

  $('#form-category').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const data = readForm(form);
    if (form.dataset.sort) data.sort_order = Number(form.dataset.sort);
    try {
      if (data.id) await api(`/categories/${data.id}`, { method: 'PUT', body: data });
      else await api('/categories', { method: 'POST', body: data });
      $('#dlg-category').close();
      toast('Category saved');
      await load();
    } catch (e) { showErrors(form, e); }
  });

  async function removeCategory(cat, count) {
    const ok = await confirmDialog(`Delete “${cat.name}”?`, count ? `This also deletes its ${count} link${count === 1 ? '' : 's'}. This cannot be undone.` : 'This cannot be undone.');
    if (!ok) return;
    try { await api(`/categories/${cat.id}`, { method: 'DELETE' }); toast('Category deleted'); await load(); }
    catch (e) { toast(e.message, true); }
  }

  // ---------- Links ----------
  function openLink(link, categoryId) {
    if (!state.categories.length) { toast('Create a category first', true); return; }
    const dlg = $('#dlg-link');
    const form = $('#form-link');
    form.reset();
    form.querySelector('[data-error]').textContent = '';
    form.elements.category_id.replaceChildren(...state.categories.map((c) => h('option', { value: c.id }, c.name)));
    form.elements.icon.replaceChildren(h('option', { value: '' }, '— default —'), ...state.icons.map((i) => h('option', { value: i }, i)));
    $('#dlg-link-title').textContent = link ? 'Edit link' : 'New link';
    fillForm(form, link || { id: '', category_id: categoryId || state.categories[0].id, title: '', url: '', github_url: '', description: '', icon: '', tags: '', is_visible: 1 });
    form.dataset.sort = link ? link.sort_order : '';
    updateCount();
    dlg.showModal();
  }

  function updateCount() {
    const ta = $('#form-link').elements.description;
    $('#form-link [data-count]').textContent = `${ta.value.length}/600`;
  }
  $('#form-link').elements.description.addEventListener('input', updateCount);

  $('#form-link').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const data = readForm(form);
    data.category_id = Number(data.category_id);
    const existing = state.links.find((l) => String(l.id) === String(data.id));
    // Keep position when unchanged category; let server append when moved.
    if (existing && existing.category_id === data.category_id) data.sort_order = existing.sort_order;
    try {
      if (data.id) await api(`/links/${data.id}`, { method: 'PUT', body: data });
      else await api('/links', { method: 'POST', body: data });
      $('#dlg-link').close();
      toast('Link saved');
      await load();
    } catch (e) { showErrors(form, e); }
  });

  async function toggleLink(l) {
    try {
      await api(`/links/${l.id}`, { method: 'PUT', body: { ...l, is_visible: !l.is_visible } });
      await load();
    } catch (e) { toast(e.message, true); }
  }

  async function removeLink(l) {
    if (!(await confirmDialog(`Delete “${l.title}”?`, 'This cannot be undone.'))) return;
    try { await api(`/links/${l.id}`, { method: 'DELETE' }); toast('Link deleted'); await load(); }
    catch (e) { toast(e.message, true); }
  }

  // ---------- Password ----------
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_!@#%';
  function generatePassword(length = 24) {
    const out = [];
    const limit = 256 - (256 % ALPHABET.length);
    while (out.length < length) {
      for (const b of crypto.getRandomValues(new Uint8Array(64))) {
        if (b < limit && out.length < length) out.push(ALPHABET[b % ALPHABET.length]);
      }
    }
    return out.join('');
  }

  $('#btn-password').addEventListener('click', () => {
    const form = $('#form-password');
    form.reset();
    form.querySelector('[data-error]').textContent = '';
    $('#generated-note').hidden = true;
    $('#btn-copy').hidden = true;
    $('#new-password').type = 'password';
    $('#btn-toggle-pw').textContent = 'Show';
    $('#dlg-password').showModal();
  });

  $('#btn-generate').addEventListener('click', () => {
    const pw = generatePassword();
    const input = $('#new-password');
    input.value = pw;
    input.type = 'text';
    $('#btn-toggle-pw').textContent = 'Hide';
    $('#generated-note').hidden = false;
    $('#btn-copy').hidden = false;
  });

  $('#btn-toggle-pw').addEventListener('click', () => {
    const input = $('#new-password');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('#btn-toggle-pw').textContent = show ? 'Hide' : 'Show';
  });

  $('#btn-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#new-password').value); toast('Copied to clipboard'); }
    catch { toast('Copy failed — select and copy manually', true); }
  });

  $('#form-password').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const { current, password } = readForm(form);
    if (password.length < 12) { form.querySelector('[data-error]').textContent = 'New password must be at least 12 characters.'; return; }
    try {
      await api('/password', { method: 'POST', body: { current, password } });
      $('#dlg-password').close();
      toast('Password changed — please sign in again');
      showLogin();
    } catch (e) { showErrors(form, e); }
  });

  // ---------- Session ----------
  $('#login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#login-error');
    err.textContent = '';
    try {
      await api('/login', { method: 'POST', body: { password: $('#login-password').value } });
      $('#login-password').value = '';
      await showApp();
    } catch (e) { err.textContent = e.message; }
  });

  $('#btn-logout').addEventListener('click', async () => {
    try { await api('/logout', { method: 'POST' }); } catch {}
    showLogin();
  });

  $('#btn-theme').addEventListener('click', () => {
    const root = document.documentElement;
    const current = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch {}
  });

  $('#btn-add-category').addEventListener('click', () => openCategory(null));
  $('#btn-add-link').addEventListener('click', () => openLink(null));
  document.querySelectorAll('dialog').forEach(wireDialog);

  // ---------- Boot ----------
  (async () => {
    try {
      const s = await api('/session');
      if (s.authenticated) await showApp();
      else showLogin(s.passwordSet);
    } catch (e) {
      showLogin();
      $('#login-error').textContent = e.message;
    }
  })();
})();
