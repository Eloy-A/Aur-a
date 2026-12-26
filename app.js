/* Interface d’Auréa */
(() => {
  'use strict';
  const C = FinanceCore;
  const $ = (s, root = document) => root.querySelector(s);
  const names = ['Épargnes', 'Projets perso', 'Dépenses annexes'];
  const descriptions = ['Mettre de côté', 'Financer tes envies', 'Les dépenses du quotidien'];
  const colors = ['mint', 'blue', 'amber'];
  const symbols = {
    home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5m4-2v6l4 2"/>',
    settings: '<path d="M4 7h10m4 0h2M4 17h2m4 0h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    savings: '<path d="M5 9c1-3 4-5 8-5 3 0 6 1 8 4l-2 2v5l-2 1-1 4h-3l-1-3H9l-1 3H5l-1-5-2-2v-3z"/><path d="M10 7h4m2 3h.01"/>',
    projects: '<path d="m12 3 8 5-8 5-8-5zM4 12l8 5 8-5M4 16l8 5 8-5"/>',
    extras: '<path d="M3 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v2H5a2 2 0 0 0-2 2z"/><path d="M3 8v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2H5"/><path d="M21 13h-5a2 2 0 0 0 0 4h5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
    up: '<path d="M12 20V5m-6 6 6-6 6 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    device: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',
    spark: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>',
    receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h6"/>',
    undo: '<path d="M3 10h11a6 6 0 0 1 0 12M3 10l5-5m-5 5 5 5"/>'
  };
  const icon = (name, cls = '') => '<svg class="icon ' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + symbols[name] + '</svg>';
  const logo = '<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="brandGrad" x2="1" y2="1"><stop stop-color="#b9ffff"/><stop offset=".48" stop-color="#77baff"/><stop offset="1" stop-color="#aa79ff"/></linearGradient></defs><rect x="1" y="1" width="46" height="46" rx="15" fill="url(#brandGrad)"/><path d="m10 33 12-21c1-2 3-2 4 0l12 21h-7l-7-13-7 13z" fill="#152347"/><path d="m20 31 4-7 4 7z" fill="#e2fcff"/></svg>';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'}).format(n / 100);
  const dateLong = d => new Intl.DateTimeFormat('fr-FR', {weekday:'long', day:'numeric', month:'long'}).format(d);
  const dateShort = d => new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short', year:'numeric'}).format(d);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pages = [['home','Accueil'],['history','Historique'],['settings','Réglages']];
  let state = C.fresh(), page = 'home', filter = 'all', db, toastTimer, modalMode = '', busy = false;
  const modal = $('#modal');
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('aurea-updates') : null;

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('Stockage local indisponible.'));
      const req = indexedDB.open('aurea-finances', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('data');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Ferme les autres onglets d’Auréa puis réessaie.'));
    });
  }
  function readState() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('data', 'readonly');
      const req = tx.objectStore('data').get('state');
      req.onsuccess = () => { try { resolve(req.result ? C.validateState(req.result) : C.fresh()); } catch (e) { reject(e); } };
      req.onerror = () => reject(req.error);
    });
  }
  function updateState(fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('data', 'readwrite');
      const store = tx.objectStore('data');
      const req = store.get('state');
      let next, failure;
      req.onsuccess = () => {
        try {
          next = req.result ? C.validateState(req.result) : C.fresh();
          next = fn(next);
          C.validateState(next);
          store.put(next, 'state');
        } catch (e) { failure = e; tx.abort(); }
      };
      tx.oncomplete = () => { state = next; if (channel) channel.postMessage('changed'); resolve(); };
      tx.onabort = tx.onerror = () => reject(failure || tx.error || new Error('Enregistrement impossible.'));
    });
  }
  function toast(message) {
    const el = $('#toast'); el.textContent = message; el.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3400);
  }
  function applyTheme() {
    const light = state.theme === 'light' || (state.theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    $('meta[name="theme-color"]').content = light ? '#eef2fa' : '#0b1220';
  }
  function nav(compact = false) {
    return '<nav class="' + (compact ? 'mobile-nav glass' : 'side-nav') + '" aria-label="Navigation principale">' +
      pages.map(([id,label]) => '<button type="button" class="nav-item ' + (page === id ? 'active' : '') + '" data-page="' + id + '" ' + (page === id ? 'aria-current="page"' : '') + '>' + icon(id) + '<span>' + label + '</span></button>').join('') + '</nav>';
  }
  function shell(content) {
    return '<aside class="sidebar"><div class="brand">' + logo + '<div><strong>Auréa</strong><small>Finances personnelles</small></div></div>' +
      '<div class="side-label">ESPACE PERSONNEL</div>' + nav() +
      '<div class="side-bottom"><div class="local-card"><span class="local-icon">' + icon('device') + '</span><div><strong>Stockage local</strong><small>Sur cet appareil</small></div><i></i></div></div></aside>' +
      '<main class="main"><div class="content">' + content + '</div></main>' + nav(true);
  }
  function heading(title, subtitle) {
    return '<header class="page-header"><div><div class="eyebrow"><span class="eyebrow-line"></span> AURÉA / ESPACE PERSONNEL</div><h1>' + title + '</h1><p>' + subtitle + '</p></div>' +
      '<div class="date-pill glass">' + icon('calendar') + '<span>' + cap(dateLong(new Date())) + '</span></div></header>';
  }
  function envelopeCard(i, b) {
    return '<article class="envelope ' + colors[i] + '"><div class="card-top"><span class="category-icon">' + icon(['savings','projects','extras'][i]) + '</span><span class="rate-pill">' + state.rates[i] + ' %</span></div>' +
      '<h3>' + names[i] + '</h3><div class="card-amount">' + money(b[i]) + '</div>' +
      '<div class="meter" aria-label="Répartition des entrées : ' + state.rates[i] + ' pour cent"><span style="width:' + state.rates[i] + '%"></span></div>' +
      '<div class="card-foot"><span>Part des entrées</span><button type="button" class="text-action" data-expense="' + i + '" aria-label="Ajouter une dépense dans ' + names[i] + '">' + icon('minus') + ' Dépenser</button></div></article>';
  }
  function entryRow(e, removable = false) {
    const income = e.type === 'income';
    const cat = income ? -1 : e.parts.findIndex(v => v < 0);
    const title = e.note || (income ? 'Somme reçue' : names[cat]);
    const subtitle = income ? 'Entrée répartie' : 'Dépense · ' + names[cat];
    return '<div class="entry-row"><span class="entry-icon ' + (income ? 'mint' : colors[cat]) + '">' + icon(income ? 'down' : 'up') + '</span>' +
      '<div class="entry-info"><strong>' + esc(title) + '</strong><small>' + esc(subtitle) + ' · ' + dateShort(new Date(e.date)) + '</small></div>' +
      '<strong class="entry-amount ' + (income ? 'positive' : '') + '">' + (income ? '+' : '−') + money(e.amount) + '</strong>' +
      (removable ? '<button class="icon-button undo-button" type="button" data-remove="' + esc(e.id) + '" aria-label="Annuler cette opération" title="Annuler cette opération">' + icon('undo') + '</button>' : '') + '</div>';
  }
  function sortedEntries() { return [...state.entries].sort((a,b) => new Date(b.date) - new Date(a.date)); }
  function emptyHistory() {
    return '<div class="empty-state"><span class="empty-icon">' + icon('receipt') + '</span><div><strong>Aucune opération pour le moment</strong><p>Les sommes reçues et les dépenses apparaîtront ici.</p></div></div>';
  }
  function dashboard() {
    const b = C.balances(state.entries), total = b.reduce((a,v) => a+v,0);
    const recent = sortedEntries().slice(0,3);
    return heading('Vue d’ensemble', 'Tes finances personnelles, en un coup d’œil.') +
      '<section class="balance-hero" aria-label="Solde total"><div class="hero-art" aria-hidden="true"></div><div class="hero-content">' +
      '<div class="hero-label">' + icon('spark') + ' SOLDE TOTAL</div><div class="hero-amount">' + money(total) + '</div>' +
      '<p>Réparti dans tes trois enveloppes</p><button class="primary-button" type="button" data-add>' + icon('plus') + ' Ajouter une somme</button></div></section>' +
      '<section class="section"><div class="section-heading"><div><h2>Mes enveloppes</h2><p>Les soldes de tes catégories.</p></div><button class="subtle-button" type="button" data-page="settings" aria-label="Modifier les taux">' + icon('settings') + ' <span>Modifier les taux</span></button></div>' +
      '<div class="envelope-grid">' + b.map((_,i) => envelopeCard(i,b)).join('') + '</div></section>' +
      '<section class="section recent-section"><div class="section-heading"><div><h2>Activité récente</h2><p>Les dernières opérations enregistrées.</p></div><button class="link-button" type="button" data-page="history">Tout voir ' + icon('arrow') + '</button></div>' +
      '<div class="history-panel">' + (recent.length ? recent.map(e => entryRow(e)).join('') : emptyHistory()) + '</div></section>';
  }
  function historyPage() {
    const all = sortedEntries();
    const list = all.filter(e => filter === 'all' || e.type === filter);
    const options = [['all','Tout'],['income','Entrées'],['expense','Dépenses']];
    return heading('Historique', 'Retrouve et corrige tes opérations.') +
      '<div class="section-heading history-heading"><div class="segmented glass" aria-label="Filtrer les opérations">' + options.map(([id,label]) => '<button type="button" data-filter="' + id + '" class="' + (filter === id ? 'selected' : '') + '" aria-pressed="' + (filter === id) + '">' + label + '</button>').join('') + '</div>' +
      '<button class="primary-button" type="button" data-add>' + icon('plus') + ' Ajouter</button></div>' +
      '<div class="history-panel">' + (list.length ? list.map(e => entryRow(e,true)).join('') : emptyHistory()) + '</div>';
  }
  function settingsPage() {
    return heading('Réglages', 'Personnalise la répartition et garde une copie de tes données.') +
      '<section class="settings-panel"><div class="panel-title"><span class="panel-icon">' + icon('settings') + '</span><div><h2>Répartition automatique</h2><p>Les nouveaux versements suivent ces pourcentages.</p></div></div>' +
      '<form id="rates-form"><div class="rate-fields">' + names.map((n,i) => '<label class="rate-field"><span>' + n + '</span><span class="input-suffix"><input name="rate' + i + '" type="number" min="0" max="100" step="1" required value="' + state.rates[i] + '"><b>%</b></span></label>').join('') + '</div>' +
      '<div class="form-footer"><span id="rate-total">Total : 100 %</span><button class="primary-button" type="submit">Enregistrer les taux</button></div></form></section>' +
      '<section class="settings-panel"><div class="panel-title"><span class="panel-icon">' + icon('spark') + '</span><div><h2>Apparence</h2><p>Choisis le thème de ton espace.</p></div></div>' +
      '<div class="segmented glass theme-options">' + [['dark','Sombre'],['light','Clair'],['system','Système']].map(([id,label]) => '<button type="button" data-theme-choice="' + id + '" class="' + (state.theme === id ? 'selected' : '') + '" aria-pressed="' + (state.theme === id) + '">' + label + '</button>').join('') + '</div></section>' +
      '<section class="settings-panel"><div class="panel-title"><span class="panel-icon">' + icon('device') + '</span><div><h2>Sauvegarde</h2><p>Exporte tes données ou restaure une sauvegarde JSON.</p></div></div>' +
      '<div class="backup-actions"><button class="subtle-button" type="button" data-export>' + icon('download') + ' Exporter</button><button class="subtle-button" type="button" data-import>' + icon('upload') + ' Importer</button></div>' +
      '<p class="help-text">Les données restent sur cet appareil. Conserve une copie de tes sauvegardes dans un endroit privé.</p></section>';
  }
  function render() {
    applyTheme();
    $('#app').innerHTML = shell(page === 'home' ? dashboard() : page === 'history' ? historyPage() : settingsPage());
  }
  function navigate(id) {
    if (!pages.some(([p]) => p === id)) return;
    page = id; render(); window.scrollTo({top:0, behavior:'auto'});
  }
  function showModal(title, subtitle, body, mode) {
    modalMode = mode;
    modal.innerHTML = '<div class="modal-head"><div><div class="eyebrow">AURÉA</div><h2 id="modal-title">' + title + '</h2></div><button type="button" class="icon-button" data-close aria-label="Fermer">' + icon('close') + '</button></div>' +
      '<p class="modal-subtitle">' + subtitle + '</p>' + body;
    if (!modal.open) modal.showModal();
  }
  function closeModal() { if (modal.open) modal.close(); modalMode = ''; }
  function amountField() {
    return '<label class="field-label" for="amount">Montant en euros</label><div class="amount-input"><input id="amount" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" required maxlength="13"><span>€</span></div>';
  }
  function noteField() {
    return '<label class="field-label" for="note">Note <span class="optional">facultatif</span></label><input id="note" name="note" class="field-input" type="text" maxlength="120" placeholder="Ex. argent de poche">';
  }
  function openIncome() {
    showModal('Ajouter une somme', 'La répartition est calculée automatiquement.', '<form id="income-form">' + amountField() +
      '<div class="preview-box"><div class="preview-title">Répartition prévue</div>' + names.map((n,i) => '<div class="preview-row ' + colors[i] + '"><span><i class="color-dot"></i>' + n + ' <small>' + state.rates[i] + ' %</small></span><strong id="preview-' + i + '">' + money(0) + '</strong></div>').join('') + '</div>' +
      noteField() + '<p class="form-error" id="form-error" role="alert"></p><button class="primary-button full" type="submit">Confirmer la répartition ' + icon('arrow') + '</button></form>', 'income');
    $('#amount',modal).focus();
  }
  function openExpense(i) {
    const b = C.balances(state.entries);
    showModal('Enregistrer une dépense', 'Le montant sera retiré de l’enveloppe choisie.', '<form id="expense-form">' +
      '<label class="field-label" for="category">Enveloppe</label><select class="field-input" id="category" name="category">' + names.map((n,k) => '<option value="' + k + '" ' + (k === i ? 'selected' : '') + '>' + n + ' · ' + money(b[k]) + '</option>').join('') + '</select>' +
      amountField() + noteField() + '<p class="form-error" id="form-error" role="alert"></p><button class="primary-button full" type="submit">Enregistrer la dépense</button></form>', 'expense');
    $('#amount',modal).focus();
  }
  function showError(msg) { const el = $('#form-error',modal); if (el) el.textContent = msg; else toast(msg); }
  function uid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,12); }
  async function saveOperation(form, type) {
    if (busy) return;
    const data = new FormData(form), amount = C.parseAmount(data.get('amount'));
    if (!amount) return showError('Saisis un montant positif avec au maximum deux décimales.');
    const note = String(data.get('note') || '').trim(), cat = Number(data.get('category'));
    busy = true;
    try {
      await updateState(s => C.addOperation(s, {
        id:uid(), type, amount, category:cat, note, date:new Date().toISOString()
      }));
      closeModal(); render(); toast(type === 'income' ? 'Somme répartie et enregistrée' : 'Dépense enregistrée');
    } catch (e) { showError(e.message || 'Enregistrement impossible.'); }
    finally { busy = false; }
  }
  function confirmRemove(id) {
    const e = state.entries.find(x => x.id === id);
    if (!e) return;
    if (!C.canRemove(state.entries,id)) return toast('Cette entrée a déjà été utilisée. Annule d’abord les dépenses concernées.');
    showModal('Annuler cette opération ?', 'Les soldes seront recalculés. Cette action retire l’opération de l’historique.', '<div class="modal-actions"><button type="button" class="subtle-button" data-close>Conserver</button><button type="button" class="primary-button" data-confirm-remove="' + esc(id) + '">Annuler l’opération</button></div>', 'remove');
  }
  async function removeEntry(id) {
    if (busy) return; busy = true;
    try {
      await updateState(s => C.removeOperation(s,id));
      closeModal(); render(); toast('Opération annulée');
    } catch (e) { toast(e.message); } finally { busy = false; }
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'aurea-sauvegarde-' + new Date().toISOString().slice(0,10) + '.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Sauvegarde préparée');
  }
  async function importData(file) {
    if (!file) return;
    try {
      if (file.size > 20000000) throw new Error('Ce fichier est trop volumineux.');
      const incoming = C.validateState(JSON.parse(await file.text()));
      showModal('Restaurer la sauvegarde ?', 'Cette restauration remplacera les données présentes sur cet appareil par les ' + incoming.entries.length + ' opérations du fichier.', '<div class="modal-actions"><button type="button" class="subtle-button" data-close>Annuler</button><button type="button" class="primary-button" id="confirm-import">Restaurer</button></div>', 'import');
      $('#confirm-import',modal).onclick = async () => {
        if (busy) return; busy = true;
        try { await updateState(() => incoming); closeModal(); render(); toast('Sauvegarde restaurée'); }
        catch (e) { toast(e.message); } finally { busy = false; }
      };
    } catch (e) { toast('Import impossible : ' + (e instanceof SyntaxError ? 'fichier JSON invalide.' : e.message)); }
  }
  document.addEventListener('click', async event => {
    const btn = event.target.closest('button'); if (!btn) return;
    const d = btn.dataset;
    if (d.page) return navigate(d.page);
    if ('add' in d) return openIncome();
    if ('expense' in d) return openExpense(Number(d.expense));
    if ('close' in d) return closeModal();
    if (d.filter) { filter = d.filter; render(); return; }
    if (d.remove) return confirmRemove(d.remove);
    if (d.confirmRemove) return removeEntry(d.confirmRemove);
    if ('export' in d) return exportData();
    if ('import' in d) { $('#import-file').click(); return; }
    if (d.themeChoice) {
      try { await updateState(s => { s.theme = d.themeChoice; return s; }); render(); }
      catch (e) { toast(e.message); }
    }
  });
  document.addEventListener('input', event => {
    if (event.target.id === 'amount' && modalMode === 'income') {
      const n = C.parseAmount(event.target.value), p = n ? C.allocate(n,state.rates) : [0,0,0];
      p.forEach((v,i) => { $('#preview-' + i,modal).textContent = money(v); });
    }
    if (event.target.closest('#rates-form')) {
      const f = $('#rates-form'), r = [0,1,2].map(i => Number(f.elements['rate'+i].value));
      const total = r.reduce((a,b) => a+b,0);
      $('#rate-total').textContent = 'Total : ' + total + ' %';
      $('#rate-total').classList.toggle('invalid', !C.validRates(r));
    }
  });
  document.addEventListener('submit', async event => {
    const f = event.target;
    if (!['income-form','expense-form','rates-form'].includes(f.id)) return;
    event.preventDefault();
    if (f.id === 'income-form' || f.id === 'expense-form') return saveOperation(f, f.id === 'income-form' ? 'income' : 'expense');
    const rates = [0,1,2].map(i => Number(f.elements['rate'+i].value));
    if (!C.validRates(rates)) return toast('Les trois taux doivent totaliser 100 %.');
    try { await updateState(s => { s.rates = rates; return s; }); render(); toast('Pourcentages enregistrés'); }
    catch (e) { toast(e.message); }
  });
  $('#import-file').addEventListener('change', event => { const file = event.target.files[0]; event.target.value = ''; importData(file); });
  modal.addEventListener('close', () => { modalMode = ''; });
  modal.addEventListener('click', e => { if (e.target === modal) { const r = modal.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal(); } });
  if (channel) channel.onmessage = async () => { try { state = await readState(); render(); } catch (_) {} };
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (state.theme === 'system') applyTheme(); });
  async function start() {
    try { db = await openDB(); state = await readState(); render(); }
    catch (e) {
      $('#app').innerHTML = '<main class="startup-error"><h1>Stockage indisponible</h1><p>' + esc(e.message || 'Le stockage local ne peut pas être ouvert.') + '</p><button class="primary-button" onclick="location.reload()">Réessayer</button></main>';
    }
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }
  }
  start();
})();
