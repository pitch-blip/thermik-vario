/* ChiemgauGlider – Update-Funktion
   Android-App: vergleicht die eigene Build-Nummer mit dem neuesten GitHub-Release, lädt die APK, prüft sie und startet den Installationsdialog.
   Web-App (Windows, iPhone, Browser): meldet, wenn der Service Worker eine neue Fassung geladen hat. */
(() => {
  const API = 'https://api.github.com/repos/pitch-blip/thermik-vario/releases/latest';
  const $ = id => document.getElementById(id);
  const box = $('upd'), ver = $('ver'), btn = $('updBtn');
  if (!box || !ver || !btn) return;
  const C = window.Capacitor, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const U = native ? (C.Plugins.Updater || (C.registerPlugin && C.registerPlugin('Updater'))) : null;
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem('upd.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('upd.' + k, JSON.stringify(v)); } catch (e) {} } };
  const mb = n => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids); return e; };
  function show(title, text, ...actions) {
    box.replaceChildren(el('b', { textContent: title }), el('p', { textContent: text }), el('div', { className: 'ua' }, ...actions));
    box.hidden = false;
  }
  const button = (label, fn, sec) => { const b = el('button', { type: 'button', className: 'btn' + (sec ? ' sec' : ''), textContent: label }); b.addEventListener('click', fn); return b; };
  const close = () => { box.hidden = true; };

  /* ---------- Web-App ---------- */
  if (!native) {
    const d = new Date(document.lastModified);
    ver.textContent = 'Web-App' + (location.protocol === 'https:' && !isNaN(d) ? ' · Stand ' + d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') { btn.hidden = true; return; }
    const had = !!navigator.serviceWorker.controller;
    let ready = false;
    const offer = () => { ready = true; show('Neue Version geladen', 'Einmal neu laden, dann ist sie aktiv.', button('Neu laden', () => location.reload()), button('Später', close, true)); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) offer(); });
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const reg = await navigator.serviceWorker.ready; await reg.update();
        await new Promise(r => setTimeout(r, 2500));
        if (!ready) show('Alles aktuell', 'Du nutzt die neueste Version.', button('OK', close, true));
      } catch (e) { show('Prüfung nicht möglich', 'Keine Verbindung. Später noch einmal versuchen.', button('OK', close, true)); }
      btn.disabled = false;
    });
    return;
  }

  /* ---------- Android-App ---------- */
  let me = null;
  async function latest() {
    const r = await fetch(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub nimmt gerade keine Anfragen an, bitte in einer Stunde erneut versuchen' : 'HTTP ' + r.status);
    const j = await r.json(), a = (j.assets || []).find(x => x.name === 'chiemgauglider.apk'), n = +String(j.tag_name).replace('build-', '');
    if (!a || !n) throw new Error('Kein Release gefunden');
    return { build: n, url: a.browser_download_url, size: a.size, sha256: String(a.digest || '').replace(/^sha256:/, ''), notes: String(j.body || '').trim() };
  }
  function offer(v) {
    show('Neue Version 0.4.' + v.build + ' verfügbar', (v.notes ? v.notes + ' · ' : '') + mb(v.size) + '. Deine Einstellungen bleiben erhalten.',
      button('Aktualisieren', () => run(v)), button('Später', () => { LS.set('later', { build: v.build, t: Date.now() }); close(); }, true));
  }
  async function run(v) {
    try {
      if (!(await U.getInfo()).canInstall) {
        await new Promise(res => show('Einmalige Freigabe nötig', 'Android fragt, ob ChiemgauGlider Apps installieren darf. Auf der nächsten Seite „Aus dieser Quelle zulassen“ einschalten und zurückgehen.', button('Weiter', res), button('Abbrechen', close, true)));
        if (!(await U.requestPermission()).canInstall) { show('Freigabe fehlt', 'Ohne die Freigabe kann die App kein Update installieren.', button('Nochmal', () => run(v)), button('Später', close, true)); return; }
      }
      show('Update wird geladen', '0 %');
      const bar = el('div', { className: 'ub' }, el('i')), txt = box.querySelector('p'); box.append(bar);
      const h = await U.addListener('progress', p => { const f = p.total > 0 ? p.loaded / p.total : 0; bar.firstChild.style.width = (f * 100) + '%'; txt.textContent = f >= 1 ? 'Wird geprüft …' : Math.round(f * 100) + ' % von ' + mb(p.total > 0 ? p.total : v.size); });
      try { await U.install({ url: v.url, sha256: v.sha256 }); } finally { h.remove(); }
      show('Bereit zum Installieren', 'Im Android-Fenster „Aktualisieren“ bestätigen. Danach die App neu öffnen.', button('Erneut starten', () => run(v)), button('Schließen', close, true));
    } catch (e) {
      show('Update nicht möglich', (e && e.message) || 'Unbekannter Fehler', button('Nochmal', () => run(v)), button('Schließen', close, true));
    }
  }
  async function check(manual) {
    btn.disabled = true;
    try {
      const v = await latest(); LS.set('last', Date.now());
      const later = LS.get('later');
      if (v.build > me.build) { if (manual || !later || later.build !== v.build || Date.now() - later.t > 24 * 3600e3) offer(v); }
      else if (manual) show('Alles aktuell', 'Version ' + me.versionName + ' ist die neueste.', button('OK', close, true));
    } catch (e) {
      if (manual) show('Prüfung nicht möglich', navigator.onLine === false ? 'Keine Internetverbindung.' : (e.message || 'Keine Verbindung.'), button('OK', close, true));
    }
    btn.disabled = false;
  }
  (async () => {
    try { me = await U.getInfo(); } catch (e) { btn.hidden = true; return; }
    ver.textContent = 'Version ' + me.versionName;
    btn.addEventListener('click', () => check(true));
    if (Date.now() - (LS.get('last') || 0) > 3600e3) check(false);
  })();
})();
