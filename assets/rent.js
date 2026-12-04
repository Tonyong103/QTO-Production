/* QTO rental page: cart, dates, price, availability, calendar, LINE request, PromptPay QR */
(function () {
  var D = JSON.parse(document.getElementById('rentData').textContent);
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var byId = {}; D.items.forEach(function (x) { byId[x.id] = x; });
  var setById = {}; D.sets.forEach(function (x) { setById[x.id] = x; });
  var baht = function (n) { return '฿' + Math.round(n).toLocaleString('th-TH'); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var parse = function (s) { var p = String(s || '').split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; };
  var thDate = function (s) { var d = parse(s); return d ? d.getDate() + ' ' + ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][d.getMonth()] + ' ' + (d.getFullYear() + 543) : s; };
  var TODAY = ymd(new Date());

  // ---------- cart ----------
  var cart = { sets: {}, items: {} };
  try { var sv = JSON.parse(sessionStorage.getItem('qtoRentCart') || 'null'); if (sv) cart = sv; } catch (e) { }
  var save = function () { try { sessionStorage.setItem('qtoRentCart', JSON.stringify(cart)); } catch (e) { } };
  function need() { // items reserved by this cart: {itemId: n}
    var n = {};
    Object.keys(cart.sets).forEach(function (sid) { var s = setById[sid]; if (!s) return; s.items.forEach(function (it) { n[it.id] = (n[it.id] || 0) + it.n * cart.sets[sid]; }); });
    Object.keys(cart.items).forEach(function (id) { if (byId[id]) n[id] = (n[id] || 0) + cart.items[id]; });
    return n;
  }
  function perDay() {
    var t = 0;
    Object.keys(cart.sets).forEach(function (sid) { if (setById[sid]) t += setById[sid].price * cart.sets[sid]; });
    Object.keys(cart.items).forEach(function (id) { if (byId[id]) t += byId[id].price * cart.items[id]; });
    return t;
  }
  function count() { var c = 0; Object.keys(cart.sets).forEach(function (k) { c += cart.sets[k]; }); Object.keys(cart.items).forEach(function (k) { c += cart.items[k]; }); return c; }
  function days() { var a = parse($('#rkA').value), b = parse($('#rkB').value); if (!a || !b || b < a) return 0; return Math.round((b - a) / 864e5) + 1; }

  // booked/pending units of an item on a day
  function used(id, day) {
    var u = 0, p = 0;
    (D.busy[id] || []).forEach(function (r) { if (day >= r[0] && day <= r[1]) { if (r[3] === 'booked') u += r[2]; else p += r[2]; } });
    return { booked: u, pending: p };
  }
  function conflicts() {
    var a = parse($('#rkA').value), b = parse($('#rkB').value), out = [];
    if (!a || !b || b < a) return out;
    var n = need();
    for (var d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      var k = ymd(d);
      Object.keys(n).forEach(function (id) {
        var it = byId[id], u = used(id, k);
        if (it && u.booked + n[id] > it.qty) out.push({ day: k, item: it, left: Math.max(0, it.qty - u.booked), hard: true });
        else if (it && u.booked + u.pending + n[id] > it.qty) out.push({ day: k, item: it, left: Math.max(0, it.qty - u.booked - u.pending), hard: false });
      });
    }
    return out;
  }

  // ---------- drawer ----------
  var dr = $('#rk'), fab = $('#rkFab');
  function openDr() { dr.classList.add('on'); document.body.style.overflow = 'hidden'; paint(); }
  function closeDr() { dr.classList.remove('on'); document.body.style.overflow = ''; }
  $$('[data-rk-close]').forEach(function (b) { b.addEventListener('click', closeDr); });
  fab.addEventListener('click', openDr);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDr(); });

  function line(label, sub, price, key, kind) {
    return '<div class="rk-l"><div><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><div class="rk-q"><button type="button" data-q="' + kind + ':' + key + ':-1" aria-label="ลด">−</button><span>' + (kind === 's' ? cart.sets[key] : cart.items[key]) + '</span><button type="button" data-q="' + kind + ':' + key + ':1" aria-label="เพิ่ม">+</button></div><em>' + baht(price) + '/วัน</em></div>';
  }
  function paint() {
    var c = count();
    fab.classList.toggle('hide', !c);
    $('#rkFabN').textContent = c;
    var d = days(), pd = perDay();
    $('#rkFabT').textContent = baht(pd * Math.max(1, d)) + (d ? '' : '/วัน');
    var h = '';
    Object.keys(cart.sets).forEach(function (sid) { var s = setById[sid]; if (s) h += line('ชุด ' + s.name, s.items.map(function (i) { return (byId[i.id] || {}).name + (i.n > 1 ? ' ×' + i.n : ''); }).join(' · '), s.price, sid, 's'); });
    Object.keys(cart.items).forEach(function (id) { var it = byId[id]; if (it) h += line(it.name, it.model || '', it.price, id, 'i'); });
    $('#rkList').innerHTML = h || '<p class="rk-empty">ยังไม่ได้เลือกอุปกรณ์ กด "จองชุดนี้" หรือ "+ เพิ่ม" ที่การ์ด</p>';
    var tot = pd * d, dep = Math.round(tot * D.deposit / 100);
    $('#rkSum').innerHTML = d ? '<div><span>' + baht(pd) + ' × ' + d + ' วัน</span><b>' + baht(tot) + '</b></div>' + (D.deposit < 100 ? '<div class="sub"><span>มัดจำ ' + D.deposit + '% (โอนเพื่อยืนยันคิว)</span><b>' + baht(dep) + '</b></div>' : '') : '<div class="sub"><span>เลือกวันรับและวันคืนเพื่อดูราคารวม</span></div>';
    var cf = conflicts(), seen = {};
    var msgs = cf.filter(function (x) { var k = x.item.id + (x.hard ? 'h' : 'p'); if (seen[k]) return false; seen[k] = 1; return true; }).map(function (x) { return (x.hard ? '⛔ ' : '⏳ ') + x.item.name + ' ' + (x.hard ? 'ถูกจองแล้ว' : 'มีคนขอจองไว้ (รอยืนยัน)') + ' วันที่ ' + thDate(x.day) + (x.left ? ' เหลือ ' + x.left + ' ชิ้น' : ''); });
    $('#rkWarn').innerHTML = msgs.join('<br>');
    $('#rkWarn').className = 'rk-warn' + (cf.some(function (x) { return x.hard; }) ? ' hard' : '');
    $('#rkSend').disabled = !c || !d || cf.some(function (x) { return x.hard; });
    save();
  }
  dr.addEventListener('click', function (e) {
    var b = e.target.closest('[data-q]'); if (!b) return;
    var q = b.getAttribute('data-q').split(':'), bag = q[0] === 's' ? cart.sets : cart.items;
    bag[q[1]] = (bag[q[1]] || 0) + (+q[2]);
    var max = q[0] === 'i' ? (byId[q[1]] || {}).qty || 1 : 5;
    if (bag[q[1]] > max) bag[q[1]] = max;
    if (bag[q[1]] <= 0) delete bag[q[1]];
    paint();
  });
  ['#rkA', '#rkB'].forEach(function (s) { $(s).addEventListener('change', function () { if ($('#rkA').value && (!$('#rkB').value || $('#rkB').value < $('#rkA').value)) $('#rkB').value = $('#rkA').value; paint(); cal(); }); });
  $('#rkA').min = TODAY; $('#rkB').min = TODAY;
  $$('[data-add-set]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-add-set'); cart.sets[id] = (cart.sets[id] || 0) + 1; openDr(); }); });
  $$('.ri-dots button').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var ph = b.closest('.ri-ph'), m = ph.querySelector('.ri-main'); if (m) m.src = b.getAttribute('data-ph'); $$('button', b.parentNode).forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
  $$('[data-add-item]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-add-item'); cart.items[id] = Math.min((byId[id] || {}).qty || 1, (cart.items[id] || 0) + 1); paint(); b.textContent = '✓ เพิ่มแล้ว'; setTimeout(function () { b.textContent = '+ เพิ่ม'; }, 1200); }); });

  // ---------- send the request ----------
  function code() { var d = new Date(), a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = ''; for (var i = 0; i < 4; i++) r += a[Math.floor(Math.random() * a.length)]; return 'R' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + r; }
  $('#rkSend').addEventListener('click', function () {
    var f = $('#rkForm'), g = function (n) { var el = f.querySelector('[name=' + n + ']'); return el ? el.value.trim() : ''; };
    var err = $('#rkErr'); err.textContent = '';
    if (!g('name') || !g('contact')) { err.textContent = 'กรอกชื่อและเบอร์โทร / LINE ID ก่อนนะครับ'; return; }
    if (f.querySelector('[name=website]').value) return;
    var c = code(), d = days(), tot = perDay() * d, dep = Math.round(tot * D.deposit / 100);
    var lines = [];
    Object.keys(cart.sets).forEach(function (sid) { var s = setById[sid]; if (s) lines.push('• ชุด ' + s.name + ' ×' + cart.sets[sid] + ' (' + s.items.map(function (i) { return (byId[i.id] || {}).name + (i.n > 1 ? ' ×' + i.n : ''); }).join(', ') + ')'); });
    Object.keys(cart.items).forEach(function (id) { var it = byId[id]; if (it) lines.push('• ' + it.name + (it.model ? ' (' + it.model + ')' : '') + ' ×' + cart.items[id]); });
    var msg = '📦 ขอเช่าอุปกรณ์ QTO\nรหัสจอง: ' + c + '\n' + lines.join('\n') + '\nวันที่: ' + thDate($('#rkA').value) + ' – ' + thDate($('#rkB').value) + ' (' + d + ' วัน)\nยอดรวม: ' + baht(tot) + (D.deposit < 100 ? ' · มัดจำ ' + baht(dep) : '') + '\nชื่อ: ' + g('name') + '\nติดต่อ: ' + g('contact') + '\nรับของ: ' + g('pickup') + (g('note') ? '\nหมายเหตุ: ' + g('note') : '') +
      '\n#QTORENT ' + JSON.stringify({ c: c, s: cart.sets, i: cart.items, a: $('#rkA').value, b: $('#rkB').value, t: tot });
    var done = function (how) {
      $('#rkStep1').classList.add('hide'); $('#rkStep2').classList.remove('hide');
      $('#rkCode').textContent = c;
      $('#rkHow').textContent = how;
      var pay = D.deposit < 100 ? dep : tot;
      $('#rkPayAmt').textContent = baht(pay);
      if (D.promptpay && window.qrcode) {
        try { var q = window.qrcode(0, 'M'); q.addData(promptpay(D.promptpay, pay)); q.make(); $('#rkQr').innerHTML = q.createSvgTag({ scalable: true, margin: 2 }); $('#rkPay').classList.remove('hide'); } catch (e) { }
      }
      cart = { sets: {}, items: {} }; save(); fab.classList.add('hide');
    };
    if (D.hook) {
      var b = $('#rkSend'); b.disabled = true; b.textContent = 'กำลังส่ง…';
      fetch(D.hook, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ name: g('name'), contact: g('contact'), type: 'เช่าอุปกรณ์ ' + c, date: thDate($('#rkA').value) + ' – ' + thDate($('#rkB').value), budget: baht(tot), detail: msg, page: location.href, text: msg }) })
        .then(function () { done('ส่งคำขอเข้า LINE ของทีม QTO แล้ว'); })
        .catch(function () { b.disabled = false; b.textContent = 'ส่งคำขอจอง'; err.textContent = 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง หรือทักแชต LINE'; });
    } else if (D.line) {
      try { navigator.clipboard.writeText(msg); } catch (e) { }
      if (D.line.oa) window.open('https://line.me/R/oaMessage/' + encodeURIComponent(D.line.id) + '/?' + encodeURIComponent(msg), '_blank');
      else window.open(D.line.addUrl, '_blank');
      done(D.line.oa ? 'เปิดแชต LINE พร้อมข้อความแล้ว กดส่งในแชตเพื่อยืนยันคำขอ' : 'คัดลอกข้อความแล้ว วางในแชต LINE ของ QTO แล้วกดส่ง');
    } else {
      try { navigator.clipboard.writeText(msg); } catch (e) { }
      done('คัดลอกข้อความแล้ว ส่งให้ทีม QTO ทางช่องทางติดต่อด้านล่าง');
    }
  });
  $('#rkAgain').addEventListener('click', function () { $('#rkStep2').classList.add('hide'); $('#rkStep1').classList.remove('hide'); $('#rkPay').classList.add('hide'); closeDr(); });

  // PromptPay (Thai QR) payload with the amount filled in
  function promptpay(id, amount) {
    var f = function (t, v) { return t + pad(v.length) + v; };
    var raw = String(id).replace(/[^0-9]/g, ''), acc;
    if (raw.length >= 15) acc = f('03', raw);
    else if (raw.length === 13) acc = f('02', raw);
    else acc = f('01', ('0000000000000' + raw.replace(/^0/, '66')).slice(-13));
    var p = f('00', '01') + f('01', '12') + f('29', f('00', 'A000000677010111') + acc) + f('53', '764') + f('54', (+amount).toFixed(2)) + f('58', 'TH') + '6304';
    var crc = 0xFFFF;
    for (var i = 0; i < p.length; i++) { crc ^= p.charCodeAt(i) << 8; for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; }
    return p + ('0000' + crc.toString(16).toUpperCase()).slice(-4);
  }
  window.__qtoPromptPay = promptpay;

  // ---------- public calendar (rentals only, no customer names) ----------
  var calM = new Date(); calM.setDate(1);
  var lastLeft = 0;
  var sel = $('#rcSel');
  function calItems() { var v = sel.value; if (!v) return null; var k = v.split(':'); if (k[0] === 's') { var s = setById[k[1]]; return s ? s.items.map(function (x) { return [x.id, x.n]; }) : []; } return [[k[1], 1]]; }
  function dayState(k) {
    var want = calItems();
    if (!want) { // everything: how many bookings touch this day
      var b = 0, p = 0;
      D.cal.forEach(function (r) { if (k >= r.a && k <= r.b) { if (r.st === 'booked') b++; else p++; } });
      return b ? 'busy' : p ? 'pend' : '';
    }
    var st = '', left = 1e9, touched = false;
    want.forEach(function (w) {
      var it = byId[w[0]]; if (!it) return; var u = used(w[0], k);
      if (u.booked || u.pending) touched = true;
      if (u.booked + w[1] > it.qty) st = 'full';
      else if (st !== 'full' && u.booked + u.pending + w[1] > it.qty) st = 'pend';
      left = Math.min(left, Math.floor((it.qty - u.booked - u.pending) / w[1]));
    });
    if (!st && touched) { st = 'part'; lastLeft = left; }
    return st;
  }
  function cal() {
    var y = calM.getFullYear(), m = calM.getMonth();
    $('#rcTitle').textContent = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][m] + ' ' + (y + 543);
    var first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), h = '';
    var a = $('#rkA').value, b = $('#rkB').value;
    for (var i = 0; i < first; i++) h += '<span class="e"></span>';
    for (var d = 1; d <= n; d++) {
      var k = y + '-' + pad(m + 1) + '-' + pad(d), st = dayState(k), past = k < TODAY;
      var inSel = a && b && k >= a && k <= b;
      var names = [];
      if (st) D.cal.forEach(function (r) { if (k >= r.a && k <= r.b) names.push(r.label + (r.st === 'booked' ? '' : ' (รอยืนยัน)')); });
      h += '<button type="button" class="d ' + st + (past ? ' past' : '') + (k === TODAY ? ' today' : '') + (inSel ? ' sel' : '') + '" data-day="' + k + '"' + (past ? ' disabled' : '') + ' title="' + (names.join(', ') || 'ว่าง') + '"><b>' + d + '</b>' + (st === 'full' || st === 'busy' ? '<i>' + (st === 'full' ? 'เต็ม' : 'มีคิว') + '</i>' : st === 'pend' ? '<i>รอยืนยัน</i>' : st === 'part' ? '<i>เหลือ ' + lastLeft + '</i>' : '') + '</button>';
    }
    $('#rcGrid').innerHTML = h;
  }
  $('#rcPrev').addEventListener('click', function () { calM.setMonth(calM.getMonth() - 1); cal(); });
  $('#rcNext').addEventListener('click', function () { calM.setMonth(calM.getMonth() + 1); cal(); });
  sel.addEventListener('change', cal);
  var pick = 0;
  $('#rcGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]'); if (!b || b.disabled) return;
    var k = b.getAttribute('data-day');
    if (!pick || !$('#rkA').value || k < $('#rkA').value) { $('#rkA').value = k; $('#rkB').value = k; pick = 1; }
    else { $('#rkB').value = k; pick = 0; }
    $('#rcHint').textContent = 'เลือก ' + thDate($('#rkA').value) + ($('#rkB').value !== $('#rkA').value ? ' – ' + thDate($('#rkB').value) : '') + (pick ? ' · กดอีกวันเพื่อเลือกวันคืน' : '');
    paint(); cal();
  });
  $$('[data-cal]').forEach(function (b) { b.addEventListener('click', function () { sel.value = b.getAttribute('data-cal'); cal(); document.getElementById('calendar').scrollIntoView({ behavior: 'smooth' }); }); });
  cal(); paint();

})();
