// Aggregate-only visitor odometer: no cookies, referrer, identifiers or beacons.
(() => {
  'use strict';
  const endpoint = 'https://projectatom.ai/api/visits';
  const selector = '[data-visitor-odometer][data-visitor-site]';
  const siteIDs = new Set(['projectatom', 'protomota', 'airesourcepro', 'skillfarm', 'portfolio', 'opentalon', 'inkspring', 'jotley',
    'glimmer', 'pulsecanvas', 'graphley', 'bucksley', 'jobley', 'voxley', 'textley', 'moontrace', 'sunlaid', 'cypress', 'lightwell', 'lumengesso', 'clearwake', 'krahn', 'chewandrinse', 'carryspan', 'commonwakemarine', 'rootwardgardens', 'evenharbor', 'clearmeadow', 'fieldofwhy',
    'watchencyclopedia', 'paywell', 'makeaclip', 'groundroom', 'brightpatchstories', 'calendarley', 'champagnedamage',
    'neverwastv', 'noctvrne', 'otherworldvision', 'quillflow', 'tradenook', 'trendii', 'vexley', 'laceless', 'kindpaw', 'petgrove',
    'homegrove', 'cyclical', 'commongrocer', 'brightiris', 'homeandroad', 'clothworks', 'jotkey']);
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
    const note = element('span', 'visitor-odometer-note', ordinal(mine) ? 'You’re visitor ' : 'Thank you for being here.');
    if (ordinal(mine)) {
      note.append(element('strong', 'visitor-odometer-number', `No. ${mine.toLocaleString()}`), '. Thank you for being here.');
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
    const response = await fetch(site === 'projectatom' ? '/api/visits' : `${endpoint}?site=${encodeURIComponent(site)}`, {
      method,
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(4500) : undefined,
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
    const read = () => request(site, 'GET').catch(async () => {
      await new Promise(resolve => setTimeout(resolve, 400));
      return request(site, 'GET');
    });
    const run = async () => {
      mine = browserNumber(site) ?? mine;
      const data = await (mine ? read() : request(site, 'POST').catch(read));
      if (ordinal(data.you) && data.you <= data.count) {
        try { window.localStorage.setItem(keyFor(site), String(data.you)); } catch { /* storage disabled */ }
      }
      return data;
    };
    const locks = site === 'projectatom' ? window.navigator?.locks : null;
    const result = await (locks ? locks.request(keyFor(site), run) : run());
    if (ordinal(result.you) && result.you <= result.count) {
      mine = result.you;
      // Keep the number only on this browser, for the current site. It is
      // never placed in the URL or otherwise sent back to the counter.
      try { window.localStorage.setItem(keyFor(site), String(mine)); } catch { /* storage disabled */ }
    }
    return { count: result.count, mine };
  }
  function mount(widget) {
    if (!widget.isConnected || widget.firstElementChild) return;
    const site = widget.getAttribute('data-visitor-site');
    if (!siteIDs.has(site)) return;
    const mine = browserNumber(site);
    paint(widget, null, mine);
    if (!pending.has(site)) pending.set(site, load(site, mine));
    pending.get(site).then(result => { if (widget.isConnected) paint(widget, result.count, result.mine); })
      .catch(() => { if (widget.isConnected) paint(widget, null, mine, true); });
  }

  // Hydrating or navigating an SPA can replace server-rendered placeholders.
  // Reuse the previous request: remounting must not count a second visit.
  document.querySelectorAll(selector).forEach(mount);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.target.matches?.(selector)) mount(record.target);
      for (const node of record.addedNodes) {
        if (node.matches?.(selector)) mount(node);
        node.querySelectorAll?.(selector).forEach(mount);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
