(function () {
'use strict';
var C = Core, X = Fac, $ = function (s, r) { return (r || document).querySelector(s); };
var DEMO = window.ECUAFIN_DEMO || (/[#&]demo=([\w-]+)/.exec(location.hash) || [])[1] || '';

/* ---------- puente con Android (o simulación en el navegador) ---------- */
var N = window.Android || {
  lockInfo: function () { return 'bio'; },
  auth: function () { setTimeout(function () { window.onAuth(true, ''); }, 350); },
  load: function () { return localStorage.getItem('ecuafin') || ''; },
  loadBackup: function () { return ''; },
  save: function (t) { localStorage.setItem('ecuafin', t); return true; },
  exportFile: function (name, mime, text) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click();
    window.onExport(true);
  },
  importFile: function () {
    var i = document.createElement('input'); i.type = 'file';
    i.onchange = function () { if (i.files[0]) i.files[0].text().then(window.onImport); }; i.click();
  },
  openSecurity: function () {}, setBars: function () {}, authPin: function () { this.auth(); },
  getUi: function () { return DEMO ? '' : localStorage.getItem('ecuafin-ui') || ''; }, setUi: function (t) { localStorage.setItem('ecuafin-ui', t); },
  remind: function (t) { SIM.rem = JSON.parse(t); }, notifOn: function () { return true; }, notifAsk: function () { window.onNotif(); }, notifTest: function () { toast('En el móvil aparece una notificación de prueba'); },
  hasPass: function () { return SIM.pass; }, mailSave: function (t) { var o = JSON.parse(t); if (o.pass) SIM.pass = true; return true; },
  mailTest: function (to) { setTimeout(function () { window.onMailTest(navigator.onLine, navigator.onLine ? 'Prueba simulada: en el móvil llegará a ' + to : 'Sin internet. Conéctate para probar.'); }, 500); },
  queue: function (id, t) { var o = JSON.parse(t); SIM.box[id] = { rev: o.rev, st: 'queued', msg: '', at: Date.now() }; SIM.last = o; SIM.run(); return true; },
  unqueue: function (id) { delete SIM.box[id]; }, outbox: function () { return JSON.stringify(SIM.box); },
  sendPdf: function (name, b, mode) { SIM.pdf = [name, b, mode]; if (window.EF_TEST) return; if (mode === 'wa') toast('En el móvil se abre WhatsApp con el PDF adjunto'); var u = Uint8Array.from(atob(b), function (c) { return c.charCodeAt(0); }); window.open(URL.createObjectURL(new Blob([u], { type: 'application/pdf' })), '_blank'); },
  pickImage: function () { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { var m = new Image(); m.onload = function () { var k = Math.min(1, 480 / Math.max(m.width, m.height)), c = document.createElement('canvas'); c.width = Math.max(1, m.width * k); c.height = Math.max(1, m.height * k); var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); window.onImage(c.toDataURL('image/jpeg', .9)); }; m.onerror = function () { window.onImage(''); }; m.src = URL.createObjectURL(i.files[0]); }; i.click(); }
};
/* Correo simulado del prototipo: respeta la conexión real del navegador. */
var SIM = { pass: !!DEMO, box: {}, run: function () { if (!navigator.onLine) return; setTimeout(function () { for (var k in SIM.box) if (SIM.box[k].st === 'queued') { SIM.box[k].st = 'sent'; SIM.box[k].at = Date.now(); } window.onOutbox(); }, 1200); } };
if (DEMO) SIM.box.v4 = { st: 'queued', msg: '' };
if (!window.Android) { window.addEventListener('online', function () { SIM.run(); }); window.EF_SIM = SIM; }
var UI = {}; try { UI = JSON.parse(N.getUi() || '{}'); } catch (e) {}

/* ---------- iconos ---------- */
var P = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  plus: 'M12 5v14M5 12h14', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', chart: 'M4 20V11M10 20V4M16 20v-6M21 20H3',
  down: 'M12 5v14M6 13l6 6 6-6', up: 'M12 19V5M6 11l6-6 6 6', swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', eyeoff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3 3.700M6.500 6.600A17 17 0 0 0 2 12s3.500 7 10 7a9.500 9.500 0 0 0 4.500-1.100M9.900 9.900a3 3 0 0 0 4.200 4.200',
  menu: 'M4 7h16M4 12h16M4 17h16', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  bank: 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18', card: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M7 15h3', cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.500 12h.01M17.500 12h.01', phone: 'M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  food: 'M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 21v-7h-3c0-6 1-10 3-11z', cart: 'M3 4h2l2.500 11h10L20 7H6M9 20h.01M17 20h.01', car: 'M4 16v-4l2-6h12l2 6v4zM4 12h16M7 16v2M17 16v2', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', heart: 'M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z', book: 'M5 4h13v16H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM4 18a2 2 0 0 1 2-2h12', game: 'M7 8h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 8zM8 11v4M6 13h4M16 12h.01M18 14h.01', shirt: 'M8 4L3 8l2 4 2-1v9h10v-9l2 1 2-4-5-4a4 4 0 0 1-8 0z', 'case': 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', hand: 'M3 17l4 3h7l6-5a1.500 1.500 0 0 0-2-2l-4 2h-3h2a1.500 1.500 0 0 0 0-3H8l-5 3M14 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', dots: 'M5 12h.01M12 12h.01M19 12h.01', tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S8 7 8 5s3-2 4 2c1-4 4-4 4-2s-4 2-4 2', pet: 'M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5zM6 10h.01M9 6h.01M15 6h.01M18 10h.01', plane: 'M3 13l18-8-6 16-4-6z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01', gauge: 'M4 18a9 9 0 1 1 16 0M12 14l4-5', save: 'M12 4v11M7 10l5 5 5-5M4 20h16', open: 'M12 15V4M7 9l5-5 5 5M4 20h16', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-5 8-5s7 1 8 5', sheet: 'M5 3h14v18H5zM5 9h14M5 15h14M11 9v12',
  finger: 'M6 6.500A8.500 8.500 0 0 1 20.500 12c0 2-.1 3.500-.5 5M3.500 13v-1c0-1.200.2-2.300.7-3.300M3.900 16.500c.3-1.300.400-2.800.400-4.500a7.700 7.700 0 0 1 .3-2M8 20c.700-2.300 1-5 1-8a3 3 0 0 1 6 0c0 3.500-.3 6.300-1 9M12 12c0 4-.5 7-1.300 9.500M17.700 20c.200-1.500.300-4.500.300-8a6 6 0 0 0-10.500-4M6 18.500c.400-1.800.500-4 .500-6.500'
};
function ic(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (P[n] || P.dots) + '"/></svg>'; }
var LOGO = '<svg viewBox="-82 -134 700 700" aria-hidden="true"><rect x="-82" y="-134" width="700" height="700" rx="190" fill="#fff"/><path d="M4 85H269L233 143H72V217L4 270ZM4 298L97 227H213L176 287H72V370H240V306L322 252V430H4ZM346 237L428 183V430H346ZM452 167L534 113V430H452Z" fill="#133153"/><path d="M240 190L322 162V226L240 279ZM346 108L428 80V156L346 210ZM452 30L534 2V88L452 141Z" fill="#08b57f"/></svg>';
var FLOW = '<svg class="flow" viewBox="0 0 212 260" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><path d="M0 212L44 183V300H0Z" fill="#214a78"/><path d="M0 162L44 147V173L0 201Z" fill="#08b57f"/><path d="M56 170L100 141V300H56Z" fill="#214a78"/><path d="M56 120L100 105V131L56 159Z" fill="#08b57f"/><path d="M112 128L156 99V300H112Z" fill="#214a78"/><path d="M112 78L156 63V89L112 117Z" fill="#08b57f"/><path d="M168 86L212 57V300H168Z" fill="#214a78"/><path d="M168 36L212 21V47L168 75Z" fill="#08b57f"/></svg>';

/* ---------- estado ---------- */
var S = null, saved = '', R = [{ p: 'home' }], sheets = [], unlocked = false;
var MV = { q: '', type: '', acc: '', cat: '', ym: '', max: 80 }, PK = 'cobrar', SHOWDONE = false;
var ST = { ym: C.today().slice(0, 7), acc: '', type: 'out', sel: 5, table: false };
var ACC = { ahorros: ['Cuenta de ahorros', 'bank'], corriente: ['Cuenta corriente', 'bank'], billetera: ['Billetera digital', 'phone'], efectivo: ['Efectivo', 'cash'], credito: ['Tarjeta de crédito', 'card'], inversion: ['Inversión', 'trend'] };
P.gear = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100'; P.bill = 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'; P.mail = 'M3 6h18v12H3zM3 7l9 7 9-7'; P.chat = 'M4 20l1.300-4A8 8 0 1 1 8 18.700zM9 10h6M9 13.500h4'; P.share = 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8'; P.edit = 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3';
var ICONS = ['food', 'cart', 'car', 'home', 'bolt', 'heart', 'book', 'game', 'shirt', 'case', 'hand', 'tag', 'gift', 'pet', 'plane', 'phone', 'trend', 'dots'];
var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function money(c, plus) { return S.hide ? '••••••' : C.fmt(c, S.cur, plus); }
function find(a, id) { for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
function dateTxt(d) {
  var t = C.today(); if (d === t) return 'Hoy'; if (d === C.addDays(t, -1)) return 'Ayer'; if (d === C.addDays(t, 1)) return 'Mañana';
  var a = d.split('-'); return +a[2] + ' ' + MES[+a[1] - 1].slice(0, 3) + (a[0] === t.slice(0, 4) ? '' : ' ' + a[0]);
}
function ymTxt(ym) { return MES[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4); }
function activeAcc() { return S.accounts.filter(function (a) { return !a.off; }); }

/* Aplica un cambio y lo guarda; si el móvil no puede guardar, lo deshace y avisa. */
function commit(fn, msg) {
  fn(S);
  var t = JSON.stringify(S), ok = false;
  try { ok = DEMO ? true : N.save(t); } catch (e) { ok = false; }
  if (!ok) { S = JSON.parse(saved); render(); toast('No se pudo guardar. Revisa el espacio libre del móvil.'); return false; }
  saved = t; remind();
  if (msg) toast(msg);
  return true;
}
var tt; function toast(m) {
  var o = $('.toast'); if (o) o.remove();
  var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; $('#app').appendChild(d);
  clearTimeout(tt); tt = setTimeout(function () { d.remove(); }, 3200);
}
function theme() {
  var th = S ? S.theme : 'auto', dark = th === 'dark' || (th === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.documentElement.style.setProperty('--sun', ['#0fbf88', '#4cc3f0', '#ffc23d', '#ff9478'][(S && S.ui ? S.ui.accent : UI.accent) || 0]);
  var p = R[R.length - 1].p, blue = !unlocked || !S || p === 'home';
  N.setBars(blue ? '#133153' : dark ? '#0c1122' : '#f2f4fb', !blue && !dark, !unlocked || !S ? '#133153' : dark ? '#141d33' : '#ffffff', !(!unlocked || !S) && !dark);
}

/* ---------- piezas ---------- */
function catChip(c) { return c ? '<span class="chip c' + c.color + '">' + ic(c.icon) + '</span>' : '<span class="chip cx">' + ic('swap') + '</span>'; }
function txRow(t) {
  var c = find(S.cats, t.cat), a = find(S.accounts, t.acc), b = t.to && find(S.accounts, t.to);
  var title = t.type === 'tr' ? 'Transferencia' : t.who || c.name;
  var sub = t.type === 'tr' ? a.name + ' → ' + b.name : (t.who ? c.name + ' · ' : '') + a.name;
  return '<button class="row" data-a="tx" data-id="' + t.id + '">' + catChip(c) + '<span class="g"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span><span class="amt num ' + (t.type === 'in' ? 'pos' : '') + '">' + (t.type === 'tr' ? money(t.amount) : money(t.type === 'in' ? t.amount : -t.amount, true)) + '</span></button>';
}
function empty(icon, t, d, act, label) {
  return '<div class="empty"><span class="chip cx">' + ic(icon) + '</span><b>' + t + '</b>' + d + (act ? '<button class="btn sm" data-a="' + act + '">' + ic('plus') + label + '</button>' : '') + '</div>';
}
function bank(a, bal, full) {
  var k = ACC[a.type] || ACC.ahorros;
  return '<button class="bank b' + a.color + (full ? ' full' : '') + '" data-a="acc" data-id="' + a.id + '"><span class="t"><span>' + esc(a.name) + '</span>' + ic(k[1]) + '</span><span><small>' + (a.type === 'credito' && bal < 0 ? 'Debes' : 'Saldo') + '</small><span class="v num">' + money(a.type === 'credito' && bal < 0 ? -bal : bal) + '</span><small>' + k[0] + (a.last4 ? ' ·· ' + esc(a.last4) : '') + '</small></span></button>';
}
function sorted() {
  return S.txs.map(function (t, i) { return [t, i]; }).sort(function (a, b) { return a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : b[1] - a[1]; }).map(function (x) { return x[0]; });
}
function openDebts(kind) {
  return S.debts.filter(function (d) { return (!kind || d.kind === kind) && C.debtInfo(S, d).left > 0; }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
}
function dueTag(d) {
  var i = C.debtInfo(S, d), n = Math.abs(i.days);
  if (i.state === 'done') return '<span class="tag done">' + ic('check') + (d.kind === 'cobrar' ? 'Cobrado' : 'Pagado') + '</span>';
  if (i.state === 'late') return '<span class="tag late">' + ic('alert') + 'Venció hace ' + n + (n === 1 ? ' día' : ' días') + '</span>';
  return '<span class="tag ' + i.state + '">' + ic('clock') + (i.days === 0 ? 'Vence hoy' : i.days === 1 ? 'Vence mañana' : i.days <= 7 ? 'Vence en ' + i.days + ' días' : 'Vence ' + dateTxt(d.due)) + '</span>';
}
function top(t, sub, extra) { return '<header class="top">' + (sub ? '<button class="ib back" data-a="back" aria-label="Volver">' + ic('back') + '</button>' : '') + '<h1>' + t + '</h1>' + (extra || '') + '</header>'; }

/* ---------- pantallas ---------- */
var V = {};
V.home = function () {
  var ym = C.today().slice(0, 7), m = C.month(S, ym), tot = C.total(S), b = C.balances(S), txt = money(tot);
  var due = openDebts().slice(0, 3), last = sorted().slice(0, 5);
  return '<section class="hero">' + FLOW + '<div class="bar"><h1>' + (S.name ? 'Hola, ' + esc(S.name) : 'Hola') + '</h1><button class="ib" data-a="hide" aria-label="' + (S.hide ? 'Mostrar' : 'Ocultar') + ' saldos">' + ic(S.hide ? 'eyeoff' : 'eye') + '</button><button class="ib" data-a="go" data-p="more" aria-label="Menú">' + ic('menu') + '</button></div>' +
    '<p class="lbl" style="margin-top:8px">Saldo total</p><div class="balance ' + (txt.length > 17 ? 's' : txt.length > 13 ? 'm' : '') + '">' + txt + '</div>' +
    '<div class="duo"><div><span>' + ic('down') + 'Ingresos del mes</span><b class="num">' + money(m.in) + '</b></div><div><span>' + ic('up') + 'Gastos del mes</span><b class="num">' + money(m.out) + '</b></div></div></section>' +
    '<div class="quick">' + [['new-in', 'down', 'Ingreso', 1], ['new-out', 'up', 'Gasto', 1], ['new-tr', 'swap', 'Transferir'], ['new-inv', 'bill', 'Factura', 1], ['pcobrar', 'hand', 'Por cobrar'], ['ppagar', 'clock', 'Por pagar'], ['gclients', 'user', 'Clientes'], ['gset', 'gear', 'Configurar']].map(function (q) { return '<button data-a="' + q[0] + '"' + (q[3] ? ' class="hot"' : '') + '><i>' + ic(q[1]) + '</i>' + q[2] + '</button>'; }).join('') + '</div><div class="pad">' +
    (S.ui.accounts ? '<div class="sec"><div class="sh"><h2>Mis cuentas</h2><button class="lk" data-a="go" data-p="accounts">Ver todas</button></div><div class="cards">' + activeAcc().map(function (a) { return bank(a, b[a.id]); }).join('') + '<button class="bank new" data-a="new-acc">' + ic('plus') + 'Agregar cuenta</button></div></div>' : '') +
    (S.ui.invoices && S.invoices.length ? '<div class="sec"><div class="sh"><h2>Facturas</h2><button class="lk" data-a="tab" data-p="fact">Ver todas</button></div><button class="card inv" data-a="tab" data-p="fact"><span><small>Por cobrar</small><b class="num">' + money(invLeft()) + '</b></span><span><small>Vencido</small><b class="num ' + (invLeft(true) ? 'neg' : '') + '">' + money(invLeft(true)) + '</b></span></button></div>' : '') +
    (S.ui.due && due.length ? '<div class="sec"><div class="sh"><h2>Próximos vencimientos</h2><button class="lk" data-a="tab" data-p="pend">Ver todos</button></div><div class="list">' + due.map(function (d) {
      return '<button class="row" data-a="debt" data-id="' + d.id + '"><span class="chip ' + (d.kind === 'cobrar' ? 'c2' : 'c1') + '">' + ic(d.kind === 'cobrar' ? 'down' : 'up') + '</span><span class="g"><b>' + esc(d.who) + '</b>' + dueTag(d) + '</span><span class="amt num">' + money(C.debtInfo(S, d).left) + '<small>' + (d.kind === 'cobrar' ? 'Por cobrar' : 'Por pagar') + '</small></span></button>';
    }).join('') + '</div></div>' : '') +
    (S.ui.last ? '<div class="sec"><div class="sh"><h2>Últimos movimientos</h2>' + (last.length ? '<button class="lk" data-a="tab" data-p="movs">Ver todos</button>' : '') + '</div><div class="list">' + (last.length ? last.map(txRow).join('') : empty('list', 'Aún no hay movimientos', 'Anota tu primer ingreso o gasto.', 'add', 'Agregar')) + '</div></div>' : '') + '</div>';
};
function movList() {
  var q = MV.q.toLowerCase(), L = sorted().filter(function (t) {
    if (MV.type && t.type !== MV.type) return false;
    if (MV.acc && t.acc !== MV.acc && t.to !== MV.acc) return false;
    if (MV.cat && t.cat !== MV.cat) return false;
    if (MV.ym && t.date.slice(0, 7) !== MV.ym) return false;
    if (!q) return true;
    var c = find(S.cats, t.cat), a = find(S.accounts, t.acc);
    return [t.who, t.note, c ? c.name : 'transferencia', a.name, C.fmt(t.amount, S.cur)].join(' ').toLowerCase().indexOf(q) >= 0;
  });
  if (!L.length) return '<div class="list">' + (S.txs.length ? empty('search', 'Sin resultados', 'Prueba con otro filtro o búsqueda.') : empty('list', 'Aún no hay movimientos', 'Anota tu primer ingreso o gasto.', 'add', 'Agregar')) + '</div>';
  var out = '', day = '', sum = {};
  L.forEach(function (t) { if (t.type !== 'tr') sum[t.date] = (sum[t.date] || 0) + (t.type === 'in' ? t.amount : -t.amount); });
  L.slice(0, MV.max).forEach(function (t) {
    if (t.date !== day) { out += (day ? '</div>' : '') + '<div class="day"><span>' + dateTxt(t.date) + '</span><span class="num">' + (sum[t.date] ? money(sum[t.date], true) : '') + '</span></div><div class="list">'; day = t.date; }
    out += txRow(t);
  });
  return out + '</div>' + (L.length > MV.max ? '<button class="btn soft" style="margin-top:16px" data-a="moremov">Ver más movimientos</button>' : '');
}
function sel(name, val, opts, label) { return '<select class="pill' + (val ? ' on' : '') + '" data-c="' + name + '" aria-label="' + label + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
V.movs = function () {
  var yms = {}; S.txs.forEach(function (t) { yms[t.date.slice(0, 7)] = 1; }); if (MV.ym) yms[MV.ym] = 1;
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  return top('Movimientos') + '<div class="pad"><label class="search">' + ic('search') + '<input id="q" type="search" placeholder="Buscar" aria-label="Buscar movimientos" value="' + esc(MV.q) + '"></label><div class="pills">' +
    [['', 'Todos'], ['in', 'Ingresos'], ['out', 'Gastos'], ['tr', 'Transferencias']].map(function (x) { return '<button class="pill" data-a="mvtype" data-v="' + x[0] + '" aria-pressed="' + (MV.type === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><div class="pills">' +
    sel('ym', MV.ym, [['', 'Todas las fechas']].concat(Object.keys(yms).sort().reverse().map(function (y) { return [y, cap(ymTxt(y))]; })), 'Mes') +
    sel('acc', MV.acc, [['', 'Todas las cuentas']].concat(S.accounts.map(function (a) { return [a.id, a.name]; })), 'Cuenta') +
    sel('cat', MV.cat, [['', 'Todas las categorías']].concat(S.cats.map(function (c) { return [c.id, c.name]; })), 'Categoría') + '</div><div id="ml">' + movList() + '</div></div>';
};
V.pend = function () {
  var L = openDebts(PK), done = S.debts.filter(function (d) { return d.kind === PK && !C.debtInfo(S, d).left; }), cob = PK === 'cobrar';
  var late = L.filter(function (d) { return C.debtInfo(S, d).state === 'late'; }).reduce(function (s, d) { return s + C.debtInfo(S, d).left; }, 0);
  function card(d) {
    var i = C.debtInfo(S, d);
    return '<div class="debt"><button class="h" data-a="debt" data-id="' + d.id + '"><span class="g"><b>' + esc(d.who) + '</b>' + (d.note ? '<br><span class="small mute">' + esc(d.note) + '</span>' : '') + '</span><b class="num">' + money(i.left || d.amount) + '</b></button>' +
      (i.paid && i.left ? '<div class="meter"><i style="width:' + Math.round(i.paid / d.amount * 100) + '%"></i></div><p class="small mute">' + (cob ? 'Cobrado ' : 'Pagado ') + money(i.paid) + ' de ' + money(d.amount) + '</p>' : '') +
      '<div class="ft" style="margin-top:12px"><span>' + dueTag(d) + (d.repeat ? ' <span class="tag">Cada mes</span>' : '') + '</span>' + (i.left ? '<button class="btn sm" data-a="pay" data-id="' + d.id + '">' + (cob ? 'Cobrar' : 'Pagar') + '</button>' : '') + '</div></div>';
  }
  return top('Pendientes', true, '<button class="ib" data-a="new-' + PK + '" aria-label="Agregar">' + ic('plus') + '</button>') + '<div class="pad"><div class="seg"><button data-a="pk" data-v="cobrar" aria-pressed="' + cob + '">Por cobrar</button><button data-a="pk" data-v="pagar" aria-pressed="' + !cob + '">Por pagar</button></div>' +
    '<div class="tiles"><div class="tile"><span>' + (cob ? 'Te deben' : 'Debes') + '</span><b class="num">' + money(C.pending(S, PK)) + '</b></div><div class="tile"><span>Vencido</span><b class="num ' + (late ? 'neg' : '') + '">' + money(late) + '</b></div></div>' +
    (L.length ? L.map(card).join('') : '<div class="debt">' + empty(cob ? 'hand' : 'check', cob ? 'Nadie te debe' : 'No tienes pagos pendientes', cob ? 'Anota lo que te deben y registra cada abono.' : 'Anota facturas, préstamos o pagos fijos.', 'new-' + PK, 'Agregar') + '</div>') +
    (done.length ? '<button class="lk" style="margin-top:14px" data-a="done">' + (SHOWDONE ? 'Ocultar' : 'Ver') + ' completados (' + done.length + ')</button>' + (SHOWDONE ? done.reverse().map(card).join('') : '') : '') + '</div>';
};

function nice(max) { var p = Math.pow(10, Math.floor(Math.log(max) / Math.LN10)), f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : 10) * p; }
function ax(v) { return S.hide ? '•••' : C.fmtShort(v, S.cur); }
function colChart(D) {
  var W = 340, H = 180, L = 42, B = 22, T = 8, h = H - B - T, max = nice(Math.max.apply(null, D.map(function (d) { return Math.max(d.in, d.out); }).concat([100]))), bw = (W - L) / D.length;
  var o = '';
  D.forEach(function (d, i) { if (i === ST.sel) o += '<rect class="sel" x="' + (L + i * bw + 2) + '" y="0" width="' + (bw - 4) + '" height="' + H + '" rx="10"/>'; });
  [0, .5, 1].forEach(function (f) { var y = T + h - f * h; o += '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + ax(max * f) + '</text>'; });
  D.forEach(function (d, i) {
    var cx = L + i * bw + bw / 2;
    [['in', cx - 15], ['out', cx + 1]].forEach(function (k) {
      var v = d[k[0]] / max * h; if (!v) return; v = Math.max(v, 2); var r = Math.min(4, v), y = T + h - v, x = k[1];
      o += '<path fill="var(--' + k[0] + ')" d="M' + x + ' ' + (T + h) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'H' + (x + 14 - r) + 'Q' + (x + 14) + ' ' + y + ' ' + (x + 14) + ' ' + (y + r) + 'V' + (T + h) + 'Z"/>';
    });
    o += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle">' + MES[+d.ym.slice(5) - 1].slice(0, 3) + '</text><rect class="hit" tabindex="0" role="button" data-a="ssel" data-v="' + i + '" x="' + (L + i * bw) + '" y="0" width="' + bw + '" height="' + H + '" aria-label="' + ymTxt(d.ym) + ': ingresos ' + money(d.in) + ', gastos ' + money(d.out) + '"/>';
  });
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Ingresos y gastos por mes">' + o + '</svg>';
}
function lineChart(D) {
  var W = 340, H = 140, L = 42, B = 22, T = 12, h = H - B - T, v = D.map(function (d) { return d.balance; }), lo = Math.min.apply(null, v.concat([0])), hi = Math.max.apply(null, v.concat([0]));
  hi = hi > 0 ? nice(hi) : 0; lo = lo < 0 ? -nice(-lo) : 0; if (hi === lo) hi = 100;
  var X = function (i) { return L + 14 + i * (W - L - 28) / (D.length - 1); }, Y = function (n) { return T + h - (n - lo) / (hi - lo) * h; }, o = '';
  [lo, (lo + hi) / 2, hi].forEach(function (n) { o += '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + Y(n) + '" y2="' + Y(n) + '"/><text x="' + (L - 6) + '" y="' + (Y(n) + 4) + '" text-anchor="end">' + ax(n) + '</text>'; });
  var pts = v.map(function (n, i) { return X(i) + ' ' + Y(n); });
  o += '<path d="M' + X(0) + ' ' + Y(0) + 'L' + pts.join('L') + 'L' + X(D.length - 1) + ' ' + Y(0) + 'Z" fill="var(--link)" opacity=".1"/><path d="M' + pts.join('L') + '" fill="none" stroke="var(--link)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  o += '<circle cx="' + X(ST.sel) + '" cy="' + Y(v[ST.sel]) + '" r="5" fill="var(--link)" stroke="var(--card)" stroke-width="2"/>';
  D.forEach(function (d, i) { var w = (W - L) / D.length; o += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + MES[+d.ym.slice(5) - 1].slice(0, 3) + '</text><rect class="hit" tabindex="0" role="button" data-a="ssel" data-v="' + i + '" x="' + (L + i * w) + '" y="0" width="' + w + '" height="' + H + '" aria-label="' + ymTxt(d.ym) + ': saldo ' + money(d.balance) + '"/>'; });
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Saldo al cierre de cada mes">' + o + '</svg>';
}
V.stats = function () {
  var D = C.series(S, ST.ym, 6, ST.acc), m = D[5], prev = D[4], s = D[ST.sel], cats = C.byCat(S, ST.ym, ST.type, ST.acc), tot = ST.type === 'in' ? m.in : m.out, now = C.today().slice(0, 7);
  var big = cats[0] ? cats[0].amount : 1, days = ST.ym === now ? +C.today().slice(8) : new Date(+ST.ym.slice(0, 4), +ST.ym.slice(5), 0).getDate();
  function cmp(k) { if (!prev[k]) return 'Sin datos del mes anterior'; var p = Math.round((m[k] - prev[k]) / prev[k] * 100); return p === 0 ? 'Igual que el mes anterior' : Math.abs(p) + ' % ' + (p > 0 ? 'más' : 'menos') + ' que el mes anterior'; }
  return top('Estadísticas') + '<div class="pad"><div class="mon"><button class="ib" data-a="ym" data-v="-1" aria-label="Mes anterior">' + ic('back') + '</button><b>' + ymTxt(ST.ym) + '</b><button class="ib" data-a="ym" data-v="1" aria-label="Mes siguiente"' + (ST.ym >= now ? ' disabled' : '') + '>' + ic('next') + '</button></div>' +
    '<div class="pills" style="margin-top:8px">' + sel('stacc', ST.acc, [['', 'Todas las cuentas']].concat(S.accounts.map(function (a) { return [a.id, a.name]; })), 'Cuenta') + '</div>' +
    '<div class="tiles" style="margin-top:8px"><div class="tile"><span><i class="dot k-in"></i>Ingresos</span><b class="num">' + money(m.in) + '</b><small>' + cmp('in') + '</small></div><div class="tile"><span><i class="dot k-out"></i>Gastos</span><b class="num">' + money(m.out) + '</b><small>' + cmp('out') + '</small></div>' +
    '<div class="tile"><span>' + (m.net < 0 ? 'Te faltó' : 'Te quedó') + '</span><b class="num ' + (m.net < 0 ? 'neg' : '') + '">' + money(Math.abs(m.net)) + '</b><small>' + (m.in ? (m.net >= 0 ? Math.round(m.net / m.in * 100) + ' % de tus ingresos' : 'Gastaste más de lo que ingresó') : 'Sin ingresos este mes') + '</small></div><div class="tile"><span>Gasto por día</span><b class="num">' + money(Math.round(m.out / days)) + '</b><small>Promedio de ' + days + (days === 1 ? ' día' : ' días') + '</small></div></div>' +
    '<div class="card" style="margin-top:12px"><div class="sh"><h2>Últimos 6 meses</h2><button class="lk" data-a="table">' + (ST.table ? 'Ver gráfico' : 'Ver tabla') + '</button></div>' +
    (ST.table ? '<div class="scr"><table><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Saldo</th></tr>' + D.map(function (d) { return '<tr><td>' + MES[+d.ym.slice(5) - 1].slice(0, 3) + '</td><td>' + money(d.in) + '</td><td>' + money(d.out) + '</td><td>' + money(d.balance) + '</td></tr>'; }).join('') + '</table></div>' :
      '<div class="leg"><span><i class="dot k-in"></i>Ingresos</span><span><i class="dot k-out"></i>Gastos</span></div>' + colChart(D) + '<div class="read" aria-live="polite"><b>' + ymTxt(s.ym) + '</b><span>Ingresos ' + money(s.in) + '</span><span>Gastos ' + money(s.out) + '</span></div>') + '</div>' +
    (ST.table ? '' : '<div class="card" style="margin-top:12px"><div class="sh"><h2>Evolución del saldo</h2></div>' + lineChart(D) + '<div class="read"><b>' + ymTxt(s.ym) + '</b><span>Saldo al cierre ' + money(s.balance) + '</span></div></div>') +
    '<div class="card" style="margin-top:12px"><div class="sh"><h2>Por categoría</h2></div><div class="seg"><button data-a="sttype" data-v="out" aria-pressed="' + (ST.type === 'out') + '">Gastos</button><button data-a="sttype" data-v="in" aria-pressed="' + (ST.type === 'in') + '">Ingresos</button></div><div style="margin-top:8px">' +
    (cats.length ? cats.map(function (x) { return '<div class="cb"><div class="l"><span>' + esc(find(S.cats, x.cat).name) + '</span><span class="num">' + money(x.amount) + ' <span class="mute">' + Math.round(x.amount / tot * 100) + ' %</span></span></div><div class="t"><i class="k-' + ST.type + '" style="width:' + (x.amount / big * 100) + '%"></i></div></div>'; }).join('') : '<p class="empty">No hay ' + (ST.type === 'in' ? 'ingresos' : 'gastos') + ' en ' + ymTxt(ST.ym) + '.</p>') + '</div></div></div>';
};
V.accounts = function () {
  var b = C.balances(S), off = S.accounts.filter(function (a) { return a.off; });
  return top('Mis cuentas', true, '<button class="ib" data-a="new-acc" aria-label="Agregar cuenta">' + ic('plus') + '</button>') + '<div class="pad"><p class="mute">Saldo total</p><p class="num" style="font-size:30px;font-weight:800;letter-spacing:-.02em">' + money(C.total(S)) + '</p>' + activeAcc().map(function (a) { return bank(a, b[a.id], true); }).join('') +
    '<button class="btn" style="margin-top:16px" data-a="new-acc">' + ic('plus') + 'Agregar cuenta</button>' + (off.length ? '<div class="sec"><div class="sh"><h2>Archivadas</h2></div><div class="list">' + off.map(function (a) { return '<button class="row" data-a="acc" data-id="' + a.id + '"><span class="chip cx">' + ic('bank') + '</span><span class="g"><b>' + esc(a.name) + '</b></span></button>'; }).join('') + '</div></div>' : '') + '</div>';
};
V.cats = function () {
  function L(t) { return '<div class="list">' + S.cats.filter(function (c) { return c.type === t; }).map(function (c) { return '<button class="row" data-a="cat" data-id="' + c.id + '">' + catChip(c) + '<span class="g"><b>' + esc(c.name) + '</b></span>' + ic('next') + '</button>'; }).join('') + '</div>'; }
  return top('Categorías', true, '<button class="ib" data-a="new-cat" aria-label="Agregar categoría">' + ic('plus') + '</button>') + '<div class="pad"><div class="sh"><h2>Gastos</h2></div>' + L('out') + '<div class="sh" style="margin-top:14px"><h2>Ingresos</h2></div>' + L('in') + '</div>';
};
V.budgets = function () {
  var ym = C.today().slice(0, 7), sp = {}; C.byCat(S, ym, 'out').forEach(function (x) { sp[x.cat] = x.amount; });
  var L = S.cats.filter(function (c) { return S.budgets[c.id]; });
  return top('Presupuestos', true, '<button class="ib" data-a="new-bud" aria-label="Agregar presupuesto">' + ic('plus') + '</button>') + '<div class="pad"><p class="mute">Límite de gasto por categoría para ' + ymTxt(ym) + '.</p>' + (L.length ? L.map(function (c) {
    var u = sp[c.id] || 0, x = S.budgets[c.id], p = Math.round(u / x * 100);
    return '<div class="debt"><button class="h" style="align-items:center" data-a="bud" data-id="' + c.id + '">' + catChip(c) + '<span class="g"><b>' + esc(c.name) + '</b><br><span class="small mute">' + money(u) + ' de ' + money(x) + '</span></span><b>' + p + ' %</b></button><div class="meter"><i class="' + (u > x ? 'over' : '') + '" style="width:' + Math.min(100, p) + '%"></i></div>' + (u > x ? '<span class="tag late">' + ic('alert') + 'Te pasaste ' + money(u - x) + '</span>' : '<span class="small mute">Te quedan ' + money(x - u) + '</span>') + '</div>';
  }).join('') : '<div class="debt">' + empty('gauge', 'Sin presupuestos', 'Pon un límite mensual y mira cuánto te queda.', 'new-bud', 'Agregar') + '</div>') + '</div>';
};
V.goals = function () {
  return top('Metas de ahorro', true, '<button class="ib" data-a="new-goal" aria-label="Agregar meta">' + ic('plus') + '</button>') + '<div class="pad"><p class="mute">Lleva la cuenta de lo que apartas. No cambia el saldo de tus cuentas.</p>' + (S.goals.length ? S.goals.map(function (g) {
    var p = Math.min(100, Math.floor(g.saved / g.target * 100));
    return '<div class="debt"><button class="h" data-a="goal" data-id="' + g.id + '"><span class="g"><b>' + esc(g.name) + '</b><br><span class="small mute">' + money(g.saved) + ' de ' + money(g.target) + '</span></span><b>' + p + ' %</b></button><div class="meter"><i style="width:' + p + '%"></i></div><div class="ft"><span class="small mute">' + (g.saved >= g.target ? 'Meta cumplida' : 'Faltan ' + money(g.target - g.saved)) + '</span><button class="btn sm" data-a="goaladd" data-id="' + g.id + '">Aportar</button></div></div>';
  }).join('') : '<div class="debt">' + empty('target', 'Sin metas todavía', 'Un viaje, un fondo de emergencia, un equipo nuevo.', 'new-goal', 'Agregar') + '</div>') + '</div>';
};
V.more = function () {
  function r(a, i, t, d, p) { return '<button class="row" data-a="' + a + '"' + (p ? ' data-p="' + p + '"' : '') + '><span class="chip cx">' + ic(i) + '</span><span class="g"><b>' + t + '</b><small>' + d + '</small></span>' + ic('next') + '</button>'; }
  return top('Menú', true) + '<div class="pad"><div class="list">' + r('go', 'bank', 'Mis cuentas', 'Bancos, efectivo y tarjetas', 'accounts') + r('go', 'clock', 'Por cobrar y por pagar', 'Deudas y pagos fijos', 'pend') + r('go', 'user', 'Clientes', 'Datos para tus facturas', 'clients') + r('go', 'tag', 'Categorías', 'Organiza ingresos y gastos', 'cats') + r('go', 'gauge', 'Presupuestos', 'Límites de gasto por mes', 'budgets') + r('go', 'target', 'Metas de ahorro', 'Sigue tu progreso', 'goals') + r('go', 'gear', 'Configuración', 'Facturas, correo, pantallas y datos', 'set') + '</div></div>';
};

/* ---------- formularios ---------- */
function field(k, label, inner, hint) { return '<div class="f" data-f="' + k + '"><label for="f-' + k + '">' + label + '</label>' + inner + (hint ? '<p class="hint">' + hint + '</p>' : '') + '<p class="e" role="alert"></p></div>'; }
function gfield(k, label, inner) { return '<div class="f" data-f="' + k + '" role="radiogroup" aria-label="' + label.replace(/<[^>]*>/g, '') + '"><span class="lab">' + label + '</span>' + inner + '<p class="e" role="alert"></p></div>'; }
function amountF(v, label) { return '<div class="f" data-f="amount"><label for="f-amount">' + (label || 'Importe') + '</label><div class="big"><span>' + C.CUR[S.cur][0].trim() + '</span><input id="f-amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="0" maxlength="20" value="' + esc(v) + '"></div><p class="hint" id="pv"></p><p class="e" role="alert"></p></div>'; }
function text(k, v, ph, max, more) { return '<input class="in" id="f-' + k + '" name="' + k + '" autocomplete="off" maxlength="' + (max || 60) + '" placeholder="' + (ph || '') + '" value="' + esc(v) + '" ' + (more || '') + '>'; }
function dateI(k, v, max) { return '<input class="in" type="date" id="f-' + k + '" name="' + k + '" value="' + esc(v) + '" min="2000-01-01" ' + (max ? 'max="' + max + '"' : 'max="2099-12-31"') + '>'; }
function accPick(k, v, bal) {
  return '<div class="pick">' + S.accounts.filter(function (a) { return !a.off || a.id === v; }).map(function (a) { return '<label><input type="radio" name="' + k + '" value="' + a.id + '"' + (a.id === v ? ' checked' : '') + '><span class="o">' + esc(a.name) + '<small class="num">' + money(bal[a.id]) + '</small></span></label>'; }).join('') + '</div>';
}
function catPick(type, v) { return '<div class="pick wrap">' + S.cats.filter(function (c) { return c.type === type; }).map(function (c) { return '<label><input type="radio" name="cat" value="' + c.id + '"' + (c.id === v ? ' checked' : '') + '><span class="o">' + catChip(c) + esc(c.name) + '</span></label>'; }).join('') + '</div>'; }
function shell(title, body) { return '<div class="shh"><h2 id="st">' + title + '</h2><button type="button" class="ib" data-a="close" aria-label="Cerrar">' + ic('x') + '</button></div>' + body; }
var OPT = ' <span class="opt">(opcional)</span>';

var F = {};
F.add = function () {
  return shell('¿Qué quieres anotar?', '<div class="menu">' + [['new-in', 'down', 'c2', 'Ingreso', 'Dinero que recibiste'], ['new-out', 'up', 'c1', 'Gasto', 'Dinero que pagaste'], ['new-tr', 'swap', 'c0', 'Transferencia', 'Entre tus propias cuentas'], ['new-inv', 'bill', 'c5', 'Factura', 'Envíala por correo o WhatsApp'], ['new-cobrar', 'hand', 'c6', 'Por cobrar', 'Alguien te debe'], ['new-pagar', 'clock', 'c3', 'Por pagar', 'Una factura o deuda']].map(function (x) { return '<button data-a="' + x[0] + '"><span class="chip ' + x[2] + '">' + ic(x[1]) + '</span><span>' + x[3] + '<small>' + x[4] + '</small></span></button>'; }).join('') + '</div>');
};
F.tx = function (d) {
  var bal = C.balances(S), isT = d.type === 'tr', isIn = d.type === 'in', fi = d.inv && find(S.invoices, d.inv), debt = fi ? { who: fi.client.name } : d.debt && find(S.debts, d.debt);
  var title = debt ? (isIn ? 'Cobro de ' : 'Pago a ') + esc(debt.who) : d.id ? 'Editar movimiento' : isT ? 'Transferir' : isIn ? 'Nuevo ingreso' : 'Nuevo gasto';
  return shell(title, '<form data-form="tx" novalidate>' + (debt ? '' : '<div class="seg">' + [['out', 'Gasto'], ['in', 'Ingreso'], ['tr', 'Transferencia']].map(function (x) { return '<button type="button" data-a="txtype" data-v="' + x[0] + '" aria-pressed="' + (d.type === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>') +
    amountF(d.raw) + gfield('acc', isT ? 'Desde la cuenta' : isIn ? '¿A qué cuenta llegó?' : '¿De qué cuenta salió?', accPick('acc', d.acc, bal)) +
    (isT ? (activeAcc().length < 2 ? '<p class="note" style="margin-top:14px">Necesitas al menos dos cuentas para transferir. Agrega otra en Mis cuentas.</p>' : gfield('to', 'A la cuenta', accPick('to', d.to, bal))) : gfield('cat', 'Categoría', catPick(d.type, d.cat)) + field('who', (isIn ? 'Recibido de' : 'Pagado a') + OPT, text('who', d.who, isIn ? 'Persona o empresa' : 'Persona o comercio'))) +
    field('date', 'Fecha', dateI('date', d.date, C.today())) + field('note', 'Nota' + OPT, text('note', d.note, '', 140)) + '<div class="btns">' + (d.id ? '<button type="button" class="btn bad" data-a="deltx" data-id="' + d.id + '">Eliminar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>');
};
F.debt = function (d) {
  var cob = d.kind === 'cobrar', hist = d.id ? sorted().filter(function (t) { return t.debt === d.id; }) : [], left = d.id ? C.debtInfo(S, find(S.debts, d.id)).left : 0;
  return shell((d.id ? 'Editar ' : 'Nueva ') + 'cuenta por ' + d.kind, '<form data-form="debt" novalidate>' + (left ? '<button type="button" class="btn" data-a="pay" data-id="' + d.id + '">' + (cob ? 'Registrar cobro' : 'Registrar pago') + ' (quedan ' + money(left) + ')</button>' : '') +
    field('who', cob ? '¿Quién te debe?' : '¿A quién le debes?', text('who', d.who, cob ? 'Nombre de la persona' : 'Persona, empresa o servicio')) + amountF(d.raw, 'Importe total') + field('due', 'Fecha de vencimiento', dateI('due', d.due)) + gfield('cat', 'Categoría', catPick(cob ? 'in' : 'out', d.cat)) + field('note', 'Nota' + OPT, text('note', d.note, '', 140)) +
    '<label class="sw-row"><span class="g"><b>Repetir cada mes</b><br><span class="small mute">Al completarla se crea la del mes siguiente</span></span><input type="checkbox" class="toggle" name="repeat"' + (d.repeat ? ' checked' : '') + '></label>' +
    (hist.length ? '<div class="sh"><h2>Abonos</h2></div><div class="list">' + hist.map(txRow).join('') + '</div>' : '') + '<div class="btns">' + (d.id ? '<button type="button" class="btn bad" data-a="deldebt" data-id="' + d.id + '">Eliminar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>');
};
F.acc = function (d) {
  var used = d.id && S.txs.some(function (t) { return t.acc === d.id || t.to === d.id; }), cr = d.type === 'credito';
  return shell(d.id ? 'Editar cuenta' : 'Nueva cuenta', '<form data-form="acc" novalidate>' + (d.id ? '<button type="button" class="btn soft" data-a="accmovs" data-id="' + d.id + '">' + ic('list') + 'Ver sus movimientos</button>' : '') + field('name', 'Nombre o banco', text('name', d.name, 'Por ejemplo, mi banco de ahorros', 30)) +
    field('type', 'Tipo', '<select class="in" id="f-type" name="type" data-c="acctype">' + Object.keys(ACC).map(function (k) { return '<option value="' + k + '"' + (k === d.type ? ' selected' : '') + '>' + ACC[k][0] + '</option>'; }).join('') + '</select>') +
    amountF(d.raw, cr ? 'Deuda al empezar' : 'Saldo al empezar') + field('last4', 'Últimos 4 números' + OPT, text('last4', d.last4, '', 4, 'inputmode="numeric"'), 'Solo para reconocerla. No escribas el número completo.') +
    gfield('color', 'Color', '<div class="pick">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<label><input type="radio" name="color" value="' + i + '" aria-label="Color ' + (i + 1) + '"' + (d.color === i ? ' checked' : '') + '><span class="o sw b' + i + '"></span></label>'; }).join('') + '</div>') +
    '<div class="btns">' + (d.id ? d.off ? '<button type="button" class="btn soft" data-a="unarch" data-id="' + d.id + '">Reactivar</button>' : '<button type="button" class="btn bad" data-a="delacc" data-id="' + d.id + '">' + (used ? 'Archivar' : 'Eliminar') + '</button>' : '') + '<button class="btn sun">Guardar</button></div></form>');
};
F.cat = function (d) {
  return shell(d.id ? 'Editar categoría' : 'Nueva categoría', '<form data-form="cat" novalidate>' + (d.id ? '' : '<div class="seg"><button type="button" data-a="cattype" data-v="out" aria-pressed="' + (d.type === 'out') + '">Gasto</button><button type="button" data-a="cattype" data-v="in" aria-pressed="' + (d.type === 'in') + '">Ingreso</button></div>') + field('name', 'Nombre', text('name', d.name, '', 24)) +
    gfield('icon', 'Icono', '<div class="pick wrap" style="grid-template-columns:repeat(6,1fr)">' + ICONS.map(function (i) { return '<label><input type="radio" name="icon" value="' + i + '" aria-label="' + i + '"' + (i === d.icon ? ' checked' : '') + '><span class="o" style="display:grid;place-items:center">' + ic(i) + '</span></label>'; }).join('') + '</div>') +
    gfield('color', 'Color', '<div class="pick">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<label><input type="radio" name="color" value="' + i + '" aria-label="Color ' + (i + 1) + '"' + (d.color === i ? ' checked' : '') + '><span class="o sw c' + i + '"></span></label>'; }).join('') + '</div>') +
    '<div class="btns">' + (d.id && d.id !== 'g-otros' && d.id !== 'i-otros' ? '<button type="button" class="btn bad" data-a="delcat" data-id="' + d.id + '">Eliminar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>');
};
F.bud = function (d) { return shell('Presupuesto mensual', '<form data-form="bud" novalidate>' + amountF(d.raw, 'Límite por mes') + gfield('cat', 'Categoría', catPick('out', d.cat)) + '<div class="btns">' + (d.id ? '<button type="button" class="btn bad" data-a="delbud" data-id="' + d.id + '">Quitar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>'); };
F.goal = function (d) { return shell(d.id ? 'Editar meta' : 'Nueva meta', '<form data-form="goal" novalidate>' + field('name', '¿Para qué ahorras?', text('name', d.name, '', 40)) + amountF(d.raw, '¿Cuánto necesitas?') + '<div class="btns">' + (d.id ? '<button type="button" class="btn bad" data-a="delgoal" data-id="' + d.id + '">Eliminar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>'); };
F.goaladd = function (d) { return shell(esc(find(S.goals, d.id).name), '<form data-form="goaladd" novalidate><div class="seg"><button type="button" data-a="gdir" data-v="1" aria-pressed="' + (d.dir === 1) + '">Aportar</button><button type="button" data-a="gdir" data-v="-1" aria-pressed="' + (d.dir === -1) + '">Retirar</button></div>' + amountF(d.raw) + '<div class="btns"><button class="btn sun">Guardar</button></div></form>'); };
F.prefs = function (d) {
  return shell('Nombre, moneda y tema', '<form data-form="prefs" novalidate>' + field('name', 'Tu nombre' + OPT, text('name', d.name, '', 24)) + field('cur', 'Moneda', curSel(d.cur), 'Cambia el símbolo. Los importes no se convierten.') +
    gfield('theme', 'Tema', '<div class="pick">' + [['auto', 'Como el móvil'], ['light', 'Claro'], ['dark', 'Oscuro']].map(function (x) { return '<label><input type="radio" name="theme" value="' + x[0] + '"' + (d.theme === x[0] ? ' checked' : '') + '><span class="o">' + x[1] + '</span></label>'; }).join('') + '</div>') + '<div class="btns"><button class="btn sun">Guardar</button></div></form>');
};
F.confirm = function (d) { return shell(d.title, '<p>' + d.text + '</p><div class="btns"><button class="btn soft" data-a="close">Cancelar</button><button class="btn bad" data-a="yes">' + d.yes + '</button></div>'); };
function curSel(v) { return '<select class="in" id="f-cur" name="cur">' + Object.keys(C.CUR).map(function (k) { return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + C.CUR[k][4] + ' (' + k + ')</option>'; }).join('') + '</select>'; }

/* ---------- dibujado ---------- */
function render() {
  theme();
  var app = $('#app');
  if (!unlocked) { app.innerHTML = lockView(); return; }
  if (!S) { app.innerHTML = welcome(); return; }
  var r = R[R.length - 1], v = $('#view'), keep = v && v.getAttribute('data-p') === r.p ? v.scrollTop : 0;
  var tabs = [['home', 'home', 'Inicio'], ['movs', 'list', 'Movimientos'], ['', 'plus', 'Agregar'], ['fact', 'bill', 'Facturas'], ['stats', 'chart', 'Estadísticas']];
  app.innerHTML = '<main id="view" data-p="' + r.p + '">' + V[r.p](r) + '</main><nav>' + tabs.map(function (t) { return t[0] ? '<button data-a="tab" data-p="' + t[0] + '"' + (r.p === t[0] || (t[0] === 'fact' && r.p === 'fdet') ? ' aria-current="page"' : '') + '>' + ic(t[1]) + t[2] + '</button>' : '<button class="add" data-a="add"><i>' + ic('plus') + '</i>' + t[2] + '</button>'; }).join('') + '</nav>';
  $('#view').scrollTop = keep;
  drawSheet(true);
}
function drawSheet(still) {
  var o = $('.scrim'), pos = o ? $('.sheet', o).scrollTop : 0; if (o) o.remove();
  $('#app').querySelectorAll('main,nav').forEach(function (e) { if (sheets.length) e.setAttribute('inert', ''); else e.removeAttribute('inert'); });
  if (!sheets.length) return;
  var s = sheets[sheets.length - 1], d = document.createElement('div');
  d.className = 'scrim' + (still ? ' still' : ''); d.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="st">' + F[s.f](s.d) + '</div>';
  $('#app').appendChild(d); if (still) $('.sheet').scrollTop = pos; preview();
}
function open(f, d) { sheets.push({ f: f, d: d || {} }); drawSheet(); }
function closeAll() { sheets = []; render(); }
function pull() { // guarda en el borrador lo escrito hasta ahora
  var f = $('.sheet form'), s = sheets[sheets.length - 1]; if (!f || !s) return s && s.d;
  Array.prototype.forEach.call(f.elements, function (e) {
    if (!e.name) return;
    var it = /^(\w+)\.(\d+)$/.exec(e.name); if (it) { s.d.items[+it[2]][it[1]] = e.type === 'checkbox' ? e.checked : e.value.trim(); return; }
    if (e.type === 'radio') { if (e.checked) s.d[e.name] = e.name === 'color' ? +e.value : e.value; }
    else if (e.type === 'checkbox') s.d[e.name] = e.checked;
    else if (e.name === 'amount') s.d.raw = e.value; else s.d[e.name] = e.value.trim();
  });
  return s.d;
}
function preview() {
  var i = $('#f-amount'), p = $('#pv'); if (!i || !p) return;
  var v = C.parseAmount(i.value, S.cur), s = sheets[sheets.length - 1], t = i.value ? v === null ? '' : 'Se guardará ' + C.fmt(v, S.cur) : '';
  if (s.f === 'tx' && v > 0 && s.d.type !== 'in') {
    var c = $('.sheet input[name=acc]:checked'), a = c && find(S.accounts, c.value), old = s.d.id && find(S.txs, s.d.id);
    if (a && a.type !== 'credito') { var b = C.balances(S)[a.id]; if (old && old.acc === a.id) b += old.type === 'in' ? -old.amount : old.amount; if (b - v < 0) t += '. La cuenta quedará en ' + C.fmt(b - v, S.cur); }
  }
  p.textContent = t;
}
function errors(e) {
  var first = null;
  document.querySelectorAll('.sheet .f, .lock .f').forEach(function (f) { var k = f.getAttribute('data-f'); f.classList.toggle('err', !!e[k]); var p = $('.e', f); if (p) p.textContent = e[k] || ''; if (e[k] && !first) first = f; });
  if (first) { first.scrollIntoView({ block: 'center' }); var i = $('input,select', first); if (i && i.type !== 'radio') i.focus({ preventScroll: true }); }
  return !!first;
}

function lockView() {
  var k = N.lockInfo();
  return '<div class="lock">' + FLOW + '<div class="logo">' + LOGO + 'ECUAFIN</div><h1>' + esc(UI.title || 'Tu dinero, claro y contigo') + '</h1><p class="sub">' + (k === 'none' ? 'Tu móvil no tiene un bloqueo de pantalla. Configúralo para proteger tus datos.' : esc(UI.sub == null ? 'Entra con la misma seguridad que usa tu móvil.' : UI.sub)) + '</p><span style="margin:auto"></span><p class="msg" role="alert"></p>' +
    (k === 'none' ? '<button class="btn sun" data-a="security">Configurar bloqueo</button><button class="btn" data-a="auth">Entrar sin protección</button>' :
      k === 'bio' ? '<button class="btn sun" data-a="auth">Entrar con huella</button><button class="btn" data-a="authpin">Usar PIN, patrón o contraseña</button>' : '<button class="btn sun" data-a="authpin">Entrar con la clave del móvil</button>') + '<p class="own">© ' + new Date().getFullYear() + ' ECUAFIN · by Felipe Alarcón</p></div>';
}
function welcome() {
  return '<div class="lock"><div class="logo">' + LOGO + 'ECUAFIN</div><h1 style="font-size:30px">Empecemos con lo básico</h1><form data-form="start" novalidate style="color:var(--ink)"><div style="color:#fff">' +
    '<div class="f" data-f="name"><label for="f-name">Tu nombre <span style="font-weight:400">(opcional)</span></label><input class="in" style="color:var(--ink)" id="f-name" name="name" maxlength="24" autocomplete="off"></div>' +
    '<div class="f" data-f="cur"><label for="f-cur">Moneda</label>' + curSel(C.guessCurrency(navigator.language)).replace('class="in"', 'class="in" style="color:var(--ink)"') + '</div>' +
    '<div class="f" data-f="acc"><label for="f-acc">Tu primera cuenta o banco</label><input class="in" style="color:var(--ink)" id="f-acc" name="acc" maxlength="30" placeholder="Por ejemplo, Efectivo" autocomplete="off"><p class="e" style="color:#ffe08a" role="alert"></p></div>' +
    '<div class="f" data-f="amount"><label for="f-amount0">¿Cuánto tienes en ella?</label><input class="in" style="color:var(--ink)" id="f-amount0" name="amount" inputmode="decimal" placeholder="0" maxlength="20" autocomplete="off"><p class="e" style="color:#ffe08a" role="alert"></p></div></div><button class="btn sun">Empezar</button><button type="button" class="btn" style="color:#fff" data-a="import">Recuperar una copia</button></form></div>';
}

/* ---------- acciones ---------- */
function newTx(type, x) {
  var L = activeAcc();
  if (!L.length) { open('acc', blankAcc()); toast('Primero agrega una cuenta'); return; }
  var last = S.txs[S.txs.length - 1], a = last && L.some(function (q) { return q.id === last.acc; }) ? last.acc : L[0].id;
  var d = { type: type, raw: '', acc: a, to: '', cat: '', who: '', note: '', date: C.today() }; for (var k in x || {}) d[k] = x[k];
  open('tx', d);
}
function blankAcc() { return { name: '', type: 'ahorros', raw: '', last4: '', color: S.accounts.length % 8 }; }
function newDebt(k) { open('debt', { kind: k, who: '', raw: '', due: C.addDays(C.today(), 7), cat: k === 'cobrar' ? 'i-cobros' : 'g-serv', note: '', repeat: false }); if (!find(S.cats, k === 'cobrar' ? 'i-cobros' : 'g-serv')) sheets[sheets.length - 1].d.cat = k === 'cobrar' ? 'i-otros' : 'g-otros'; }
function ask(title, txt, yes, fn) { open('confirm', { title: title, text: txt, yes: yes, fn: fn }); }
function drop(k, id) { S[k] = S[k].filter(function (x) { return x.id !== id; }); }
function copyOf(o) { return JSON.parse(JSON.stringify(o)); }
function go(p) { R.push({ p: p }); render(); $('#view').scrollTop = 0; }

var A = {
  auth: function () { N.auth(); }, authpin: function () { N.authPin(); },
  pcobrar: function () { PK = 'cobrar'; go('pend'); }, ppagar: function () { PK = 'pagar'; go('pend'); }, gclients: function () { go('clients'); }, gset: function () { go('set'); }, security: function () { N.openSecurity(); },
  tab: function (e) { var p = e.getAttribute('data-p'); R = p === 'home' ? [{ p: p }] : [{ p: 'home' }, { p: p }]; if (p === 'stats') { ST.ym = C.today().slice(0, 7); ST.sel = 5; } render(); $('#view').scrollTop = 0; },
  go: function (e) { go(e.getAttribute('data-p')); }, back: function () { window.onBack(); }, close: function () { sheets.pop(); drawSheet(true); },
  hide: function () { commit(function () { S.hide = !S.hide; }); render(); },
  add: function () { open('add'); },
  'new-in': function () { sheets = []; newTx('in'); }, 'new-out': function () { sheets = []; newTx('out'); }, 'new-tr': function () { sheets = []; newTx('tr'); },
  'new-cobrar': function () { sheets = []; newDebt('cobrar'); }, 'new-pagar': function () { sheets = []; newDebt('pagar'); },
  'new-acc': function () { open('acc', blankAcc()); }, 'new-cat': function () { open('cat', { type: 'out', name: '', icon: 'tag', color: 0 }); },
  'new-bud': function () { open('bud', { raw: '', cat: '' }); }, 'new-goal': function () { open('goal', { name: '', raw: '' }); },
  tx: function (e) { var d = copyOf(find(S.txs, e.getAttribute('data-id'))); d.raw = C.plain(d.amount, S.cur); open('tx', d); },
  txtype: function (e) { var d = pull(); d.type = e.getAttribute('data-v'); d.cat = ''; drawSheet(true); },
  cattype: function (e) { pull().type = e.getAttribute('data-v'); drawSheet(true); },
  gdir: function (e) { pull().dir = +e.getAttribute('data-v'); drawSheet(true); },
  debt: function (e) { var d = copyOf(find(S.debts, e.getAttribute('data-id'))); d.raw = C.plain(d.amount, S.cur); open('debt', d); },
  pay: function (e) { var d = find(S.debts, e.getAttribute('data-id')); sheets = []; newTx(d.kind === 'cobrar' ? 'in' : 'out', { debt: d.id, raw: C.plain(C.debtInfo(S, d).left, S.cur), cat: d.cat, who: d.who }); },
  acc: function (e) { var d = copyOf(find(S.accounts, e.getAttribute('data-id'))); d.raw = d.type === 'credito' ? C.plain(-d.initial, S.cur) : C.plain(d.initial, S.cur); open('acc', d); },
  accmovs: function (e) { MV = { q: '', type: '', acc: e.getAttribute('data-id'), cat: '', ym: '', max: 80 }; sheets = []; go('movs'); },
  cat: function (e) { open('cat', copyOf(find(S.cats, e.getAttribute('data-id')))); },
  bud: function (e) { var i = e.getAttribute('data-id'); open('bud', { id: i, cat: i, raw: C.plain(S.budgets[i], S.cur) }); },
  goal: function (e) { var g = copyOf(find(S.goals, e.getAttribute('data-id'))); g.raw = C.plain(g.target, S.cur); open('goal', g); },
  goaladd: function (e) { open('goaladd', { id: e.getAttribute('data-id'), raw: '', dir: 1 }); },
  mvtype: function (e) { MV.type = e.getAttribute('data-v'); MV.max = 80; render(); }, moremov: function () { MV.max += 80; $('#ml').innerHTML = movList(); },
  pk: function (e) { PK = e.getAttribute('data-v'); render(); }, done: function () { SHOWDONE = !SHOWDONE; render(); },
  ym: function (e) { ST.ym = C.addYm(ST.ym, +e.getAttribute('data-v')); ST.sel = 5; render(); }, ssel: function (e) { ST.sel = +e.getAttribute('data-v'); render(); },
  sttype: function (e) { ST.type = e.getAttribute('data-v'); render(); }, table: function () { ST.table = !ST.table; render(); },
  prefs: function () { open('prefs', { name: S.name, cur: S.cur, theme: S.theme }); },
  locknow: function () { if (DEMO) { unlocked = false; render(); } else if (N.lock) N.lock(); else window.onLock(); },
  yes: function () { var f = sheets.pop().d.fn; f(); },
  deltx: function (e) { var i = e.getAttribute('data-id'), t = find(S.txs, i); ask('¿Eliminar este movimiento?', 'El saldo de la cuenta se ajustará.' + (t.debt || t.inv ? ' El importe volverá a quedar pendiente.' : ''), 'Eliminar', function () { commit(function () { drop('txs', i); }, 'Movimiento eliminado'); closeAll(); }); },
  deldebt: function (e) { var i = e.getAttribute('data-id'); ask('¿Eliminar esta cuenta pendiente?', 'Los abonos ya registrados seguirán en tus movimientos.', 'Eliminar', function () { commit(function () { S.txs.forEach(function (t) { if (t.debt === i) delete t.debt; }); drop('debts', i); }, 'Cuenta pendiente eliminada'); closeAll(); }); },
  delacc: function (e) {
    var i = e.getAttribute('data-id'), used = S.txs.some(function (t) { return t.acc === i || t.to === i; });
    if (used && C.balances(S)[i] !== 0) { toast('Para archivarla, deja su saldo en cero con una transferencia.'); return; }
    ask(used ? '¿Archivar esta cuenta?' : '¿Eliminar esta cuenta?', used ? 'No aparecerá al anotar movimientos. Su historial se conserva.' : 'No tiene movimientos.', used ? 'Archivar' : 'Eliminar', function () { commit(function () { if (used) find(S.accounts, i).off = true; else drop('accounts', i); if (MV.acc === i) MV.acc = ''; if (ST.acc === i) ST.acc = ''; }, used ? 'Cuenta archivada' : 'Cuenta eliminada'); closeAll(); });
  },
  unarch: function (e) { var i = e.getAttribute('data-id'); commit(function () { delete find(S.accounts, i).off; }, 'Cuenta reactivada'); closeAll(); },
  delcat: function (e) {
    var i = e.getAttribute('data-id'), c = find(S.cats, i), o = c.type === 'in' ? 'i-otros' : 'g-otros';
    ask('¿Eliminar la categoría ' + esc(c.name) + '?', 'Sus movimientos pasarán a ' + esc(find(S.cats, o).name) + '.', 'Eliminar', function () { commit(function () { S.txs.concat(S.debts).forEach(function (t) { if (t.cat === i) t.cat = o; }); delete S.budgets[i]; drop('cats', i); if (MV.cat === i) MV.cat = ''; }, 'Categoría eliminada'); closeAll(); });
  },
  delbud: function (e) { var i = e.getAttribute('data-id'); commit(function () { delete S.budgets[i]; }, 'Presupuesto quitado'); closeAll(); },
  delgoal: function (e) { var i = e.getAttribute('data-id'); ask('¿Eliminar esta meta?', 'Tus cuentas no cambian.', 'Eliminar', function () { commit(function () { drop('goals', i); }, 'Meta eliminada'); closeAll(); }); },
  backup: function () { N.exportFile('ecuafin-copia-' + C.today() + '.json', 'application/json', JSON.stringify(S)); },
  csv: function () { N.exportFile('ecuafin-movimientos-' + C.today() + '.csv', 'text/csv', C.csv(S)); },
  'import': function () { N.importFile(); },
  wipe: function () { ask('¿Borrar todos los datos?', 'Se borrarán tus cuentas, movimientos y pendientes. No se puede deshacer, salvo que tengas una copia de seguridad.', 'Borrar todo', function () { var ok = DEMO; try { ok = ok || N.save(''); } catch (e) { ok = false; } if (!ok) { toast('No se pudo borrar. Inténtalo otra vez.'); render(); return; } S = null; saved = ''; sheets = []; UI = {}; SIM.pass = false; SIM.box = {}; reset(); render(); }); },
  usebak: function () { try { S = load(N.loadBackup()); saved = JSON.stringify(S); commit(function () {}, 'Datos recuperados'); render(); } catch (e) { toast('No hay una copia interna válida.'); } }
};
function load(t) { return X.check(C.restore(t)); }
function reset() { FV = { st: '', q: '' }; R = [{ p: 'home' }]; MV = { q: '', type: '', acc: '', cat: '', ym: '', max: 80 }; ST.acc = ''; }

var SUB = {
  tx: function (d) {
    var t = { type: d.type, amount: C.parseAmount(d.raw, S.cur), acc: d.acc, date: d.date, who: d.type === 'tr' ? '' : d.who, note: d.note };
    if (d.type === 'tr') t.to = d.to; else t.cat = d.cat; if (d.debt) t.debt = d.debt; if (d.inv) t.inv = d.inv; if (d.id) t.id = d.id;
    var te = C.checkTx(S, t), fi = t.inv && find(S.invoices, t.inv);
    if (fi && !te.amount) { var old = d.id ? find(S.txs, d.id).amount : 0, lim = X.totals(fi).total - X.paid(S, fi) + old; if (t.amount > lim) te.amount = 'Supera lo pendiente: ' + C.fmt(lim, S.cur); }
    if (errors(te)) return;
    var next = null;
    var ok = commit(function () { if (d.id) S.txs[S.txs.indexOf(find(S.txs, d.id))] = t; else { t.id = C.id(); S.txs.push(t); } if (t.debt) next = C.rollDebt(S, t.debt); });
    if (ok) { closeAll(); toast(next ? 'Guardado. Se creó la del ' + dateTxt(next.due) : 'Guardado'); }
  },
  debt: function (d) {
    var n = { id: d.id, kind: d.kind, who: d.who, amount: C.parseAmount(d.raw, S.cur), due: d.due, cat: d.cat, note: d.note, repeat: !!d.repeat };
    if (errors(C.checkDebt(S, n))) return;
    var ok = commit(function () { if (d.id) { var o = find(S.debts, d.id); if (o.due !== n.due) delete o.day; for (var k in n) o[k] = n[k]; } else { n.id = C.id(); S.debts.push(n); } });
    if (ok) { PK = d.kind; closeAll(); toast('Guardado'); }
  },
  acc: function (d) {
    var v = d.raw ? C.parseAmount(d.raw, S.cur) : 0, e = {};
    if (!d.name) e.name = 'Escribe un nombre'; if (v === null) e.amount = 'Escribe un importe válido'; if (d.last4 && !/^\d{4}$/.test(d.last4)) e.last4 = 'Escribe los 4 últimos números o déjalo vacío';
    if (errors(e)) return;
    var n = { name: d.name, type: d.type, last4: d.last4, color: +d.color, initial: d.type === 'credito' ? -v || 0 : v };
    if (commit(function () { if (d.id) { var o = find(S.accounts, d.id); for (var k in n) o[k] = n[k]; } else { n.id = C.id(); S.accounts.push(n); } })) { closeAll(); toast('Cuenta guardada'); }
  },
  cat: function (d) {
    var e = {}; if (!d.name) e.name = 'Escribe un nombre';
    else if (S.cats.some(function (c) { return c.id !== d.id && c.type === d.type && c.name.toLowerCase() === d.name.toLowerCase(); })) e.name = 'Ya existe una categoría con ese nombre';
    if (errors(e)) return;
    if (commit(function () { if (d.id) { var o = find(S.cats, d.id); o.name = d.name; o.icon = d.icon; o.color = d.color; } else S.cats.push({ id: C.id(), type: d.type, name: d.name, icon: d.icon, color: d.color }); })) { closeAll(); toast('Categoría guardada'); }
  },
  bud: function (d) {
    var v = C.parseAmount(d.raw, S.cur), e = {}; if (!(v > 0)) e.amount = 'Escribe un importe mayor que cero'; if (!d.cat) e.cat = 'Elige una categoría'; if (errors(e)) return;
    if (commit(function () { if (d.id && d.id !== d.cat) delete S.budgets[d.id]; S.budgets[d.cat] = v; })) { closeAll(); toast('Presupuesto guardado'); }
  },
  goal: function (d) {
    var v = C.parseAmount(d.raw, S.cur), e = {}; if (!d.name) e.name = 'Escribe un nombre'; if (!(v > 0)) e.amount = 'Escribe un importe mayor que cero'; if (errors(e)) return;
    if (commit(function () { if (d.id) { var o = find(S.goals, d.id); o.name = d.name; o.target = v; } else S.goals.push({ id: C.id(), name: d.name, target: v, saved: 0 }); })) { closeAll(); toast('Meta guardada'); }
  },
  goaladd: function (d) {
    var v = C.parseAmount(d.raw, S.cur), g = find(S.goals, d.id), e = {}; if (!(v > 0)) e.amount = 'Escribe un importe mayor que cero'; else if (d.dir < 0 && v > g.saved) e.amount = 'Solo tienes ' + C.fmt(g.saved, S.cur) + ' en esta meta'; if (errors(e)) return;
    if (commit(function () { g.saved += v * d.dir; })) { closeAll(); toast(g.saved >= g.target ? '¡Meta cumplida!' : 'Guardado'); }
  },
  prefs: function (d) { if (commit(function () { S.name = d.name; S.cur = d.cur; S.theme = d.theme; })) { closeAll(); toast('Guardado'); } }
};
function start(f) {
  var g = function (k) { return f.elements[k].value.trim(); }, cur = g('cur'), v = g('amount') ? C.parseAmount(g('amount'), cur) : 0, e = {};
  if (!g('acc')) e.acc = 'Escribe un nombre para la cuenta'; if (v === null) e.amount = 'Escribe un importe válido'; if (errors(e)) return;
  var n = X.ensure(C.empty(cur)), cash = /efectivo/i.test(g('acc')); n.name = g('name'); n.accounts.push({ id: C.id(), name: g('acc'), type: cash ? 'efectivo' : 'ahorros', last4: '', color: 0, initial: v });
  S = n; saved = ''; var t = JSON.stringify(S), ok = false; try { ok = DEMO ? true : N.save(t); } catch (x) {}
  if (!ok) { S = null; toast('No se pudo guardar. Revisa el espacio libre del móvil.'); return; }
  saved = t; remind(); render(); toast('Todo listo');
}

document.addEventListener('click', function (ev) {
  if (ev.target.classList.contains('scrim')) { if (sheets.length && !$('.sheet form')) A.close(); return; }
  var e = ev.target.closest('[data-a]'); if (e && !e.disabled && A[e.getAttribute('data-a')]) A[e.getAttribute('data-a')](e);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') window.onBack(); if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('hit')) { e.preventDefault(); A.ssel(e.target); } if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.closest('form[data-form=inv]')) { e.preventDefault(); e.target.blur(); } });
document.addEventListener('submit', function (e) { e.preventDefault(); var k = e.target.getAttribute('data-form'); if (k === 'start') start(e.target); else SUB[k](pull()); });
document.addEventListener('input', function (e) { if (e.target.id === 'q') { MV.q = e.target.value.trim(); MV.max = 80; $('#ml').innerHTML = movList(); } if (e.target.id === 'fq') { FV.q = e.target.value.trim(); $('#fl').innerHTML = factList(); } if (e.target.closest('form[data-form=inv],form[data-form=cfg]')) live(); if (e.target.id === 'f-amount' || e.target.name === 'acc') preview(); });
document.addEventListener('change', function (e) {
  var c = e.target.getAttribute('data-c'), dn = e.target.getAttribute('data-n'), d;
  if (dn !== null) { d = pull(); var it = d.items[+dn]; if (!it.price) S.invoices.forEach(function (f) { f.items.forEach(function (i) { if (i.desc === it.desc) { it.price = C.plain(i.price, S.cur); it.iva = i.iva; } }); }); if (it.price) { drawSheet(true); live(); } return; }
  if (!c) return;
  if (c === 'cli' || c === 'doctype') { d = pull(); if (c === 'cli' && e.target.value) setCli(d, find(S.clients, e.target.value)); drawSheet(true); live(); return; }
  if (c === 'acctype') { pull(); drawSheet(true); } else if (c === 'stacc') { ST.acc = e.target.value; render(); } else { MV[c] = e.target.value; MV.max = 80; render(); }
});
if (window.matchMedia) { var mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', theme); }

/* ---------- facturas, clientes y configuración ---------- */
var LOGO_SRC = window.LOGO_SRC || 'logo.png';
function logoSrc() { return S.biz.logo || LOGO_SRC; }
function stTag(f) { var i = X.info(S, f), c = { paid: 'done', late: 'late', part: 'soon', open: 'soon', void: '' }[i.state]; return '<span class="tag ' + c + '">' + ic({ paid: 'check', late: 'alert', void: 'x' }[i.state] || 'clock') + X.NAMES[i.state] + '</span>'; }
var MS = { queued: ['clock', 'Esperando envío', 'soon'], sent: ['mail', 'Enviada por correo', 'done'], error: ['alert', 'No se pudo enviar', 'late'], unsure: ['alert', 'Envío sin confirmar', 'late'], wait: ['alert', 'Falta configurar el correo', 'soon'] };
function mTag(f) { var m = f.mail && MS[f.mail.st]; return m ? '<span class="tag ' + m[2] + '">' + ic(m[0]) + m[1] + '</span>' : ''; }
function invLeft(late) { return S.invoices.reduce(function (s, f) { var i = X.info(S, f); return s + (!late || i.state === 'late' ? i.left : 0); }, 0); }
function invs() { return S.invoices.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : a.num < b.num ? 1 : -1; }); }
function fcard(f) { var i = X.info(S, f); return '<button class="debt fc" data-a="fopen" data-id="' + f.id + '"><span class="h"><span class="g"><b>' + esc(f.client.name) + '</b><br><span class="small mute">N.º ' + esc(f.num) + ' · ' + dateTxt(f.date) + '</span></span><b class="num">' + money(i.t.total) + '</b></span><span class="tags">' + stTag(f) + mTag(f) + '</span></button>'; }
var FV = { st: '', q: '' };
function factList() {
  var q = FV.q.toLowerCase(), L = invs().filter(function (f) { var s = X.info(S, f).state; return (!FV.st || s === FV.st || (FV.st === 'open' && (s === 'part' || s === 'late'))) && (!q || (f.client.name + ' ' + f.num + ' ' + f.client.doc).toLowerCase().indexOf(q) >= 0); });
  return L.length ? L.map(fcard).join('') : '<div class="debt">' + (S.invoices.length ? empty('search', 'Sin resultados', 'Prueba con otro filtro.') : empty('bill', 'Crea tu primera factura', 'Envíala en PDF por correo o WhatsApp.', 'new-inv', 'Nueva factura')) + '</div>';
}
V.fact = function () {
  return top('Facturas', false, '<button class="ib" data-a="cfg" data-v="inv" aria-label="Configurar facturas">' + ic('gear') + '</button>') + '<div class="pad"><div class="tiles" style="margin-top:0"><div class="tile"><span>Por cobrar</span><b class="num">' + money(invLeft()) + '</b></div><div class="tile"><span>Vencido</span><b class="num ' + (invLeft(true) ? 'neg' : '') + '">' + money(invLeft(true)) + '</b></div></div>' +
    '<button class="btn sun" style="margin:14px 0" data-a="new-inv">' + ic('plus') + 'Nueva factura</button><label class="search">' + ic('search') + '<input id="fq" type="search" placeholder="Cliente, cédula o número" aria-label="Buscar facturas" value="' + esc(FV.q) + '"></label><div class="pills">' +
    [['', 'Todas'], ['open', 'Pendientes'], ['late', 'Vencidas'], ['paid', 'Pagadas'], ['void', 'Anuladas']].map(function (x) { return '<button class="pill" data-a="fst" data-v="' + x[0] + '" aria-pressed="' + (FV.st === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div><div id="fl">' + factList() + '</div></div>';
};
V.fdet = function (r) {
  var f = find(S.invoices, r.id), q = X.sum(S, f), i = q.info, c = f.client, m = f.mail, B = function (a, icn, t, h) { return '<button data-a="' + a + '" data-id="' + f.id + '"' + (h ? ' class="hot"' : '') + '><i>' + ic(icn) + '</i>' + t + '</button>'; }, pays = sorted().filter(function (t) { return t.inv === f.id; });
  var note = !m ? '' : m.st === 'sent' ? 'Enviada a ' + esc(m.to) + (m.old ? '. La cambiaste después: vuelve a enviarla.' : '') : m.st === 'queued' ? 'Para ' + esc(m.to) + '. Saldrá sola cuando haya internet.' + (m.msg ? ' ' + esc(m.msg) : '') : esc(m.msg || (m.st === 'wait' ? 'Añade tu servidor de correo para poder enviarla.' : ''));
  return top(esc(S.inv.title), true, i.state === 'void' ? '' : '<button class="ib" data-a="fedit" data-id="' + f.id + '" aria-label="Editar factura">' + ic('edit') + '</button>') + '<div class="pad"><div class="card"><div class="ft"><span class="mute">N.º ' + esc(f.num) + '</span>' + stTag(f) + '</div><p class="num" style="font-size:33px;font-weight:800;letter-spacing:-.02em;margin-top:6px">' + money(i.t.total) + '</p><p class="mute small">' + (i.left && i.paid ? 'Quedan ' + money(i.left) + ' por cobrar. ' : '') + 'Emitida ' + dateTxt(f.date).toLowerCase() + ' · Vence ' + dateTxt(f.due).toLowerCase() + '</p></div>' +
    '<div class="quick flat">' + B('fmail', 'mail', 'Correo', 1) + B('fwa', 'chat', 'WhatsApp', 1) + B('fview', 'bill', 'Ver PDF') + B('fshare', 'share', 'Compartir') + '</div>' +
    (m ? '<div class="card" style="margin-top:12px">' + mTag(f) + '<p class="small mute" style="margin-top:6px">' + note + '</p>' + (m.st === 'wait' ? '<button class="btn sm soft" style="margin-top:10px" data-a="cfg" data-v="smtp">Configurar correo</button>' : m.st === 'queued' ? '<button class="btn sm soft" style="margin-top:10px" data-a="fcancel" data-id="' + f.id + '">Cancelar envío</button>' : m.st === 'sent' && !m.old ? '' : '<button class="btn sm soft" style="margin-top:10px" data-a="fmail" data-id="' + f.id + '">Enviar otra vez</button>') + '</div>' : '') +
    '<div class="btns" style="margin-top:12px">' + (i.left ? '<button class="btn" data-a="fpay" data-id="' + f.id + '">Registrar pago</button>' : '') + '<button class="btn soft" data-a="fstate" data-id="' + f.id + '">Cambiar estado</button></div>' +
    '<div class="sh" style="margin-top:14px"><h2>Cliente</h2></div><div class="card"><b>' + esc(c.name) + '</b><p class="mute small">' + [c.docType === 'final' ? '' : X.DOCS[c.docType] + ' ' + c.doc, c.email, c.phone, c.address].filter(Boolean).map(esc).join('<br>') + '</p></div>' +
    '<div class="sh" style="margin-top:14px"><h2>Detalle</h2></div><div class="card">' + f.items.map(function (x, n) { return '<div class="ln"><span><b>' + esc(x.desc) + '</b><small>' + X.qtyTxt(x.qty) + ' × ' + money(x.price) + (x.iva ? '' : ' · IVA 0 %') + '</small></span><span class="num">' + money(i.t.rows[n]) + '</span></div>'; }).join('') + '<div class="sumb">' + sumRows(q) + '</div>' + (f.note ? '<p class="small mute" style="margin-top:10px">' + esc(f.note) + '</p>' : '') + '</div>' +
    (pays.length ? '<div class="sh" style="margin-top:14px"><h2>Pagos recibidos</h2></div><div class="list">' + pays.map(txRow).join('') + '</div>' : '') + '<div class="btns"><button class="btn soft" data-a="fdup" data-id="' + f.id + '">Duplicar</button><button class="btn bad" data-a="fdel" data-id="' + f.id + '">Eliminar</button></div></div>';
};
function sumRows(q) { return q.rows.map(function (r) { return '<div><span>' + r[0] + '</span><span class="num">' + (S.hide ? '••••••' : r[1]) + '</span></div>'; }).join('') + '<div class="tt"><span>Total</span><span class="num">' + (S.hide ? '••••••' : q.total) + '</span></div>'; }
V.clients = function () {
  var L = S.clients.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
  return top('Clientes', true, '<button class="ib" data-a="new-client" aria-label="Agregar cliente">' + ic('plus') + '</button>') + '<div class="pad"><div class="list">' + (L.length ? L.map(function (c) { return '<button class="row" data-a="client" data-id="' + c.id + '"><span class="chip cx">' + ic('user') + '</span><span class="g"><b>' + esc(c.name) + '</b><small>' + esc([c.doc, c.phone, c.email].filter(Boolean).join(' · ')) + '</small></span>' + ic('next') + '</button>'; }).join('') : empty('user', 'Sin clientes todavía', 'Se guardan solos al crear una factura.', 'new-client', 'Agregar')) + '</div></div>';
};

P.bell = 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4';
var CFG = {
  notif: ['Notificaciones', 'bell', 'Avisos de vencimientos', [['on', 'Activar notificaciones', 'bool'], ['hour', 'Hora del aviso', 'time', 5], ['days', 'Días de antelación', [['0', 'El mismo día'], ['1', '1 día antes'], ['3', '3 días antes'], ['5', '5 días antes'], ['7', '7 días antes'], ['15', '15 días antes']]], ['late', 'Avisar de lo vencido', 'bool'], ['cobrar', 'Cuentas por cobrar', 'bool'], ['pagar', 'Cuentas por pagar', 'bool'], ['invoices', 'Facturas por cobrar', 'bool'], ['amounts', 'Mostrar importes en el aviso', 'bool']]],
  biz: ['Datos del negocio', 'bank', 'Nombre, RUC, contacto y logo', [['name', 'Nombre comercial', 'req', 40], ['legal', 'Razón social', '', 80], ['ruc', 'RUC', 'ruc', 13], ['address', 'Dirección', '', 100], ['phone', 'Teléfono o WhatsApp', 'tel', 20], ['email', 'Correo de contacto', 'email', 100], ['web', 'Página web', '', 80]]],
  inv: ['Factura', 'bill', 'Numeración, IVA, forma de pago y textos', [['title', 'Título del documento', 'req', 30], ['prefix', 'Serie', '', 12, 'Lo que va antes del número, por ejemplo 001-001-'], ['next', 'Próximo número', 'int', 9], ['iva', 'IVA (%)', 'pct', 6], ['days', 'Días para pagar', 'int0', 3], ['bank', 'Cómo pagar', 'area', 400, 'Banco, tipo y número de cuenta'], ['note', 'Nota al pie', 'area', 300], ['legend', 'Aviso legal', 'area', 200, 'Estas facturas no están autorizadas por el SRI.']]],
  smtp: ['Correo de envío', 'mail', 'Servidor, usuario y contraseña', [['from', 'Nombre que verá el cliente', '', 60], ['host', 'Servidor SMTP', 'host', 100, 'Por ejemplo mail.tudominio.com'], ['port', 'Puerto', 'port', 5], ['sec', 'Seguridad', [['ssl', 'SSL/TLS (puerto 465)'], ['tls', 'STARTTLS (puerto 587)']]], ['user', 'Usuario', 'req', 100, 'Normalmente es tu correo completo'], ['pass', 'Contraseña', 'pass', 200], ['sender', 'Correo remitente' + OPT, 'email', 100, 'Solo si es distinto del usuario'], ['copy', 'Enviarme copia a' + OPT, 'email', 100]]],
  mail: ['Plantilla de correo', 'edit', 'Asunto, saludo, mensaje y botones', [['auto', 'Enviar al guardar la factura', 'bool'], ['subject', 'Asunto', 'req', 150], ['hello', 'Saludo', 'req', 100], ['body', 'Mensaje', 'area', 800, 'Puedes usar {cliente}, {numero}, {total}, {fecha}, {vence} y {empresa}'], ['btnWa', 'Botón de WhatsApp', '', 40, 'Déjalo vacío para quitarlo. Usa el teléfono de tu negocio.'], ['btnMail', 'Botón de correo', '', 40, 'Déjalo vacío para quitarlo'], ['foot', 'Pie de página', '', 200]]],
  wa: ['WhatsApp', 'chat', 'Mensaje y código de país', [['code', 'Código de país', 'code', 4, 'Ecuador es 593'], ['msg', 'Mensaje', 'area', 600, 'Puedes usar {cliente}, {numero}, {total}, {vence} y {empresa}']]],
  ui: ['Pantallas y seguridad', 'gauge', 'Color, inicio y bloqueo', [['accent', 'Color de los botones', [['0', 'Verde ECUAFIN'], ['1', 'Celeste'], ['2', 'Amarillo'], ['3', 'Coral']]], ['lock', 'Bloquear al salir', [['0', 'Enseguida'], ['1', 'Después de 1 minuto'], ['5', 'Después de 5 minutos']]], ['title', 'Frase de la entrada', 'req', 50], ['sub', 'Texto de la entrada', '', 100], ['accounts', 'Mostrar cuentas en Inicio', 'bool'], ['invoices', 'Mostrar facturas en Inicio', 'bool'], ['due', 'Mostrar vencimientos en Inicio', 'bool'], ['last', 'Mostrar movimientos en Inicio', 'bool']]]
};
V.set = function () {
  function r(a, v, i, t, d) { return '<button class="row" data-a="' + a + '"' + (v ? ' data-' + (a === 'go' ? 'p' : 'v') + '="' + v + '"' : '') + '><span class="chip cx">' + ic(i) + '</span><span class="g"><b>' + t + '</b><small>' + d + '</small></span>' + ic('next') + '</button>'; }
  function c(k) { return r('cfg', k, CFG[k][1], CFG[k][0], k === 'notif' ? (!S.notif.on ? 'Desactivadas' : N.notifOn() ? 'Cada día a las ' + S.notif.hour : 'Falta el permiso del móvil') : k === 'smtp' ? (mailReady() ? 'Listo: ' + esc(S.smtp.user) : 'Sin configurar') : CFG[k][2]); }
  return top('Configuración', true) + '<div class="pad"><div class="sh"><h2>Facturación</h2></div><div class="list">' + c('biz') + c('inv') + c('smtp') + c('mail') + c('wa') + '</div><div class="sh" style="margin-top:16px"><h2>App</h2></div><div class="list">' + r('prefs', '', 'user', 'Nombre, moneda y tema', C.CUR[S.cur][4] + ' (' + S.cur + ')') + c('notif') + c('ui') + r('go', 'cats', 'tag', 'Categorías', 'Ingresos y gastos') + r('locknow', '', 'lock', 'Bloquear ahora', 'Pide huella o clave al volver a entrar') + '</div>' +
    '<div class="sh" style="margin-top:16px"><h2>Tus datos</h2></div><div class="list">' + r('backup', '', 'save', 'Guardar copia de seguridad', 'Un archivo para recuperar todo') + r('import', '', 'open', 'Recuperar una copia', 'Reemplaza los datos actuales') + r('csv', '', 'sheet', 'Exportar a Excel', 'Movimientos en formato CSV') + r('wipe', '', 'trash', 'Borrar todos los datos', 'Empieza de cero') + '</div><p class="small mute" style="margin:16px 4px">Tus datos se guardan solo en este móvil. Internet se usa únicamente para enviar tus correos. La contraseña del correo no se incluye en las copias.</p></div>';
};
function mailReady() { return !!(S.smtp.host && S.smtp.user && N.hasPass()); }

F.cfg = function (d) {
  var s = CFG[d.$s];
  return shell(s[0], '<form data-form="cfg" novalidate>' + (d.$s === 'biz' ? '<div class="logoed"><img src="' + esc(logoSrc()) + '" alt="Logo actual"><div><button type="button" class="btn sm soft" data-a="logo">Cambiar logo</button>' + (S.biz.logo ? '<button type="button" class="lk" data-a="logox">Usar el de ECUAFIN</button>' : '') + '</div></div>' : '') +
    s[3].map(function (x) {
      var k = x[0], t = x[2], v = d[k];
      if (t === 'bool') return '<label class="sw-row"><span class="g"><b>' + x[1] + '</b></span><input type="checkbox" class="toggle" name="' + k + '"' + (v ? ' checked' : '') + '></label>';
      var i = Array.isArray(t) ? '<select class="in" id="f-' + k + '" name="' + k + '">' + t.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === String(v) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' :
        t === 'time' ? '<input class="in" type="time" id="f-' + k + '" name="' + k + '" value="' + esc(v) + '">' : t === 'area' ? '<textarea class="in ar" id="f-' + k + '" name="' + k + '" maxlength="' + x[3] + '" rows="3">' + esc(v) + '</textarea>' :
        text(k, v, t === 'pass' && N.hasPass() ? 'Guardada. Escribe para cambiarla' : '', x[3], t === 'pass' ? 'type="password"' : t === 'email' || t === 'host' ? 'inputmode="email" autocapitalize="off"' : /^(int|int0|port|code|ruc|tel)$/.test(t) ? 'inputmode="tel"' : t === 'pct' ? 'inputmode="decimal"' : '');
      return field(k, x[1], i, x[4]);
    }).join('') + (d.$s === 'mail' ? '<div class="sh" style="margin-top:12px"><h2>Así se verá</h2></div><p class="small mute" id="ms"></p><div id="mp" class="mp"></div>' : '') + (d.$s === 'notif' ? '<p class="small mute" style="margin-top:12px">Lo que está por vencer se avisa cada día hasta la fecha. Lo vencido, al día siguiente, a los 3 días y luego cada semana.</p>' + (N.notifOn() ? '<button type="button" class="btn soft" style="margin-top:14px" data-a="ntest">Probar notificación</button>' : '<button type="button" class="btn soft" style="margin-top:14px" data-a="nperm">Dar permiso en el móvil</button>') : '') + (d.$s === 'smtp' ? '<button type="button" class="btn soft" style="margin-top:18px" data-a="mtest">Guardar y enviar una prueba</button><p id="mt" class="small" role="status" style="margin-top:8px"></p>' : '') + '<div class="btns"><button class="btn sun">Guardar</button></div></form>');
};
function sample() { var D = C.demo(); return X.demo(D).invoices[2]; }
function showMail(f, M) { // vista previa aislada del estilo de la app
  var h = $('#mp'); if (!h) return; var T = JSON.parse(JSON.stringify(S)); if (M) T.mail = M; var m = X.mail(T, f, logoSrc());
  (h.shadowRoot || h.attachShadow({ mode: 'open' })).innerHTML = '<div style="pointer-events:none">' + m.html + '</div>'; var s = $('#ms'); if (s) s.textContent = 'Asunto: ' + m.subject;
}
function live() { // totales y vistas previas mientras se escribe
  var s = sheets[sheets.length - 1]; if (!s) return;
  if (s.f === 'inv') { var x = readInv(pull()), o = $('#tot'); if (o) o.innerHTML = x.f ? sumRows(X.sum(S, x.f)) : '<div class="tt"><span>Total</span><span>Completa los productos</span></div>'; }
  if (s.f === 'cfg' && s.d.$s === 'mail') showMail(sample(), pull());
  if (s.f === 'send') showMail(find(S.invoices, s.d.id));
}
F.send = function (d) { return shell('Enviar por correo', '<form data-form="send" novalidate>' + field('to', 'Correo del cliente', text('to', d.to, 'nombre@correo.com', 100, 'inputmode="email" autocapitalize="off"'), 'Si no hay internet, saldrá sola cuando te conectes.') + '<div class="btns"><button class="btn sun">' + ic('mail') + 'Enviar</button></div><div class="ft" style="margin-top:14px"><b>Vista previa</b><button type="button" class="lk" data-a="cfg" data-v="mail">Editar plantilla</button></div><p class="small mute" id="ms"></p><div id="mp" class="mp"></div></form>'); };
F.state = function (d) {
  var f = find(S.invoices, d.id), i = X.info(S, f), r = function (a, c, icn, t, s) { return '<button data-a="' + a + '" data-id="' + f.id + '"><span class="chip ' + c + '">' + ic(icn) + '</span><span>' + t + '<small>' + s + '</small></span></button>'; };
  return shell('Cambiar estado', '<div class="menu">' + (i.left ? r('fpay', 'c2', 'check', 'Pagada o abonada', 'Registra el ingreso en una cuenta') + r('fman', 'c0', 'check', 'Pagada sin registrar ingreso', 'Si ya lo anotaste por otro lado') : '') + (i.state === 'void' ? r('funvoid', 'c3', 'clock', 'Reactivar', 'Quita la anulación') : (f.manual || i.paid ? r('fopenst', 'c3', 'clock', 'Volver a pendiente', i.paid ? 'Elimina los pagos registrados' : 'Quita la marca de pagada') : '') + r('fvoid', 'c7', 'x', 'Anulada', 'Conserva el número, pero no se cobra')) + '</div>');
};
function cliFields(d) {
  var fin = d.docType === 'final';
  return '<div class="two">' + field('docType', 'Documento', '<select class="in" id="f-docType" name="docType" data-c="doctype">' + Object.keys(X.DOCS).map(function (k) { return '<option value="' + k + '"' + (k === d.docType ? ' selected' : '') + '>' + X.DOCS[k] + '</option>'; }).join('') + '</select>') + (fin ? '<span></span>' : field('doc', 'Número', text('doc', d.doc, '', 20, d.docType === 'pasaporte' ? '' : 'inputmode="numeric"'))) + '</div>' + field('name', 'Nombres o empresa', text('name', d.name, fin ? 'Consumidor final' : '', 80)) + field('email', 'Correo', text('email', d.email, '', 100, 'inputmode="email" autocapitalize="off"')) + '<div class="two">' + field('phone', 'Teléfono', text('phone', d.phone, '', 20, 'inputmode="tel"')) + field('address', 'Dirección', text('address', d.address, '', 100)) + '</div>';
}
F.client = function (d) { return shell(d.id ? 'Editar cliente' : 'Nuevo cliente', '<form data-form="client" novalidate>' + (d.id ? '<button type="button" class="btn soft" data-a="clinv" data-id="' + d.id + '">' + ic('bill') + 'Crear factura</button>' : '') + cliFields(d) + '<div class="btns">' + (d.id ? '<button type="button" class="btn bad" data-a="delclient" data-id="' + d.id + '">Eliminar</button>' : '') + '<button class="btn sun">Guardar</button></div></form>'); };
F.inv = function (d) {
  var past = {}; S.invoices.forEach(function (f) { f.items.forEach(function (i) { past[i.desc] = 1; }); });
  return shell(d.id ? 'Editar factura' : 'Nueva factura', '<form data-form="inv" novalidate><p class="mute small">N.º ' + esc(d.num || X.number(S).num) + '</p><div class="sh"><h2>Cliente</h2></div>' +
    (S.clients.length ? '<select class="in" data-c="cli" aria-label="Elegir cliente guardado"><option value="">Elegir cliente guardado</option>' + S.clients.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select>' : '') + cliFields(d) +
    '<div class="sh" style="margin-top:16px"><h2>Productos o servicios</h2></div><datalist id="dl">' + Object.keys(past).slice(-60).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' + d.items.map(function (it, n) {
      return '<div class="card it">' + field('desc.' + n, 'Descripción', text('desc.' + n, it.desc, '', 200, 'list="dl" data-n="' + n + '"')) + '<div class="two">' + field('qty.' + n, 'Cantidad', text('qty.' + n, it.qty, '1', 10, 'inputmode="decimal"')) + field('price.' + n, 'Precio unitario', text('price.' + n, it.price, '0.00', 16, 'inputmode="decimal"')) + '</div><div class="ft" style="margin-top:8px"><label class="ck"><input type="checkbox" class="toggle" name="iva.' + n + '"' + (it.iva ? ' checked' : '') + '>Lleva IVA</label>' + (d.items.length > 1 ? '<button type="button" class="ib" data-a="itx" data-v="' + n + '" aria-label="Quitar producto">' + ic('trash') + '</button>' : '') + '</div></div>';
    }).join('') + '<button type="button" class="btn soft" style="margin-top:12px" data-a="itadd">' + ic('plus') + 'Agregar producto</button>' +
    '<div class="sh" style="margin-top:16px"><h2>Descuento e IVA</h2></div><div class="seg"><button type="button" data-a="dtype" data-v="pct" aria-pressed="' + (d.dt === 'pct') + '">Porcentaje (%)</button><button type="button" data-a="dtype" data-v="usd" aria-pressed="' + (d.dt === 'usd') + '">Valor (' + C.CUR[S.cur][0].trim() + ')</button></div><div class="two">' + field('dv', 'Descuento', text('dv', d.dv, '0', 16, 'inputmode="decimal"')) + field('ivaP', 'IVA (%)', text('ivaP', d.ivaP, '0', 6, 'inputmode="decimal"')) + '</div><div class="two">' + field('date', 'Emisión', dateI('date', d.date, C.today())) + field('due', 'Vencimiento', dateI('due', d.due)) + '</div>' + field('note', 'Nota' + OPT, text('note', d.note, '', 200)) +
    '<div class="card sumb" id="tot" style="margin-top:16px" aria-live="polite"></div><div class="f" data-f="total"><p class="e" role="alert"></p></div><label class="sw-row"><span class="g"><b>Enviar por correo al guardar</b><br><span class="small mute">Sin internet, saldrá al reconectar</span></span><input type="checkbox" class="toggle" name="send"' + (d.send ? ' checked' : '') + '></label><div class="btns"><button class="btn sun">Guardar factura</button></div></form>');
};
/* Convierte el borrador en factura. Devuelve {f, e}. */
function readInv(d) {
  var e = {}, items = d.items.map(function (it, n) {
    var q = X.parseQty(it.qty === '' ? '1' : it.qty), p = C.parseAmount(it.price, S.cur);
    if (!it.desc) e['desc.' + n] = 'Escribe qué vendiste'; if (!(q > 0)) e['qty.' + n] = 'Revisa la cantidad'; if (p === null || p < 0) e['price.' + n] = 'Escribe un precio'; else if (q * p / 1000 > X.LINE_MAX) e['price.' + n] = 'El importe es demasiado grande';
    return { desc: it.desc, qty: q, price: p, iva: !!it.iva };
  }), iva = X.parsePct(d.ivaP === '' ? '0' : d.ivaP), dv = d.dv === '' ? 0 : d.dt === 'pct' ? X.parsePct(d.dv) : C.parseAmount(d.dv, S.cur);
  if (iva === null) e.ivaP = 'Escribe un número entre 0 y 100'; if (dv === null || dv < 0) e.dv = d.dt === 'pct' ? 'Escribe un número entre 0 y 100' : 'Escribe un importe válido';
  var numeric = !Object.keys(e).some(function (k) { return k.indexOf('desc') !== 0; }), f = null;
  if (numeric) { f = { id: d.id || '', num: d.num || '', date: d.date, due: d.due, items: items, disc: { t: d.dt, v: dv }, iva: iva, note: d.note, client: {} }; var t = X.totals(f); if (d.dt === 'usd' && dv > t.sub) { e.dv = 'El descuento supera el subtotal'; f = null; } }
  return { f: f, e: e };
}
function newInv(c, base) {
  var d = { dt: 'pct', dv: '', ivaP: X.pctTxt(S.inv.iva), date: C.today(), due: C.addDays(C.today(), S.inv.days), note: '', send: S.mail.auto && mailReady(), items: [{ desc: '', qty: '1', price: '', iva: true }], name: '', docType: 'cedula', doc: '', email: '', phone: '', address: '' };
  for (var k in base || {}) d[k] = base[k]; if (c) setCli(d, c); open('inv', d); live();
}
function setCli(d, c) { ['name', 'docType', 'doc', 'email', 'phone', 'address'].forEach(function (k) { d[k] = c[k] || ''; }); if (d.docType === 'final') d.doc = ''; }
function draftOf(f) { var d = { items: f.items.map(function (i) { return { desc: i.desc, qty: X.qtyTxt(i.qty), price: C.plain(i.price, S.cur) || '0', iva: i.iva }; }), dt: f.disc.t, dv: f.disc.v ? (f.disc.t === 'pct' ? X.pctTxt(f.disc.v) : C.plain(f.disc.v, S.cur)) : '', ivaP: X.pctTxt(f.iva), note: f.note }; setCli(d, f.client); return d; }
function readCli(d) { var fin = d.docType === 'final'; return { name: d.name || (fin ? 'Consumidor final' : ''), docType: d.docType, doc: fin ? X.FINAL : d.doc, email: d.email, phone: d.phone, address: d.address }; }

/* Cola de correo: se guarda primero y Android la envía al haber conexión. */
function queueMail(f, to) {
  if (!mailReady()) { commit(function () { f.mail = { st: 'wait', at: Date.now(), to: to, msg: '' }; }); return 'wait'; }
  var m = X.mail(S, f, 'cid:logo'), rev = C.id(), ok = false;
  if (!commit(function () { f.mail = { st: 'queued', at: Date.now(), to: to, msg: '', rev: rev }; })) return 'fail';
  try { ok = N.queue(f.id, JSON.stringify({ rev: rev, to: to, subject: m.subject, html: X.page(m.html), text: m.text, pdfName: X.fileName(S, f), pdf: X.b64(X.pdf(S, f)), logo: S.biz.logo ? S.biz.logo.split(',')[1] : '', reply: S.biz.email })); } catch (e) { ok = false; }
  if (!ok) { commit(function () { f.mail.st = 'error'; f.mail.msg = 'No se pudo guardar el correo en la cola.'; }); return 'fail'; }
  return 'queued';
}
var MSG = { queued: 'Correo en cola. Saldrá al haber internet.', wait: 'Factura guardada. Falta configurar el correo.', fail: 'No se pudo preparar el correo.' };
function sync() { // trae el resultado de los envíos
  var o; try { o = JSON.parse(N.outbox() || '{}'); } catch (e) { return false; }
  var ch = [];
  S.invoices.forEach(function (f) {
    if (!f.mail || f.mail.st !== 'queued') return; var x = o[f.id];
    if (!x) ch.push([f, 'error', 'El envío se perdió. Inténtalo otra vez.', Date.now()]);
    else if (x.rev === f.mail.rev && (x.st !== 'queued' || (x.msg || '') !== f.mail.msg)) ch.push([f, x.st === 'sending' ? 'queued' : x.st, x.msg || '', x.at || Date.now()]);
  });
  return ch.length ? commit(function () { ch.forEach(function (c) { c[0].mail.st = c[1]; c[0].mail.msg = c[2]; c[0].mail.at = c[3]; }); }) : false;
}
window.onOutbox = function () { if (unlocked && S && sync() && !sheets.length) render(); };
window.onMailTest = function (ok, msg) { var p = $('#mt'); if (p) { p.className = 'small ' + (ok ? 'pos' : 'neg'); p.textContent = msg; } else toast(msg); };
window.onImage = function (u) { if (!u) { toast('No se pudo leer la imagen'); return; } var s = sheets[sheets.length - 1]; pull(); if (commit(function () { S.biz.logo = u; }, 'Logo cambiado') && s) drawSheet(true); };
function sharePdf(f, mode) { N.sendPdf(X.fileName(S, f), X.b64(X.pdf(S, f)), mode, X.fill(S.wa.msg, X.vars(S, f))); }
function inv(e) { return find(S.invoices, e.getAttribute('data-id')); }

A['new-inv'] = function () { sheets = []; newInv(); };
A.fopen = function (e) { R.push({ p: 'fdet', id: e.getAttribute('data-id') }); render(); $('#view').scrollTop = 0; };
A.fst = function (e) { FV.st = e.getAttribute('data-v'); render(); };
A.fedit = function (e) { var f = inv(e), d = draftOf(f); d.id = f.id; d.num = f.num; d.date = f.date; d.due = f.due; d.send = false; newInv(null, d); };
A.fdup = function (e) { newInv(null, draftOf(inv(e))); };
A.fmail = function (e) { var f = inv(e); open('send', { id: f.id, to: f.client.email }); live(); };
A.fcancel = function (e) { var f = inv(e); N.unqueue(f.id); commit(function () { delete f.mail; }, 'Envío cancelado'); render(); };
A.fwa = function (e) { sharePdf(inv(e), 'wa'); }; A.fview = function (e) { sharePdf(inv(e), 'view'); }; A.fshare = function (e) { sharePdf(inv(e), 'share'); };
A.fstate = function (e) { open('state', { id: e.getAttribute('data-id') }); };
A.fpay = function (e) { var f = inv(e); sheets = []; newTx('in', { inv: f.id, raw: C.plain(X.info(S, f).left, S.cur), cat: find(S.cats, 'i-ventas') ? 'i-ventas' : 'i-otros', who: f.client.name }); };
A.fman = function (e) { var f = inv(e); commit(function () { f.manual = true; }, 'Factura marcada como pagada'); closeAll(); };
A.fopenst = function (e) { var f = inv(e), n = X.paid(S, f), go = function () { commit(function () { delete f.manual; S.txs = S.txs.filter(function (t) { return t.inv !== f.id; }); }, 'La factura está pendiente'); closeAll(); }; if (n) ask('¿Volver a pendiente?', 'Se eliminarán los pagos registrados por ' + C.fmt(n, S.cur) + ' y el saldo de la cuenta se ajustará.', 'Volver a pendiente', go); else go(); };
A.fvoid = function (e) { var f = inv(e); if (X.paid(S, f)) { toast('Primero vuelve la factura a pendiente para quitar sus pagos.'); return; } ask('¿Anular esta factura?', 'Dejará de contar como dinero por cobrar. Podrás reactivarla.', 'Anular', function () { N.unqueue(f.id); commit(function () { f.void = true; delete f.manual; if (f.mail && f.mail.st !== 'sent') delete f.mail; }, 'Factura anulada'); closeAll(); }); };
A.funvoid = function (e) { var f = inv(e); commit(function () { delete f.void; }, 'Factura reactivada'); closeAll(); };
A.fdel = function (e) { var f = inv(e); if (X.paid(S, f)) { toast('Tiene pagos registrados. Vuelve a pendiente antes de eliminarla.'); return; } ask('¿Eliminar esta factura?', 'No se puede deshacer. Si ya la enviaste, es mejor anularla.', 'Eliminar', function () { N.unqueue(f.id); if (commit(function () { drop('invoices', f.id); }, 'Factura eliminada')) R.pop(); closeAll(); }); };
A.itadd = function () { pull().items.push({ desc: '', qty: '1', price: '', iva: true }); drawSheet(true); live(); };
A.itx = function (e) { pull().items.splice(+e.getAttribute('data-v'), 1); drawSheet(true); live(); };
A.dtype = function (e) { pull().dt = e.getAttribute('data-v'); drawSheet(true); live(); };
A['new-client'] = function () { open('client', { name: '', docType: 'cedula', doc: '', email: '', phone: '', address: '' }); };
A.client = function (e) { open('client', copyOf(find(S.clients, e.getAttribute('data-id')))); };
A.clinv = function (e) { var c = find(S.clients, e.getAttribute('data-id')); sheets = []; newInv(c); };
A.delclient = function (e) { var i = e.getAttribute('data-id'); ask('¿Eliminar este cliente?', 'Sus facturas se conservan.', 'Eliminar', function () { commit(function () { drop('clients', i); }, 'Cliente eliminado'); closeAll(); }); };
A.cfg = function (e) { var k = e.getAttribute('data-v'), d = copyOf(S[k]); pull(); d.$s = k; if (k === 'inv') { d.iva = X.pctTxt(d.iva); } if (k === 'smtp') { d.pass = ''; if (!d.from) d.from = S.biz.name; } open('cfg', d); live(); };
A.logo = function () { pull(); N.pickImage(); };
A.logox = function () { pull(); commit(function () { S.biz.logo = ''; }, 'Logo de ECUAFIN restaurado'); drawSheet(true); };
/* Entrega a Android la lista de pendientes para los avisos diarios. */
function remind() {
  if (!S) return; var n = S.notif, L = [], amt = function (v) { return n.amounts ? C.fmt(v, S.cur) : ''; };
  openDebts().forEach(function (d) { if (n[d.kind]) L.push({ id: d.id, due: d.due, title: (d.kind === 'cobrar' ? 'Por cobrar a ' : 'Por pagar: ') + d.who, amt: amt(C.debtInfo(S, d).left) }); });
  if (n.invoices) S.invoices.forEach(function (f) { var i = X.info(S, f); if (i.left) L.push({ id: f.id, due: f.due, title: 'Factura de ' + f.client.name, amt: amt(i.left) }); });
  L.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  try { N.remind(JSON.stringify({ on: n.on, hour: n.hour, days: n.days, late: n.late, list: L })); } catch (e) {}
  if (L.length && n.on && !n.asked && !DEMO) { n.asked = true; commit(function () {}); if (!N.notifOn()) N.notifAsk(false); }
}
window.onNotif = function () { if (!unlocked || !S) return; if (!sheets.length) render(); else if (sheets[sheets.length - 1].f === 'cfg') { pull(); drawSheet(true); } };
A.ntest = function () { N.notifTest(); }; A.nperm = function () { pull(); N.notifAsk(S.notif.asked); };
A.mtest = function () { if (!SUB.cfg(pull(), true)) return; var p = $('#mt'); if (p) { p.className = 'small mute'; p.textContent = 'Enviando a ' + (S.smtp.sender || S.smtp.user) + '…'; } N.mailTest(S.smtp.sender || (X.okEmail(S.smtp.user) ? S.smtp.user : S.biz.email)); };

SUB.inv = function (d) {
  var r = readInv(d), e = r.e, c = readCli(d), ec = X.checkClient(c), old = d.id && find(S.invoices, d.id); for (var k in ec) e[k] = ec[k];
  if (d.send && !c.email) e.email = 'Escribe el correo para enviarla'; if (!C.isDate(d.date) || d.date > C.today()) e.date = 'Elige una fecha hasta hoy'; if (!C.isDate(d.due) || d.due < d.date) e.due = 'Debe ser igual o posterior a la emisión';
  if (r.f && !Object.keys(e).length) { var T = X.totals(r.f).total; if (!(T > 0)) e.total = 'El total debe ser mayor que cero'; else if (old && T < X.paid(S, old)) e.total = 'Ya cobraste ' + C.fmt(X.paid(S, old), S.cur) + ', más que el nuevo total'; }
  if (errors(e)) return;
  var f = r.f, wasQ = old && old.mail && old.mail.st === 'queued'; f.client = c;
  var ok = commit(function () {
    if (old) { ['date', 'due', 'items', 'disc', 'iva', 'note', 'client'].forEach(function (k) { old[k] = f[k]; }); if (old.mail && old.mail.st === 'sent') old.mail.old = true; f = old; }
    else { var n = X.number(S); f.id = C.id(); f.num = n.num; S.inv.next = n.next; S.invoices.push(f); }
    if (c.docType !== 'final') { var x = S.clients.filter(function (q) { return q.doc === c.doc; })[0]; if (x) { for (var k in c) if (c[k]) x[k] = c[k]; } else { x = copyOf(c); x.id = C.id(); S.clients.push(x); } }
  });
  if (!ok) return;
  var msg = 'Factura guardada'; if (d.send || (wasQ && c.email)) msg = MSG[queueMail(f, c.email)]; else if (wasQ) { N.unqueue(f.id); commit(function () { delete f.mail; }); }
  if (R[R.length - 1].id !== f.id) R.push({ p: 'fdet', id: f.id }); closeAll(); toast(msg);
};
SUB.client = function (d) {
  var c = readCli(d), e = X.checkClient(c); if (c.docType !== 'final' && S.clients.some(function (x) { return x.id !== d.id && x.doc === c.doc; })) e.doc = 'Ya tienes un cliente con este documento'; if (errors(e)) return;
  if (commit(function () { if (d.id) { var o = find(S.clients, d.id); for (var k in c) o[k] = c[k]; } else { c.id = C.id(); S.clients.push(c); } })) { closeAll(); toast('Cliente guardado'); }
};
SUB.send = function (d) { if (errors(X.okEmail(d.to) ? {} : { to: 'Revisa el correo, por ejemplo nombre@correo.com' })) return; var f = find(S.invoices, d.id); if (!f.client.email) f.client.email = d.to; var m = queueMail(f, d.to); closeAll(); toast(MSG[m]); };
SUB.cfg = function (d, stay) {
  var k = d.$s, e = {}, n = {};
  CFG[k][3].forEach(function (x) {
    var f = x[0], t = x[2], v = d[f]; if (f === 'pass') return;
    if (t === 'req' && !v) e[f] = 'No puede quedar vacío'; if (t === 'email' && v && !X.okEmail(v)) e[f] = 'Revisa el correo'; if (t === 'ruc' && v && !X.okRuc(v)) e[f] = 'El RUC tiene 13 números y termina en 001';
    if (t === 'host' && !/^([a-z0-9]([a-z0-9\-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(v)) e[f] = 'Escribe solo el servidor, por ejemplo mail.tudominio.com';
    if (t === 'code' && !/^\d{1,4}$/.test(v)) e[f] = 'Solo números, por ejemplo 593';
    if (t === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) e[f] = 'Elige una hora';
    if (k === 'notif' && f === 'days') v = +v;
    if (t === 'int' || t === 'int0' || t === 'port') { if (!/^\d+$/.test(v) || +v < (t === 'int0' ? 0 : 1) || (t === 'port' && +v > 65535)) e[f] = 'Escribe un número válido'; v = +v; }
    if (t === 'pct') { v = X.parsePct(v); if (v === null) e[f] = 'Escribe un número entre 0 y 100'; }
    if (f === 'accent' || f === 'lock') v = +v; n[f] = v;
  });
  if (k === 'smtp') { if (!d.pass && (!N.hasPass() || n.host !== S.smtp.host || n.user !== S.smtp.user)) e.pass = 'Escribe la contraseña del correo'; if (!X.okEmail(n.user || '') && !n.sender) e.sender = 'Tu usuario no es un correo: escribe aquí el remitente'; }
  if (errors(e)) return false;
  if (!commit(function () { for (var f in n) S[k][f] = n[f]; })) return false;
  if (k === 'ui') saveUi();
  if (k === 'notif' && S.notif.on && !N.notifOn()) N.notifAsk(S.notif.asked);
  if (k === 'smtp') {
    var o = copyOf(S.smtp), ok = false; o.pass = d.pass || ''; o.from = S.smtp.from || S.biz.name; try { ok = N.mailSave(JSON.stringify(o)); } catch (x) {}
    d.pass = ''; if ($('#f-pass')) $('#f-pass').value = ''; if (!ok) { toast('No se pudo guardar la contraseña de forma segura.'); return false; }
  }
  if (stay) return true;
  closeAll(); toast('Guardado');
  if (k === 'smtp') { var L = S.invoices.filter(function (f) { return f.mail && !f.void && (f.mail.st === 'wait' || f.mail.st === 'error'); }); if (L.length) ask('¿Enviar las facturas pendientes?', 'Hay ' + L.length + (L.length === 1 ? ' factura' : ' facturas') + ' sin enviar por correo.', 'Enviar ahora', function () { L.forEach(function (f) { queueMail(f, f.mail.to); }); closeAll(); toast(MSG.queued); }); }
  return true;
};
function saveUi() { UI = { lock: S.ui.lock, title: S.ui.title, sub: S.ui.sub, accent: S.ui.accent }; try { if (!DEMO) N.setUi(JSON.stringify(UI)); } catch (e) {} theme(); }

/* ---------- llamadas desde Android ---------- */
window.onAuth = function (ok, msg) {
  if (!ok) { var m = $('.lock .msg'); if (m) m.textContent = msg || ''; return; }
  unlocked = true;
  if (DEMO) { if (!S) S = X.demo(C.demo()); saved = JSON.stringify(S); render(); return; }
  var t = ''; try { t = N.load(); } catch (e) { t = '!'; }
  if (!t) { S = null; render(); return; }
  try { S = load(t); saved = JSON.stringify(S); saveUi(); sync(); remind(); render(); }
  catch (e) { S = null; theme(); $('#app').innerHTML = '<div class="lock"><div class="logo">' + LOGO + 'ECUAFIN</div><h1 style="font-size:30px">No se pudieron leer tus datos</h1><p class="sub">El archivo guardado está dañado. No se ha borrado nada. Puedes volver a la última copia interna o usar una copia de seguridad.</p><span style="margin:auto"></span><button class="btn sun" data-a="usebak">Usar la última copia interna</button><button class="btn" data-a="import">Elegir una copia de seguridad</button></div>'; }
};
window.onLock = function () { unlocked = false; S = null; saved = ''; sheets = []; reset(); render(); };
window.onBack = function () {
  if (sheets.length) { sheets.pop(); drawSheet(true); return true; }
  if (unlocked && S && R.length > 1) { R.pop(); render(); return true; }
  return false;
};
window.toastMsg = toast;
window.onExport = function (ok) { toast(ok ? 'Archivo guardado' : 'No se pudo guardar el archivo'); };
window.onImport = function (t) {
  var n; try { n = load(t); } catch (e) { toast(e.message); return; }
  var f = function () { var old = S; S = n; if (!saved) saved = JSON.stringify(old || n); if (commit(function () {}, 'Copia recuperada')) { sheets = []; reset(); saveUi(); if (S.smtp.host) try { N.mailSave(JSON.stringify(S.smtp)); } catch (e) {} render(); toast('Copia recuperada'); } };
  if (S) ask('¿Reemplazar tus datos?', 'La copia tiene ' + n.accounts.length + ' cuentas y ' + n.txs.length + ' movimientos. Sustituirá todo lo que hay ahora.', 'Reemplazar', f); else f();
};

/* ---------- arranque ---------- */
if (DEMO && DEMO !== 'lock') {
  if (DEMO === 'start') { unlocked = true; render(); }
  else {
    window.onAuth(true);
    var x = DEMO.split('-');
    if (V[x[0]] && x[0] !== 'home') { R.push({ p: x[0], id: x[1] }); render(); }
    else if (x[0] === 'add') A.add();
    else if (x[0] === 'inv') newInv(S.clients[0], draftOf(S.invoices[2]));
    else if (x[0] === 'send') { open('send', { id: 'v3', to: 'maria@ejemplo.com' }); live(); }
    else if (x[0] === 'cfg') { go('set'); var b = document.createElement('i'); b.setAttribute('data-v', x[1]); A.cfg(b); }
    else if (x[0] === 'gasto') newTx('out', { raw: '25.50', cat: 'g-comida' });
    else if (x[0] === 'dark') { S.theme = 'dark'; render(); }
  }
} else render();
})();
