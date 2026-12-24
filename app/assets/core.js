/* Lógica financiera pura (sin pantalla). Los importes son enteros en centésimas. */
var Core = (function () {
  // código: [símbolo, decimales, miles, decimal, nombre]
  var CUR = {
    USD: ['$', 2, ',', '.', 'Dólar'],
    COP: ['$', 0, '.', ',', 'Peso colombiano'],
    PEN: ['S/ ', 2, ',', '.', 'Sol peruano'],
    MXN: ['$', 2, ',', '.', 'Peso mexicano'],
    DOP: ['RD$', 2, ',', '.', 'Peso dominicano'],
    ARS: ['$', 2, '.', ',', 'Peso argentino'],
    CLP: ['$', 0, '.', ',', 'Peso chileno'],
    BOB: ['Bs ', 2, '.', ',', 'Boliviano'],
    PYG: ['₲ ', 0, '.', ',', 'Guaraní'],
    UYU: ['$U ', 2, '.', ',', 'Peso uruguayo'],
    VES: ['Bs. ', 2, '.', ',', 'Bolívar'],
    GTQ: ['Q', 2, ',', '.', 'Quetzal'],
    HNL: ['L ', 2, ',', '.', 'Lempira'],
    NIO: ['C$', 2, ',', '.', 'Córdoba'],
    CRC: ['₡', 0, '.', ',', 'Colón'],
    EUR: ['€', 2, '.', ',', 'Euro']
  };
  var REGION = { EC: 'USD', US: 'USD', SV: 'USD', PA: 'USD', PR: 'USD', CO: 'COP', PE: 'PEN', MX: 'MXN', DO: 'DOP', AR: 'ARS', CL: 'CLP', BO: 'BOB', PY: 'PYG', UY: 'UYU', VE: 'VES', GT: 'GTQ', HN: 'HNL', NI: 'NIO', CR: 'CRC', ES: 'EUR' };
  var MAX = 1e14; // un billón (10^12) en centésimas: lejos del límite exacto de JS

  function guessCurrency(lang) {
    var m = /-([A-Z]{2})\b/.exec(lang || '');
    return (m && REGION[m[1]]) || 'USD';
  }

  /* Acepta 1250 · 1,250.50 · 1.250,50 · 12,5. Devuelve centésimas o null. */
  function parseAmount(txt, cur) {
    var s = String(txt == null ? '' : txt).replace(/[^\d.,\-]/g, '');
    var neg = s.charAt(0) === '-';
    s = s.replace(/-/g, '');
    if (!/\d/.test(s)) return null;
    var last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    var whole = s, frac = '';
    if (last >= 0) {
      var ch = s.charAt(last), after = s.slice(last + 1);
      var times = s.split(ch).length - 1;
      var both = s.indexOf('.') >= 0 && s.indexOf(',') >= 0;
      if (times === 1 && (both || after.length !== 3)) { whole = s.slice(0, last); frac = after; }
      if (times === 1 && !both && last === 0) { whole = '0'; frac = after; }
    }
    if (frac.length > 2) return null;
    whole = whole.replace(/[.,]/g, '') || '0';
    if (whole.length > 13) return null;
    var c = parseInt(whole, 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
    if (CUR[cur] && CUR[cur][1] === 0) c = Math.round(c / 100) * 100;
    if (c > MAX) return null;
    return neg ? -c : c;
  }

  function group(n, sep) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep); }
  function fmt(c, cur, plus) {
    var k = CUR[cur] || CUR.USD, a = Math.abs(Math.round(c));
    if (k[1] === 0) a = Math.round(a / 100) * 100;
    var out = k[0] + group(Math.floor(a / 100), k[2]);
    if (k[1]) out += k[3] + ('0' + (a % 100)).slice(-2);
    return (c < 0 && a ? '−' : plus && a ? '+' : '') + out;
  }
  function fmtShort(c, cur) {
    var k = CUR[cur] || CUR.USD, a = Math.abs(c) / 100, s = c < 0 ? '−' : '';
    function d(x, u) { return s + k[0].trim() + (x >= 100 || x % 1 < 0.05 ? String(Math.round(x)) : x.toFixed(1).replace('.', k[3])) + u; }
    if (a >= 999500) return d(a / 1e6, 'M');
    if (a >= 1000) return d(a / 1e3, 'k');
    return s + k[0].trim() + Math.round(a);
  }
  /* Texto editable para un campo de importe */
  function plain(c, cur) {
    if (!c) return '';
    var k = CUR[cur] || CUR.USD, a = Math.abs(c), f = a % 100;
    return (c < 0 ? '-' : '') + Math.floor(a / 100) + (k[1] && f ? k[3] + ('0' + f).slice(-2) : '');
  }

  function p2(n) { return ('0' + n).slice(-2); }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function today() { return iso(new Date()); }
  function isDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m || +m[1] < 1970) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return iso(d) === s;
  }
  function addDays(s, n) { var a = s.split('-'); return iso(new Date(+a[0], +a[1] - 1, +a[2] + n)); }
  function addMonths(s, n, day) {
    var a = s.split('-'), y = +a[0], m = +a[1] - 1 + n, want = day || +a[2];
    var end = new Date(y, m + 1, 0).getDate();
    return iso(new Date(y, m, Math.min(want, end)));
  }
  function addYm(ym, n) { return addMonths(ym + '-01', n).slice(0, 7); }
  function diffDays(a, b) { var x = a.split('-'), y = b.split('-'); return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 864e5); }

  var seq = 0;
  function id() { return Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6); }

  function defaultCats() {
    return [
      ['g-comida', 'out', 'Comida', 'food', 1], ['g-super', 'out', 'Mercado', 'cart', 2], ['g-transp', 'out', 'Transporte', 'car', 0],
      ['g-hogar', 'out', 'Hogar', 'home', 6], ['g-serv', 'out', 'Servicios', 'bolt', 3], ['g-salud', 'out', 'Salud', 'heart', 7],
      ['g-educ', 'out', 'Educación', 'book', 0], ['g-ocio', 'out', 'Ocio', 'game', 4], ['g-ropa', 'out', 'Ropa', 'shirt', 6],
      ['g-negocio', 'out', 'Negocio', 'case', 5], ['g-prest', 'out', 'Préstamos', 'hand', 3], ['g-otros', 'out', 'Otros gastos', 'dots', 0],
      ['i-sueldo', 'in', 'Sueldo', 'case', 5], ['i-ventas', 'in', 'Ventas', 'tag', 2], ['i-extra', 'in', 'Trabajo extra', 'bolt', 3],
      ['i-cobros', 'in', 'Cobros', 'hand', 0], ['i-interes', 'in', 'Intereses', 'trend', 6], ['i-regalo', 'in', 'Regalos', 'gift', 4],
      ['i-otros', 'in', 'Otros ingresos', 'dots', 0]
    ].map(function (c) { return { id: c[0], type: c[1], name: c[2], icon: c[3], color: c[4] }; });
  }
  function empty(cur) {
    return { v: 1, name: '', cur: cur || 'USD', theme: 'auto', hide: false, accounts: [], cats: defaultCats(), txs: [], debts: [], goals: [], budgets: {} };
  }

  function balances(S, until) {
    var b = {};
    S.accounts.forEach(function (a) { b[a.id] = a.initial; });
    S.txs.forEach(function (t) {
      if (until && t.date > until) return;
      if (t.type === 'in') b[t.acc] += t.amount;
      else { b[t.acc] -= t.amount; if (t.type === 'tr') b[t.to] += t.amount; }
    });
    return b;
  }
  function total(S, until) { var b = balances(S, until), s = 0; for (var k in b) s += b[k]; return s; }
  function month(S, ym, acc) {
    var r = { in: 0, out: 0, n: 0 };
    S.txs.forEach(function (t) {
      if (t.type === 'tr' || t.date.slice(0, 7) !== ym || (acc && t.acc !== acc)) return;
      r[t.type] += t.amount; r.n++;
    });
    r.net = r.in - r.out;
    return r;
  }
  function byCat(S, ym, type, acc) {
    var m = {};
    S.txs.forEach(function (t) { if (t.type === type && t.date.slice(0, 7) === ym && (!acc || t.acc === acc)) m[t.cat] = (m[t.cat] || 0) + t.amount; });
    return Object.keys(m).map(function (k) { return { cat: k, amount: m[k] }; }).sort(function (a, b) { return b.amount - a.amount; });
  }
  function series(S, ym, n, acc) {
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var k = addYm(ym, -i), r = month(S, k, acc), b = balances(S, k + '-31');
      r.ym = k;
      r.balance = acc ? b[acc] : Object.keys(b).reduce(function (s, x) { return s + b[x]; }, 0);
      out.push(r);
    }
    return out;
  }
  function paid(S, debtId, except) {
    return S.txs.reduce(function (s, t) { return t.debt === debtId && t.id !== except ? s + t.amount : s; }, 0);
  }
  function debtInfo(S, d, now) {
    var p = paid(S, d.id), left = Math.max(0, d.amount - p), days = diffDays(now || today(), d.due);
    return { paid: p, left: left, days: days, state: left === 0 ? 'done' : days < 0 ? 'late' : days <= 7 ? 'soon' : 'open' };
  }
  function pending(S, kind) {
    return S.debts.reduce(function (s, d) { return d.kind === kind ? s + debtInfo(S, d).left : s; }, 0);
  }

  /* Validaciones: devuelven {campo: mensaje} */
  function checkTx(S, t) {
    var e = {}, has = function (x) { return S.accounts.some(function (a) { return a.id === x; }); };
    if (t.amount === null) e.amount = 'Escribe un importe válido, por ejemplo 25.50';
    else if (!(t.amount > 0)) e.amount = 'El importe debe ser mayor que cero';
    if (!has(t.acc)) e.acc = 'Elige una cuenta';
    if (t.type === 'tr') { if (!has(t.to)) e.to = 'Elige la cuenta de destino'; else if (t.to === t.acc) e.to = 'Elige una cuenta distinta a la de origen'; }
    else if (!S.cats.some(function (c) { return c.id === t.cat && c.type === t.type; })) e.cat = 'Elige una categoría';
    if (!isDate(t.date)) e.date = 'Elige una fecha';
    else if (t.date > today()) e.date = 'La fecha aún no llega. Para algo futuro usa Por cobrar o Por pagar';
    if (t.debt && !e.amount) {
      var d = S.debts.filter(function (x) { return x.id === t.debt; })[0];
      if (d && t.amount > d.amount - paid(S, d.id, t.id)) e.amount = 'Supera lo pendiente: ' + fmt(d.amount - paid(S, d.id, t.id), S.cur);
    }
    return e;
  }
  function checkDebt(S, d) {
    var e = {};
    if (!d.who) e.who = 'Escribe un nombre';
    if (d.amount === null || !(d.amount > 0)) e.amount = 'Escribe un importe mayor que cero';
    else if (d.id && d.amount < paid(S, d.id)) e.amount = 'Ya hay abonos por ' + fmt(paid(S, d.id), S.cur);
    if (!isDate(d.due)) e.due = 'Elige la fecha de vencimiento';
    return e;
  }

  /* Si una cuenta mensual queda saldada, crea la del mes siguiente (una sola vez). */
  function rollDebt(S, debtId) {
    var d = S.debts.filter(function (x) { return x.id === debtId; })[0];
    if (!d || !d.repeat || d.next || debtInfo(S, d).left > 0) return null;
    var day = d.day || +d.due.slice(8);
    var n = { id: id(), kind: d.kind, who: d.who, amount: d.amount, due: addMonths(d.due, 1, day), day: day, cat: d.cat, note: d.note, repeat: true };
    d.next = n.id; S.debts.push(n);
    return n;
  }

  /* Comprueba una copia de seguridad entera antes de aceptarla. Lanza Error si algo no cuadra. */
  function restore(text) {
    var o, bad = function (m) { throw new Error(m); };
    try { o = JSON.parse(text); } catch (x) { bad('El archivo no es una copia de ECUAFIN'); }
    if (!o || o.v !== 1 || !CUR[o.cur]) bad('El archivo no es una copia de ECUAFIN');
    ['accounts', 'cats', 'txs', 'debts', 'goals'].forEach(function (k) { if (!Array.isArray(o[k])) bad('La copia está incompleta'); });
    var int = function (n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && Math.abs(n) <= MAX; };
    var str = function (x) { return typeof x === 'string'; }, okId = function (x) { return str(x) && /^[\w-]{1,40}$/.test(x); };
    var acc = {}, cat = {}, deb = {}, seen = {};
    var uniq = function (x) { if (!okId(x.id) || seen[x.id]) bad('La copia tiene datos dañados'); seen[x.id] = 1; };
    o.accounts.forEach(function (a) { uniq(a); if (!str(a.name) || !int(a.initial)) bad('Hay una cuenta dañada en la copia'); acc[a.id] = 1; });
    o.cats.forEach(function (c) { uniq(c); if (!str(c.name) || (c.type !== 'in' && c.type !== 'out')) bad('Hay una categoría dañada en la copia'); cat[c.id] = c.type; });
    if (cat['g-otros'] !== 'out' || cat['i-otros'] !== 'in') bad('Faltan categorías básicas en la copia');
    o.debts.forEach(function (d) { uniq(d); if (!str(d.who) || !int(d.amount) || d.amount <= 0 || !isDate(d.due) || (d.kind !== 'cobrar' && d.kind !== 'pagar')) bad('Hay una cuenta por cobrar o pagar dañada en la copia'); deb[d.id] = 1; });
    o.txs.forEach(function (t) {
      uniq(t);
      var ok = int(t.amount) && t.amount > 0 && isDate(t.date) && acc[t.acc] && (t.type === 'tr' ? acc[t.to] && t.to !== t.acc : (t.type === 'in' || t.type === 'out') && cat[t.cat] === t.type) && (!t.debt || deb[t.debt]);
      if (!ok) bad('Hay un movimiento dañado en la copia');
    });
    o.goals.forEach(function (g) { uniq(g); if (!str(g.name) || !int(g.target) || g.target <= 0 || !int(g.saved) || g.saved < 0) bad('Hay una meta dañada en la copia'); });
    var bud = {}; for (var k in (o.budgets || {})) if (cat[k] === 'out' && int(o.budgets[k]) && o.budgets[k] > 0) bud[k] = o.budgets[k];
    o.budgets = bud; o.name = str(o.name) ? o.name : ''; o.hide = !!o.hide;
    if (['auto', 'light', 'dark'].indexOf(o.theme) < 0) o.theme = 'auto';
    return o;
  }

  function csv(S) {
    var A = {}, C = {}, k = CUR[S.cur];
    S.accounts.forEach(function (a) { A[a.id] = a.name; }); S.cats.forEach(function (c) { C[c.id] = c.name; });
    var q = function (x) { x = String(x || ''); if (/^[=+\-@\t]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
    var T = { in: 'Ingreso', out: 'Gasto', tr: 'Transferencia' };
    var rows = S.txs.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).map(function (t) {
      var n = Math.floor(t.amount / 100) + (k[1] ? ',' + p2(t.amount % 100) : '');
      return [t.date, T[t.type], n, q(A[t.acc]), q(t.to ? A[t.to] : ''), q(C[t.cat]), q(t.who), q(t.note)].join(';');
    });
    return '\ufeff' + ['Fecha;Tipo;Importe;Cuenta;Cuenta destino;Categoría;Persona o comercio;Nota'].concat(rows).join('\r\n');
  }

  function demo() {
    var S = empty('USD'), T = today(), ym = T.slice(0, 7);
    S.name = 'Alex';
    S.accounts = [
      { id: 'a1', name: 'Banco principal', type: 'ahorros', last4: '4821', color: 0, initial: 185000 },
      { id: 'a2', name: 'Cuenta negocio', type: 'corriente', last4: '0937', color: 1, initial: 92000 },
      { id: 'a3', name: 'Efectivo', type: 'efectivo', last4: '', color: 2, initial: 12000 },
      { id: 'a4', name: 'Tarjeta de crédito', type: 'credito', last4: '7710', color: 3, initial: -21000 }
    ];
    var n = 0, add = function (type, amount, acc, cat, date, who, x) {
      if (date > T) return;
      var t = { id: 'd' + (n++), type: type, amount: amount, acc: acc, date: date, who: who || '', note: '' };
      if (type === 'tr') t.to = cat; else t.cat = cat;
      for (var k in x || {}) t[k] = x[k];
      S.txs.push(t);
    };
    for (var i = 5; i >= 0; i--) {
      var m = addYm(ym, -i), w = [0, 18, -9, 25, 7, 14][i], D = function (d) { return m + '-' + p2(d); };
      add('in', 145000, 'a1', 'i-sueldo', D(1), 'Empresa');
      add('out', 38000, 'a1', 'g-hogar', D(2), 'Arriendo');
      add('in', 42000 + w * 900, 'a2', 'i-ventas', D(4), 'Ventas de la semana');
      add('out', 14250 + w * 110, 'a4', 'g-super', D(5), 'Supermercado');
      add('out', 4890, 'a1', 'g-serv', D(7), 'Luz y agua');
      add('tr', 15000, 'a1', 'a3', D(8), '');
      add('out', 2350 + w * 40, 'a3', 'g-comida', D(9), 'Almuerzo');
      add('out', 3500, 'a4', 'g-transp', D(11), 'Gasolina');
      add('out', 18000 + w * 300, 'a2', 'g-negocio', D(12), 'Mercadería');
      add('in', 25500 + w * 500, 'a2', 'i-ventas', D(15), 'Pedido por encargo');
      add('out', 6200 + w * 130, 'a3', 'g-comida', D(17), 'Restaurante');
      add('tr', 18000, 'a1', 'a4', D(18), '');
      add('out', 4500, 'a4', 'g-ocio', D(20), 'Cine y salida');
      add('out', 5600 + w * 60, 'a1', 'g-salud', D(22), 'Farmacia');
    }
    S.debts = [
      { id: 'q1', kind: 'cobrar', who: 'María Torres', amount: 32000, due: addDays(T, 4), cat: 'i-cobros', note: 'Venta a crédito', repeat: false },
      { id: 'q2', kind: 'cobrar', who: 'Carlos Peña', amount: 15000, due: addDays(T, -3), cat: 'i-cobros', note: 'Arreglo de equipo', repeat: false },
      { id: 'q3', kind: 'pagar', who: 'Internet del hogar', amount: 3490, due: addDays(T, 2), cat: 'g-serv', note: '', repeat: true },
      { id: 'q4', kind: 'pagar', who: 'Proveedor de mercadería', amount: 48000, due: addDays(T, 12), cat: 'g-negocio', note: 'Factura 118', repeat: false }
    ];
    add('in', 12000, 'a1', 'i-cobros', addDays(T, -1), 'María Torres', { debt: 'q1' });
    S.budgets = { 'g-super': 20000, 'g-comida': 10000, 'g-transp': 5000, 'g-ocio': 4000 };
    S.goals = [{ id: 'm1', name: 'Fondo de emergencia', target: 300000, saved: 126000 }, { id: 'm2', name: 'Viaje a la playa', target: 80000, saved: 52000 }];
    return S;
  }

  return { CUR: CUR, guessCurrency: guessCurrency, parseAmount: parseAmount, fmt: fmt, fmtShort: fmtShort, plain: plain, today: today, isDate: isDate, addDays: addDays, addMonths: addMonths, addYm: addYm, diffDays: diffDays, id: id, empty: empty, balances: balances, total: total, month: month, byCat: byCat, series: series, paid: paid, debtInfo: debtInfo, pending: pending, checkTx: checkTx, checkDebt: checkDebt, rollDebt: rollDebt, restore: restore, csv: csv, demo: demo };
})();
if (typeof module !== 'undefined') module.exports = Core;
