/* Facturación pura (sin pantalla): cálculos, validación, PDF y plantilla de correo. Importes en centésimas. */
var Fac = (function () {
  var C = typeof Core !== 'undefined' ? Core : require('./core.js');
  var FINAL = '9999999999999', LINE_MAX = 1e11;
  var NAVY = [[4, 85, 269, 85, 233, 143, 72, 143, 72, 217, 4, 270], [4, 298, 97, 227, 213, 227, 176, 287, 72, 287, 72, 370, 240, 370, 240, 306, 322, 252, 322, 430, 4, 430], [346, 237, 428, 183, 428, 430, 346, 430], [452, 167, 534, 113, 534, 430, 452, 430]];
  var GREEN = [[240, 190, 322, 162, 322, 226, 240, 279], [346, 108, 428, 80, 428, 156, 346, 210], [452, 30, 534, 2, 534, 88, 452, 141]];
  var DOCS = { cedula: 'Cédula', ruc: 'RUC', pasaporte: 'Pasaporte', final: 'Consumidor final' };

  function defaults() {
    return {
      biz: { name: 'ECUAFIN', legal: '', ruc: '', address: '', phone: '', email: 'contacto@grupoalarcon.com.ec', web: '', logo: '' },
      inv: { title: 'Factura', prefix: '001-001-', next: 1, iva: 1500, days: 15, bank: '', note: 'Gracias por tu confianza.', legend: 'Documento comercial. No reemplaza a la factura electrónica autorizada por el SRI.' },
      mail: { auto: true, subject: 'Tu factura {numero} de {empresa}', hello: 'Hola, {cliente}:', body: 'Te enviamos la factura {numero} por {total}. La tienes adjunta en PDF y este es el resumen.', btnWa: 'Escribir por WhatsApp', btnMail: 'Responder por correo', foot: 'Gracias por confiar en {empresa}.' },
      smtp: { from: '', host: '', port: 465, sec: 'ssl', user: '', sender: '', copy: '' },
      wa: { code: '593', msg: 'Hola, {cliente}. Te comparto la factura {numero} por {total}. Vence el {vence}. {empresa}' },
      ui: { accent: 0, lock: 1, title: 'Tu dinero, claro y contigo', sub: 'Entra con la misma seguridad que usa tu móvil.', accounts: true, invoices: true, due: true, last: true },
      notif: { on: true, hour: '09:00', days: 3, late: true, cobrar: true, pagar: true, invoices: true, amounts: true, asked: false },
      clients: [], invoices: []
    };
  }
  /* Añade lo que falte a datos guardados con la versión anterior. */
  function ensure(S) {
    var D = defaults();
    Object.keys(D).forEach(function (k) {
      if (Array.isArray(D[k])) { if (!Array.isArray(S[k])) S[k] = []; return; }
      if (!S[k] || typeof S[k] !== 'object') S[k] = {};
      for (var f in D[k]) if (typeof S[k][f] !== typeof D[k][f]) S[k][f] = D[k][f];
    });
    return S;
  }
  /* Comprueba las facturas de una copia. Lanza Error si algo no cuadra. */
  function check(S) {
    ensure(S);
    var bad = function () { throw new Error('Hay una factura dañada en la copia'); }, str = function (x) { return typeof x === 'string'; }, ok = function (x) { return str(x) && /^[\w-]{1,40}$/.test(x); }, ids = {}, nums = {};
    S.clients = S.clients.filter(function (c) { return c && ok(c.id) && str(c.name) && str(c.doc); });
    S.invoices.forEach(function (f) {
      if (!f || !ok(f.id) || ids[f.id] || !str(f.num) || nums[f.num] || !C.isDate(f.date) || !C.isDate(f.due) || !f.client || !str(f.client.name) || !Array.isArray(f.items) || !f.items.length || !f.disc) bad();
      ids[f.id] = nums[f.num] = 1;
      f.items.forEach(function (i) { if (!str(i.desc) || !(i.qty > 0) || !(i.price >= 0) || i.qty % 1 || i.price % 1) bad(); });
      var t = totals(f); if (!(t.total > 0) || t.total % 1) bad();
    });
    S.txs.forEach(function (t) { if (t.inv && !ids[t.inv]) bad(); });
    if (S.biz.logo && !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(S.biz.logo)) S.biz.logo = '';
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(S.notif.hour)) S.notif.hour = '09:00';
    if (!(S.inv.next >= 1) || S.inv.next % 1) S.inv.next = 1;
    return S;
  }

  function parseQty(s) { // milésimas; acepta 2 · 1.5 · 1,5
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(s)) return null;
    return Math.round(parseFloat(s) * 1000);
  }
  function qtyTxt(q) { return String(q / 1000); }
  function parsePct(s) { // centésimas de punto
    s = String(s == null ? '' : s).trim().replace('%', '').replace(',', '.');
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
    var v = Math.round(parseFloat(s) * 100); return v > 10000 ? null : v;
  }
  function pctTxt(v) { return String(v / 100); }

  function totals(f) {
    var g = 0, z = 0, rows = f.items.map(function (i) { var r = Math.round(i.qty * i.price / 1000); if (i.iva) g += r; else z += r; return r; });
    var sub = g + z, disc = f.disc.t === 'pct' ? Math.round(sub * f.disc.v / 10000) : Math.min(f.disc.v, sub), dg = sub ? Math.min(g, Math.round(disc * (g / sub))) : 0;
    if (disc - dg > z) dg = disc - z;
    var bg = g - dg, bz = z - (disc - dg), iva = Math.round(bg * f.iva / 10000);
    return { rows: rows, sub: sub, disc: disc, baseIva: bg, base0: bz, iva: iva, total: bg + bz + iva };
  }
  function paid(S, f) { return S.txs.reduce(function (s, t) { return t.inv === f.id ? s + t.amount : s; }, 0); }
  function info(S, f, now) {
    var T = totals(f), p = paid(S, f), left = f.manual ? 0 : Math.max(0, T.total - p), days = C.diffDays(now || C.today(), f.due);
    var st = f.void ? 'void' : left === 0 ? 'paid' : days < 0 ? 'late' : p > 0 ? 'part' : 'open';
    return { t: T, paid: p, left: f.void ? 0 : left, days: days, state: st };
  }
  var NAMES = { void: 'Anulada', paid: 'Pagada', late: 'Vencida', part: 'Abonada', open: 'Pendiente' };
  function number(S) { var n = S.inv.next, s, used = {}; S.invoices.forEach(function (f) { used[f.num] = 1; }); do { s = S.inv.prefix + ('00000000' + n).slice(-Math.max(9, String(n).length)); n++; } while (used[s]); return { num: s, next: n }; }

  function okCedula(d) {
    if (!/^\d{10}$/.test(d)) return false;
    var p = +d.slice(0, 2); if (!((p >= 1 && p <= 24) || p === 30) || +d[2] > 5) return false;
    for (var s = 0, i = 0; i < 9; i++) { var n = +d[i] * (i % 2 ? 1 : 2); s += n > 9 ? n - 9 : n; }
    return (10 - s % 10) % 10 === +d[9];
  }
  function okRuc(d) { var p = +String(d).slice(0, 2); return /^\d{13}$/.test(d) && ((p >= 1 && p <= 24) || p === 30) && d.slice(-3) !== '000'; }
  function okEmail(e) { return e.length < 120 && /^[A-Za-z0-9._%+\-]+@([A-Za-z0-9]([A-Za-z0-9\-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(e) && e.indexOf('..') < 0; }
  function waPhone(p, code) { var d = String(p || '').replace(/[^\d+]/g, ''); if (d.charAt(0) === '+') return d.slice(1); if (d.indexOf('00') === 0) return d.slice(2); if (d.charAt(0) === '0') return code + d.slice(1); return d.length > 10 || d.indexOf(code) === 0 ? d : d ? code + d : ''; }
  function checkClient(c) {
    var e = {};
    if (!c.name) e.name = 'Escribe el nombre del cliente';
    if (c.docType === 'cedula' && !okCedula(c.doc)) e.doc = /^\d{10}$/.test(c.doc) ? 'Esta cédula no es válida. Revisa los números' : 'La cédula tiene 10 números';
    if (c.docType === 'ruc' && !okRuc(c.doc)) e.doc = 'El RUC tiene 13 números y termina en 001';
    if (c.docType === 'pasaporte' && !/^[A-Za-z0-9\-]{4,20}$/.test(c.doc)) e.doc = 'Escribe el número de pasaporte';
    if (c.email && !okEmail(c.email)) e.email = 'Revisa el correo, por ejemplo nombre@correo.com';
    if (c.phone && !/^\+?[\d\s\-()]{7,20}$/.test(c.phone)) e.phone = 'Revisa el número de teléfono';
    return e;
  }

  function dmy(d) { return d.split('-').reverse().join('/'); }
  function vars(S, f) {
    var t = info(S, f);
    return { cliente: f.client.name, numero: f.num, total: C.fmt(t.t.total, S.cur), pendiente: C.fmt(t.left, S.cur), fecha: dmy(f.date), vence: dmy(f.due), empresa: S.biz.name };
  }
  function fill(s, v) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return v.hasOwnProperty(k) ? v[k] : m; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function sum(S, f) {
    var i = info(S, f), t = i.t, m = function (c) { return C.fmt(c, S.cur); }, L = [['Subtotal', m(t.sub)]];
    if (t.disc) L.push(['Descuento' + (f.disc.t === 'pct' ? ' ' + pctTxt(f.disc.v) + ' %' : ''), m(-t.disc)]);
    if (t.base0) L.push(['Base 0 %', m(t.base0)]);
    if (t.baseIva) { L.push(['Base ' + pctTxt(f.iva) + ' %', m(t.baseIva)]); L.push(['IVA ' + pctTxt(f.iva) + ' %', m(t.iva)]); }
    return { rows: L, total: m(t.total), info: i };
  }

  /* Correo: HTML con tablas y estilos en línea, que es lo que respetan Gmail y Outlook. */
  function mail(S, f, logo) {
    var v = vars(S, f), q = sum(S, f), M = S.mail, B = S.biz, m = function (c) { return esc(C.fmt(c, S.cur)); }, font = 'font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;';
    var subj = fill(M.subject, v).replace(/[\r\n]+/g, ' ').slice(0, 180), hello = fill(M.hello, v), body = fill(M.body, v), foot = fill(M.foot, v);
    var wa = waPhone(B.phone, S.wa.code), br = function (s) { return esc(s).replace(/\n/g, '<br>'); };
    function btn(href, label, on) { return '<td style="padding:0 6px 10px"><a href="' + esc(href) + '" style="' + font + 'display:inline-block;padding:14px 22px;border-radius:12px;font-size:15px;font-weight:700;text-decoration:none;' + (on ? 'background:#0fbf88;color:#05231a' : 'background:#e6edf3;color:#133153') + '">' + esc(label) + '</a></td>'; }
    var btns = (wa && M.btnWa ? btn('https://wa.me/' + wa + '?text=' + encodeURIComponent('Hola, escribo por la factura ' + f.num), M.btnWa, true) : '') + (B.email && M.btnMail ? btn('mailto:' + B.email + '?subject=' + encodeURIComponent('Factura ' + f.num), M.btnMail, !wa) : '');
    var items = f.items.map(function (i, n) { return '<tr><td style="' + font + 'padding:11px 0;border-top:1px solid #dbe3eb;font-size:14px;color:#0e2036">' + esc(i.desc) + '<br><span style="color:#526377;font-size:13px">' + esc(qtyTxt(i.qty)) + ' × ' + m(i.price) + '</span></td><td align="right" valign="top" style="' + font + 'padding:11px 0;border-top:1px solid #dbe3eb;font-size:14px;color:#0e2036;white-space:nowrap">' + m(q.info.t.rows[n]) + '</td></tr>'; }).join('');
    var tot = q.rows.map(function (r) { return '<tr><td style="' + font + 'padding:3px 0;font-size:14px;color:#526377">' + esc(r[0]) + '</td><td align="right" style="' + font + 'padding:3px 0;font-size:14px;color:#0e2036;white-space:nowrap">' + esc(r[1]) + '</td></tr>'; }).join('');
    var contact = [B.phone, B.email, B.web].filter(Boolean).map(esc).join(' &nbsp;|&nbsp; ');
    var html = '<div style="display:none;max-height:0;overflow:hidden">' + esc(body).slice(0, 140) + '</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9eff4"><tr><td align="center" style="padding:24px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:20px;overflow:hidden">' +
      '<tr><td style="background:#133153;padding:22px 26px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#ffffff;border-radius:14px;padding:9px 11px"><img src="' + logo + '" alt="' + esc(B.name) + '" height="44" style="display:block;height:44px;border:0"></td><td style="' + font + 'padding-left:14px;color:#ffffff;font-size:22px;font-weight:800">' + esc(B.name) + '</td></tr></table></td></tr><tr><td style="background:#0fbf88;height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>' +
      '<tr><td style="padding:28px 26px 8px"><p style="' + font + 'margin:0 0 10px;font-size:23px;line-height:1.25;font-weight:800;color:#0e2036">' + br(hello) + '</p><p style="' + font + 'margin:0;font-size:15px;line-height:1.55;color:#34475c">' + br(body) + '</p></td></tr>' +
      '<tr><td style="padding:16px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f8;border-radius:16px"><tr><td style="' + font + 'padding:18px 20px;color:#526377;font-size:13px">' + esc(S.inv.title) + ' ' + esc(f.num) + '<br><span style="font-size:30px;line-height:1.3;font-weight:800;color:#133153">' + esc(q.total) + '</span><br>Emitida: ' + dmy(f.date) + ' &nbsp;|&nbsp; ' + (q.info.state === 'paid' ? '<b style="color:#08775b">Pagada</b>' : q.info.state === 'void' ? '<b>Anulada</b>' : '<b style="color:#0e2036">Vence: ' + dmy(f.due) + '</b>') + '</td></tr></table></td></tr>' +
      (btns ? '<tr><td align="center" style="padding:6px 20px 8px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' + btns + '</tr></table></td></tr>' : '') +
      '<tr><td style="padding:4px 26px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + items + '<tr><td colspan="2" style="border-top:1px solid #dbe3eb;height:10px;font-size:0">&nbsp;</td></tr>' + tot + '<tr><td style="' + font + 'padding:10px 0 0;font-size:17px;font-weight:800;color:#0e2036">Total</td><td align="right" style="' + font + 'padding:10px 0 0;font-size:17px;font-weight:800;color:#0e2036;white-space:nowrap">' + esc(q.total) + '</td></tr></table>' +
      (S.inv.bank ? '<p style="' + font + 'margin:20px 0 0;font-size:14px;line-height:1.5;color:#34475c"><b style="color:#0e2036">Cómo pagar</b><br>' + br(S.inv.bank) + '</p>' : '') + '</td></tr>' +
      '<tr><td align="center" style="' + font + 'background:#133153;padding:22px 26px;color:#d5e1ee;font-size:13px;line-height:1.6"><b style="color:#ffffff;font-size:14px">' + br(foot) + '</b><br>' + contact + (B.address ? '<br>' + esc(B.address) : '') + (S.inv.legend ? '<br><span style="font-size:12px">' + esc(S.inv.legend) + '</span>' : '') + '</td></tr></table></td></tr></table>';
    var text = hello + '\n\n' + body + '\n\n' + S.inv.title + ' ' + f.num + '\nTotal: ' + q.total + '\nVence: ' + dmy(f.due) + '\n\n' + foot + '\n' + [B.name, B.phone, B.email, B.web].filter(Boolean).join('\n');
    return { subject: subj, html: html, text: text };
  }
  function page(html) { return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#e9eff4">' + html + '</body></html>'; }

  /* ---------- PDF ---------- */
  var WR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500], WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556];
  var MAP = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '−': 45, '\u00a0': 32 };
  function codes(s) {
    var o = []; s = String(s == null ? '' : s).replace(/₡/g, 'CRC ').replace(/₲/g, 'Gs ').replace(/[\r\n\t]/g, ' '); if (s.normalize) s = s.normalize('NFC');
    Array.from(s).forEach(function (ch) { var c = ch.codePointAt(0); o.push(MAP[ch] || ((c >= 32 && c < 127) || (c >= 160 && c <= 255) ? c : 63)); });
    return o;
  }
  function width(s, size, bold) { return codes(s).reduce(function (w, c) { return w + ((bold ? WB : WR)[c - 32] || 556); }, 0) * size / 1000; }
  function wrap(s, max, size, bold) {
    var out = [];
    String(s || '').split('\n').forEach(function (par) {
      var line = '';
      par.split(/\s+/).forEach(function (w) {
        while (width(w, size, bold) > max) { var k = w.length - 1; while (k > 1 && width(w.slice(0, k), size, bold) > max) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); }
        if (line && width(line + ' ' + w, size, bold) > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
      });
      out.push(line);
    });
    return out.filter(function (x, i) { return x || i; });
  }
  function jpegSize(b) { for (var i = 2; i < b.length - 9;) { if (b.charCodeAt(i) !== 255) return null; var m = b.charCodeAt(i + 1), n = b.charCodeAt(i + 2) * 256 + b.charCodeAt(i + 3); if (m >= 0xC0 && m <= 0xC3) return { h: b.charCodeAt(i + 5) * 256 + b.charCodeAt(i + 6), w: b.charCodeAt(i + 7) * 256 + b.charCodeAt(i + 8), n: b.charCodeAt(i + 9) }; i += 2 + n; } return null; }
  function unb64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('latin1'); }

  function pdf(S, f) {
    var W = 595, H = 842, M = 42, pages = [], o = '', q = sum(S, f), B = S.biz, I = S.inv;
    var INK = '0.055 0.125 0.212', MUTE = '0.322 0.388 0.467', NV = '0.075 0.192 0.325', GR = '0.031 0.71 0.498', WH = '1 1 1', SOFT = '0.945 0.961 0.973', LINE = '0.859 0.89 0.922';
    var n2 = function (n) { return (Math.round(n * 100) / 100).toString(); };
    function rect(x, y, w, h, c) { o += c + ' rg ' + n2(x) + ' ' + n2(H - y - h) + ' ' + n2(w) + ' ' + n2(h) + ' re f\n'; }
    function poly(P, x, y, k, c) { o += c + ' rg '; P.forEach(function (p) { for (var i = 0; i < p.length; i += 2) o += n2(x + p[i] * k) + ' ' + n2(H - y - p[i + 1] * k) + (i ? ' l ' : ' m '); o += 'h '; }); o += 'f\n'; }
    function text(x, y, s, size, c, bold, al) {
      if (al) x -= width(s, size, bold) * (al === 'r' ? 1 : .5);
      o += 'BT /' + (bold ? 'B' : 'R') + ' ' + size + ' Tf ' + (c || INK) + ' rg ' + n2(x) + ' ' + n2(H - y) + ' Td (' + codes(s).map(function (k) { var ch = String.fromCharCode(k); return ch === '(' || ch === ')' || ch === '\\' ? '\\' + ch : ch; }).join('') + ') Tj ET\n';
    }
    var jpg = null, dim = null; if (B.logo) { jpg = unb64(B.logo.split(',')[1]); dim = jpegSize(jpg); if (!dim) jpg = null; }
    // cabecera
    rect(0, 0, W, 112, NV); rect(0, 112, W, 5, GR);
    var tw = 70;
    if (jpg) { var k = Math.min(110 / dim.w, 50 / dim.h), iw = dim.w * k, ih = dim.h * k; tw = iw + 16; rect(M, 24, tw, 66, WH); o += 'q ' + n2(iw) + ' 0 0 ' + n2(ih) + ' ' + n2(M + 8) + ' ' + n2(H - 24 - 33 - ih / 2) + ' cm /L Do Q\n'; }
    else { rect(M, 24, tw, 66, WH); poly(NAVY, M + 8, 24 + 11, .1, NV); poly(GREEN, M + 8, 24 + 11, .1, GR); }
    var hx = M + tw + 14, hw = 380 - hx, hy = 50, ns = 20; while (ns > 11 && width(B.name, ns, true) > hw) ns--;
    text(hx, hy, wrap(B.name, hw, ns, true)[0] || '', ns, WH, true);
    [B.legal, B.ruc ? 'RUC ' + B.ruc : ''].filter(Boolean).forEach(function (s) { hy += 15; text(hx, hy, wrap(s, hw, 9.5)[0], 9.5, WH); });
    var ts = 21, tt = I.title.toUpperCase(); while (ts > 10 && width(tt, ts, true) > 165) ts--;
    text(W - M, 50, tt, ts, WH, true, 'r'); text(W - M, 68, 'N.º ' + f.num, 10.5, WH, false, 'r');
    var stn = NAMES[q.info.state].toUpperCase(); text(W - M, 86, stn, 9.5, '0.36 0.89 0.71', true, 'r');
    // cliente y datos
    var y = 146, c = f.client, L = y, R = y, half = 245, x2 = 320;
    text(M, y, 'Cliente', 9, MUTE, true); text(x2, y, 'Datos de emisión', 9, MUTE, true);
    wrap(c.name, half, 12, true).slice(0, 3).forEach(function (s) { L += 16; text(M, L, s, 12, INK, true); });
    [(DOCS[c.docType] || '') + (c.docType === 'final' ? '' : ' ' + c.doc), c.email, c.phone, c.address].filter(Boolean).forEach(function (s) { wrap(s, half, 9.5).slice(0, 3).forEach(function (z) { L += 13.5; text(M, L, z, 9.5); }); });
    [['Fecha', dmy(f.date)], ['Vence', dmy(f.due)]].forEach(function (r) { R += 15; text(x2, R, r[0], 9.5, MUTE); text(x2 + 52, R, r[1], 9.5, INK, true); });
    [B.address, B.phone, B.email, B.web].filter(Boolean).forEach(function (s) { wrap(s, W - M - x2, 9.5).slice(0, 2).forEach(function (z) { R += 13.5; text(x2, R, z, 9.5); }); });
    y = Math.max(L, R) + 24;
    var cq = 330, cp = 420, cv = 82, ct = W - M - 8;
    function head() { rect(M, y, W - 2 * M, 24, NV); text(M + 8, y + 16, 'Descripción', 9.5, WH, true); text(cq, y + 16, 'Cantidad', 9.5, WH, true, 'r'); text(cp, y + 16, 'Precio', 9.5, WH, true, 'r'); text(cp + 38, y + 16, 'IVA', 9.5, WH, true, 'r'); text(ct, y + 16, 'Total', 9.5, WH, true, 'r'); y += 24; }
    function next() { pages.push(o); o = ''; rect(0, 0, W, 5, GR); y = 42; }
    var fm = function (v) { return C.fmt(v, S.cur); }, LIM = H - 74;
    head();
    f.items.forEach(function (i, n) {
      var ls = wrap(i.desc, 210, 9.5), first = true;
      while (ls.length) {
        if (y + 24 > LIM) { next(); head(); }
        var fit = Math.max(1, Math.floor((LIM - y - 11) / 12.5)), part = ls.splice(0, fit), h = part.length * 12.5 + 11;
        if (n % 2) rect(M, y, W - 2 * M, h, SOFT);
        part.forEach(function (s, j) { text(M + 8, y + 16 + j * 12.5, s, 9.5); });
        if (first) { text(cq, y + 16, qtyTxt(i.qty), 9.5, INK, false, 'r'); text(cp, y + 16, fm(i.price), 9.5, INK, false, 'r'); text(cp + 38, y + 16, i.iva ? pctTxt(f.iva) + '%' : '0%', 9.5, INK, false, 'r'); text(ct, y + 16, fm(q.info.t.rows[n]), 9.5, INK, true, 'r'); }
        first = false; y += h;
      }
    });
    rect(M, y, W - 2 * M, .8, LINE); y += 14;
    // totales
    var extra = q.info.state !== 'void' && !f.manual && q.info.paid ? [['Abonado', fm(q.info.paid)], ['Saldo pendiente', fm(q.info.left)]] : [];
    var th = q.rows.length * 16 + 34 + extra.length * 16; if (y + th > LIM) next();
    var y0 = y, tx = 330;
    q.rows.forEach(function (r) { y += 16; text(tx, y, r[0], 10, MUTE); text(ct, y, r[1], 10, INK, false, 'r'); });
    y += 9; rect(tx - 10, y, W - M - tx + 10, 27, NV); text(tx, y + 18, 'Total', 12, WH, true); text(ct, y + 18, q.total, 12.5, WH, true, 'r'); y += 27;
    extra.forEach(function (r) { y += 16; text(tx, y, r[0], 10, MUTE); text(ct, y, r[1], 10, INK, true, 'r'); });
    var endT = y, pg = pages.length; y = y0 + 4;
    [['Cómo pagar', I.bank], ['Nota', f.note || I.note]].forEach(function (b) {
      if (!b[1]) return;
      var ls = wrap(b[1], pages.length === pg ? 255 : 500, 9.5);
      if (y + 26 > LIM) next();
      y += 12; text(M, y, b[0], 9, MUTE, true);
      ls.forEach(function (s) { if (y + 13 > LIM) next(); y += 13; text(M, y, s, 9.5); }); y += 8;
    });
    pages.push(o);
    pages = pages.map(function (p, i) {
      o = p; rect(M, H - 58, W - 2 * M, .8, LINE);
      var ft = [B.name, B.phone, B.email, B.web].filter(Boolean).join('  |  '); text(M, H - 42, wrap(ft, 440, 8.5)[0], 8.5, INK, true);
      if (I.legend) wrap(I.legend, 440, 8).slice(0, 2).forEach(function (s, j) { text(M, H - 30 + j * 10, s, 8, MUTE); });
      text(W - M, H - 42, 'Página ' + (i + 1) + ' de ' + pages.length, 8.5, MUTE, false, 'r');
      return o;
    });
    // documento
    var out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n', off = [], N = 0, base = jpg ? 7 : 6;
    function obj(s) { off.push(out.length); out += (++N) + ' 0 obj\n' + s + '\nendobj\n'; }
    function strp(s) { return '(' + codes(s).map(function (k) { var ch = String.fromCharCode(k); return /[()\\]/.test(ch) ? '\\' + ch : ch; }).join('') + ')'; }
    obj('<</Type/Catalog/Pages 2 0 R/Lang(es)>>');
    obj('<</Type/Pages/Count ' + pages.length + '/Kids[' + pages.map(function (p, i) { return (base + i * 2) + ' 0 R'; }).join(' ') + ']>>');
    obj('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'); obj('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
    obj('<</Title' + strp(I.title + ' ' + f.num) + '/Author' + strp(B.name) + '>>');
    if (jpg) obj('<</Type/XObject/Subtype/Image/Width ' + dim.w + '/Height ' + dim.h + '/BitsPerComponent 8/ColorSpace/' + (dim.n === 1 ? 'DeviceGray' : 'DeviceRGB') + '/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n' + jpg + '\nendstream');
    pages.forEach(function (p, i) { obj('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</Font<</R 3 0 R/B 4 0 R>>' + (jpg ? '/XObject<</L 6 0 R>>' : '') + '>>/Contents ' + (base + i * 2 + 1) + ' 0 R>>'); obj('<</Length ' + p.length + '>>\nstream\n' + p + 'endstream'); });
    var x = out.length; out += 'xref\n0 ' + (N + 1) + '\n0000000000 65535 f \n' + off.map(function (n) { return ('0000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (N + 1) + '/Root 1 0 R/Info 5 0 R>>\nstartxref\n' + x + '\n%%EOF';
    return out;
  }
  function b64(bin) { return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'latin1').toString('base64'); }
  function fileName(S, f) { return (S.inv.title + '-' + f.num).normalize('NFD').replace(/[^\w\-]+/g, '') + '.pdf'; }

  function demo(S) {
    ensure(S); var T = C.today();
    S.biz.legal = 'Grupo Alarcón'; S.biz.ruc = '0999999999001'; S.biz.address = 'Dirección de ejemplo, Ecuador'; S.biz.phone = '0990000000';
    S.inv.bank = 'Transferencia: Banco de ejemplo\nCuenta de ahorros 0000000000'; S.inv.next = 5;
    S.smtp = { from: 'ECUAFIN', host: 'mail.ejemplo.com', port: 465, sec: 'ssl', user: 'facturas@ejemplo.com', sender: '', copy: '' };
    S.clients = [{ id: 'k1', name: 'María Torres', docType: 'cedula', doc: '1710034065', email: 'maria@ejemplo.com', phone: '0991111111', address: 'Quito' }, { id: 'k2', name: 'Comercial Andina', docType: 'ruc', doc: '1790000001001', email: 'pagos@ejemplo.com', phone: '0992222222', address: 'Guayaquil' }];
    function F(id, n, c, date, due, items, disc, x) { var f = { id: id, num: '001-001-00000000' + n, date: date, due: due, client: JSON.parse(JSON.stringify(S.clients[c])), items: items, disc: disc, iva: 1500, note: '' }; for (var k in x) f[k] = x[k]; S.invoices.push(f); }
    F('v1', 1, 0, C.addDays(T, -32), C.addDays(T, -17), [{ desc: 'Asesoría contable', qty: 1000, price: 18000, iva: true }], { t: 'usd', v: 0 }, { mail: { st: 'sent', at: Date.now() - 27e8, to: 'maria@ejemplo.com', msg: '' } });
    F('v2', 2, 1, C.addDays(T, -20), C.addDays(T, -5), [{ desc: 'Soporte mensual', qty: 1000, price: 22000, iva: true }], { t: 'pct', v: 1000 }, { mail: { st: 'sent', at: Date.now() - 17e8, to: 'pagos@ejemplo.com', msg: '' } });
    F('v3', 3, 0, C.addDays(T, -3), C.addDays(T, 12), [{ desc: 'Diseño de catálogo digital', qty: 1000, price: 25000, iva: true }, { desc: 'Horas de soporte', qty: 4500, price: 2000, iva: true }, { desc: 'Libro impreso', qty: 2000, price: 1250, iva: false }], { t: 'pct', v: 500 }, { mail: { st: 'sent', at: Date.now() - 2e8, to: 'maria@ejemplo.com', msg: '' } });
    F('v4', 4, 1, T, C.addDays(T, 15), [{ desc: 'Instalación de equipos', qty: 3000, price: 4500, iva: true }], { t: 'usd', v: 1000 }, { mail: { st: 'queued', at: Date.now(), to: 'pagos@ejemplo.com', msg: '' } });
    S.txs.push({ id: 'dv1', type: 'in', amount: totals(S.invoices[0]).total, acc: 'a2', cat: 'i-ventas', date: C.addDays(T, -18), who: 'María Torres', note: '', inv: 'v1' });
    return S;
  }
  return { FINAL: FINAL, LINE_MAX: LINE_MAX, DOCS: DOCS, NAMES: NAMES, defaults: defaults, ensure: ensure, check: check, parseQty: parseQty, qtyTxt: qtyTxt, parsePct: parsePct, pctTxt: pctTxt, totals: totals, paid: paid, info: info, sum: sum, number: number, okCedula: okCedula, okRuc: okRuc, okEmail: okEmail, waPhone: waPhone, checkClient: checkClient, dmy: dmy, vars: vars, fill: fill, mail: mail, page: page, pdf: pdf, width: width, b64: b64, fileName: fileName, demo: demo };
})();
if (typeof module !== 'undefined') module.exports = Fac;
