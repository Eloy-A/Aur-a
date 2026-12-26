/* Calculs en centimes et validation des sauvegardes. Compatible navigateur et Node. */
(function (root) {
  'use strict';
  const keys = ['savings', 'projects', 'extras'];
  const defaults = [30, 50, 20];
  const maxAmount = 100000000000; // 1 milliard d’euros par opération
  const fresh = () => ({ version: 1, rates: [...defaults], theme: 'dark', entries: [] });
  function parseAmount(value) {
    const s = String(value).trim().replace(',', '.');
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(s)) return null;
    const [whole, fraction = ''] = s.split('.');
    const n = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return Number.isSafeInteger(n) && n > 0 && n <= maxAmount ? n : null;
  }
  function validRates(r) {
    return Array.isArray(r) && r.length === 3 && r.every(n => Number.isInteger(n) && n >= 0 && n <= 100) && r.reduce((a,b) => a+b, 0) === 100;
  }
  function allocate(cents, rates) {
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > maxAmount || !validRates(rates)) throw new Error('Montant ou pourcentages invalides.');
    const raw = rates.map(r => cents * r);
    const parts = raw.map(n => Math.floor(n / 100));
    let remaining = cents - parts.reduce((a,b) => a+b, 0);
    const order = [0,1,2].sort((a,b) => (raw[b] % 100) - (raw[a] % 100) || a-b);
    for (let i = 0; i < remaining; i++) parts[order[i]]++;
    return parts;
  }
  function balances(entries) {
    const b = [0,0,0];
    for (const e of entries) e.parts.forEach((v,i) => { b[i] += v; });
    return b;
  }
  function validateState(s) {
    if (!s || s.version !== 1 || !validRates(s.rates) || !['dark','light','system'].includes(s.theme) || !Array.isArray(s.entries) || s.entries.length > 100000) throw new Error('Sauvegarde au format invalide.');
    const ids = new Set();
    for (const e of s.entries) {
      if (!e || typeof e.id !== 'string' || !e.id || ids.has(e.id) || !['income','expense'].includes(e.type) || !Number.isSafeInteger(e.amount) || e.amount < 1 || e.amount > maxAmount || typeof e.date !== 'string' || !Number.isFinite(Date.parse(e.date)) || typeof e.note !== 'string' || e.note.length > 120 || !Array.isArray(e.parts) || e.parts.length !== 3 || !e.parts.every(Number.isSafeInteger)) throw new Error('Une opération de la sauvegarde est invalide.');
      ids.add(e.id);
      if (e.type === 'income' && (e.parts.some(v => v < 0) || e.parts.reduce((a,b) => a+b,0) !== e.amount)) throw new Error('Répartition invalide.');
      if (e.type === 'expense' && (e.parts.filter(v => v !== 0).length !== 1 || e.parts.reduce((a,b) => a+b,0) !== -e.amount || e.parts.some(v => v > 0))) throw new Error('Dépense invalide.');
    }
    if (balances(s.entries).some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error('Les soldes de la sauvegarde sont invalides.');
    return s;
  }
  function canRemove(entries, id) {
    const e = entries.find(x => x.id === id);
    if (!e) return false;
    const b = balances(entries);
    return b.every((v,i) => v - e.parts[i] >= 0);
  }
  function addOperation(state, { id, type, amount, category, note, date }) {
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > maxAmount) throw new Error('Montant invalide.');
    let parts;
    if (type === 'income') parts = allocate(amount, state.rates);
    else if (type === 'expense') {
      if (!Number.isInteger(category) || category < 0 || category > 2 || balances(state.entries)[category] < amount) throw new Error('Le solde de cette enveloppe est insuffisant.');
      parts = [0,0,0]; parts[category] = -amount;
    } else throw new Error('Type d’opération invalide.');
    const next = { ...state, entries: [...state.entries, {id, type, amount, parts, note, date}] };
    return validateState(next);
  }
  function removeOperation(state, id) {
    if (!canRemove(state.entries, id)) throw new Error('Cette opération ne peut plus être annulée.');
    return validateState({ ...state, entries: state.entries.filter(e => e.id !== id) });
  }
  const api = { keys, fresh, parseAmount, validRates, allocate, balances, validateState, canRemove, addOperation, removeOperation, maxAmount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinanceCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
