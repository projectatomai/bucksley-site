// Aggregate-only visitor odometer: no cookies, referrer, identifiers or beacons.
(() => {
  'use strict';
  const endpoint = 'https://projectatom.ai/api/visits';
  const widgets = document.querySelectorAll('[data-visitor-odometer][data-visitor-site]');
  const siteIDs = new Set(['projectatom', 'protomota', 'airesourcepro', 'skillfarm', 'portfolio', 'opentalon', 'inkspring', 'jotley',
    'glimmer', 'pulsecanvas', 'graphley', 'bucksley', 'jobley', 'voxley', 'textley']);
  const pending = new Map();
  const minimumDigits = 7;
  const ordinal = n => Number.isSafeInteger(n) && n > 0;
  const keyFor = site => site === 'projectatom' ? 'atom-visitor-no' : `visitor-odometer-v1:${site}`;
  function element(tag, name, text = '') {
    const node = document.createElement(tag);
    node.className = name;
    node.textContent = text;
    return node;
  }
  function paint(node, count, mine, unavailable = false) {
    const numeral = count == null ? (unavailable ? '–' : '·').repeat(minimumDigits) : String(count).padStart(minimumDigits, '0');
    const description = count == null ? (unavailable ? 'Visitor count unavailable' : 'Loading visitor count') : `${count.toLocaleString()} visitors`;
    const accessibleTotal = element('span', 'visitor-odometer-sr', description);
    accessibleTotal.setAttribute('role', 'status');
    const label = element('span', 'visitor-odometer-label', 'Visitors');
    label.setAttribute('aria-hidden', 'true');
    const digits = element('span', 'visitor-odometer-tiles');
    digits.setAttribute('aria-hidden', 'true');
    for (const character of numeral) {
      const digit = element('span', 'visitor-odometer-tile');
      digit.append(element('span', 'visitor-odometer-face', character));
      digits.append(digit);
    }
    const note = element('span', 'visitor-odometer-note', ordinal(mine) ? 'You’re visitor ' : 'Welcome!');
    if (ordinal(mine)) {
      note.append(element('strong', 'visitor-odometer-number', `No. ${mine.toLocaleString()}`), '. Welcome!');
    }
    node.classList.add('visitor-odometer');
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'Visitor counter');
    node.replaceChildren(label, digits, accessibleTotal, note);
  }
  function browserNumber(site) {
    try {
      const n = Number(window.localStorage.getItem(keyFor(site)));
      return ordinal(n) ? n : null;
    } catch { return null; }
  }
  async function request(site, method) {
    const response = await fetch(`${endpoint}?site=${encodeURIComponent(site)}`, {
      method,
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'error',
    });
    if (!response.ok) throw new Error('Counter unavailable');
    const result = await response.json();
    if (!Number.isSafeInteger(result?.count) || result.count < 0) throw new Error('Counter unavailable');
    return result;
  }
  async function load(site, mine) {
    const result = await (mine ? request(site, 'GET') : request(site, 'POST').catch(() => request(site, 'GET')));
    if (ordinal(result.you) && result.you <= result.count) {
      mine = result.you;
      // Keep the number only on this browser, for the current site. It is
      // never placed in the URL or otherwise sent back to the counter.
      try { window.localStorage.setItem(keyFor(site), String(mine)); } catch { /* storage disabled */ }
    }
    return { count: result.count, mine };
  }
  for (const widget of widgets) {
    const site = widget.getAttribute('data-visitor-site');
    if (!siteIDs.has(site)) continue;
    const mine = browserNumber(site);
    paint(widget, null, mine);
    if (!pending.has(site)) pending.set(site, load(site, mine));
    pending.get(site).then(result => paint(widget, result.count, result.mine))
      .catch(() => paint(widget, null, mine, true));
  }
})();
