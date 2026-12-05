/* QTO rental page: shopping cart, availability (no double booking), item details, calendar,
   checkout + confirm, booking message for LINE, PromptPay + LINE QR, slip upload with slip-QR check, cancel */
(function () {
  var D = JSON.parse(document.getElementById('rentData').textContent);
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var byId = {}; D.items.forEach(function (x) { byId[x.id] = x; });
  var setById = {}; D.sets.forEach(function (x) { setById[x.id] = x; });
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var baht = function (n) { return '฿' + Math.round(+n || 0).toLocaleString('en-US'); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var parse = function (s) { var p = String(s || '').split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; };
  var MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DOW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  var thDate = function (s, dow) { var d = parse(s); return d ? (dow ? DOW[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + String(d.getFullYear() + 543).slice(2) : s; };
  var TODAY = ymd(new Date());
  var OPEN = D.open !== false;
  if (!OPEN) document.body.classList.add('rent-off');
  var photoOf = function (it) { return (it && (it.photo || (it.photos || [])[0])) || ''; };
  var setPhoto = function (s) { return s.photo || photoOf(byId[(s.items[0] || {}).id]); };
  var imgTag = function (src, cls) { return src ? '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(src) + '" alt="" loading="lazy">' : '<i' + (cls ? ' class="' + cls + ' ph"' : '') + '></i>'; };

  // ---------- toast ----------
  var tw = document.createElement('div'); tw.className = 'rk-toast'; document.body.appendChild(tw);
  var tt; function toast(t, bad) { tw.textContent = t; tw.className = 'rk-toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(function () { tw.className = 'rk-toast'; }, 2600); }

  // ---------- cart ----------
  var cart = { sets: {}, items: {}, days: [] };
  try { var sv = JSON.parse(sessionStorage.getItem('qtoRentCart') || 'null'); if (sv && sv.sets) { cart = sv; cart.days = (cart.days || []).filter(function (d) { return d >= TODAY; }); } } catch (e) { }
  var save = function () { try { sessionStorage.setItem('qtoRentCart', JSON.stringify(cart)); } catch (e) { } };
  function needOf(c) { // units of every item a cart takes: {itemId: n}
    var n = {};
    Object.keys(c.sets).forEach(function (sid) { var s = setById[sid]; if (!s) return; s.items.forEach(function (it) { n[it.id] = (n[it.id] || 0) + it.n * c.sets[sid]; }); });
    Object.keys(c.items).forEach(function (id) { if (byId[id]) n[id] = (n[id] || 0) + c.items[id]; });
    return n;
  }
  var need = function () { return needOf(cart); };
  function perDay() {
    var t = 0;
    Object.keys(cart.sets).forEach(function (sid) { if (setById[sid]) t += setById[sid].price * cart.sets[sid]; });
    Object.keys(cart.items).forEach(function (id) { if (byId[id]) t += byId[id].price * cart.items[id]; });
    return t;
  }
  function count() { var c = 0; Object.keys(cart.sets).forEach(function (k) { c += cart.sets[k]; }); Object.keys(cart.items).forEach(function (k) { c += cart.items[k]; }); return c; }
  function days() { return cart.days.length; }
  // chosen days can be any days (16, 19, 23 …), not only a range
  function fmtDays(list) {
    var groups = [], cur = null;
    list.slice().sort().forEach(function (k) { var d = parse(k), key = d.getFullYear() + '-' + d.getMonth(); if (!cur || cur.key !== key) { cur = { key: key, d: d, n: [] }; groups.push(cur); } cur.n.push(d.getDate()); });
    return groups.map(function (g) { return g.n.join(', ') + ' ' + MON[g.d.getMonth()] + ' ' + String(g.d.getFullYear() + 543).slice(2); }).join(' · ');
  }
  function toggleDay(k) {
    var i = cart.days.indexOf(k);
    if (i >= 0) { cart.days.splice(i, 1); paint(); cal(); return true; }
    var bad = [], n = need();
    Object.keys(n).forEach(function (id) { var it = byId[id], u = used(id, k); if (it && u.all + n[id] > it.qty) bad.push(it.name); });
    if (bad.length) { toast(bad[0] + ' ไม่ว่างวันที่ ' + thDate(k), 1); cal(); return false; }
    cart.days.push(k); cart.days.sort(); paint(); cal(); return true;
  }

  // units already taken on a day (confirmed + waiting requests both count: no double booking)
  function used(id, day) {
    var u = 0, p = 0;
    (D.busy[id] || []).forEach(function (r) { if (day >= r[0] && day <= r[1]) { if (r[3] === 'booked') u += r[2]; else p += r[2]; } });
    return { booked: u, pending: p, all: u + p };
  }
  function eachDay(a, b, fn) { var x = parse(a), y = parse(b); if (!x || !y || y < x) return; for (var d = new Date(x); d <= y; d.setDate(d.getDate() + 1)) fn(ymd(d)); }
  // can this cart (plus an extra set/item) be rented on the chosen days?
  function problems(c) {
    var n = needOf(c), out = [];
    Object.keys(n).forEach(function (id) { var it = byId[id]; if (it && n[id] > it.qty) out.push({ item: it, over: true }); });
    (c.days || cart.days).forEach(function (k) {
      Object.keys(n).forEach(function (id) {
        var it = byId[id]; if (!it) return; var u = used(id, k);
        if (u.all + n[id] > it.qty) out.push({ day: k, item: it, left: Math.max(0, it.qty - u.all), pending: u.booked + n[id] <= it.qty });
      });
    });
    return out;
  }
  function withExtra(kind, id) { var c = { sets: Object.assign({}, cart.sets), items: Object.assign({}, cart.items), days: cart.days }; var bag = kind === 's' ? c.sets : c.items; bag[id] = (bag[id] || 0) + 1; return c; }
  function whyNot(kind, id) {
    var pr = problems(withExtra(kind, id)), cur = problems(cart);
    var fresh = pr.filter(function (p) { return !cur.some(function (q) { return q.item === p.item && q.day === p.day; }); });
    if (!fresh.length) return '';
    var p = fresh[0];
    if (p.over) return p.item.name + ' มี ' + p.item.qty + ' ชิ้น และอยู่ในตะกร้าครบแล้ว' + (kind === 's' ? ' (ชุดนี้ใช้ชิ้นเดียวกัน)' : '');
    return p.item.name + (p.pending ? ' มีคนขอจองไว้แล้ว' : ' ถูกจองแล้ว') + ' วันที่ ' + thDate(p.day);
  }
  function add(kind, id, btn) {
    if (!OPEN) return toast(D.closedMsg || 'ปิดรับจองชั่วคราว', 1);
    var bag = kind === 's' ? cart.sets : cart.items;
    if (bag[id]) { openDr(1); return; }
    var w = whyNot(kind, id); if (w) return toast(w, 1);
    bag[id] = 1; paint();
    if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump');
    toast('ใส่ตะกร้าแล้ว: ' + (kind === 's' ? setById[id].name : byId[id].name));
  }
  // card buttons show what's in the cart (Shopee-style)
  function paintButtons() {
    $$('[data-add-set],[data-add-item]').forEach(function (b) {
      var kind = b.hasAttribute('data-add-set') ? 's' : 'i', id = b.getAttribute(kind === 's' ? 'data-add-set' : 'data-add-item');
      var inC = (kind === 's' ? cart.sets : cart.items)[id] || 0, w = inC ? '' : whyNot(kind, id);
      b.classList.toggle('in', !!inC); b.classList.toggle('na', !!w); b.disabled = !OPEN;
      b.title = w;
      b.textContent = inC ? '✓ อยู่ในตะกร้า' + (inC > 1 ? ' ×' + inC : '') : w ? (/ครบแล้ว/.test(w) ? 'อยู่ในตะกร้าแล้ว' : 'ไม่ว่างวันที่เลือก') : kind === 's' ? 'ใส่ตะกร้า' : '+ ใส่ตะกร้า';
    });
  }

  // ---------- drawer ----------
  var dr = $('#rk'), fab = $('#rkFab'), step = 1;
  function openDr(n) { dr.classList.add('on'); document.body.style.overflow = 'hidden'; go(n || 1); }
  function closeDr() { dr.classList.remove('on'); document.body.style.overflow = ''; if (step === 3) go(1); }
  $$('[data-rk-close]').forEach(function (b) { b.addEventListener('click', closeDr); });
  fab.addEventListener('click', function () { openDr(1); });
  $('#rkBack').addEventListener('click', function () { go(step === 2 ? 1 : 1); });
  function go(n) {
    step = n;
    ['#rkStep1', '#rkStep2', '#rkStep3'].forEach(function (s, i) { $(s).classList.toggle('hide', i + 1 !== n); });
    $('#rkBack').classList.toggle('hide', n !== 2);
    $('#rkTitle').textContent = n === 1 ? 'ตะกร้าเช่า' : n === 2 ? 'ตรวจและยืนยันคำสั่งเช่า' : 'คำขอเช่าของคุณ';
    $$('#rkSteps li').forEach(function (li, i) { li.className = i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''; });
    $('#rkSteps').classList.toggle('hide', n === 3 && !lastSent);
    if (n === 1) paint();
    if (n === 2) review();
    $('.rk-p', dr).scrollTop = 0;
  }
  function cartRow(kind, id) {
    var s = kind === 's' ? setById[id] : null, it = kind === 'i' ? byId[id] : null, q = kind === 's' ? cart.sets[id] : cart.items[id];
    var sub = s ? '<div class="rk-sub">' + s.items.map(function (x) { var i2 = byId[x.id]; return i2 && photoOf(i2) ? '<img src="' + esc(photoOf(i2)) + '" title="' + esc(i2.name) + '" alt="">' : ''; }).join('') + '</div>' : '';
    return '<div class="rk-l">' + imgTag(s ? setPhoto(s) : photoOf(it), 'rk-im') + '<div><b>' + esc(s ? 'ชุด ' + s.name : it.name) + '</b><small>' + esc(s ? s.items.map(function (x) { return (byId[x.id] || {}).name + (x.n > 1 ? ' ×' + x.n : ''); }).join(' · ') : it.model || '') + '</small></div>' +
      '<div class="rk-q"><button type="button" data-q="' + kind + ':' + id + ':-1" aria-label="ลด">−</button><span>' + q + '</span><button type="button" data-q="' + kind + ':' + id + ':1" aria-label="เพิ่ม">+</button></div>' + sub +
      '<em>' + baht((s || it).price) + '/วัน</em><button type="button" class="rk-del" data-q="' + kind + ':' + id + ':-99">ลบ</button></div>';
  }
  function paint() {
    var c = count();
    fab.classList.toggle('hide', !c || !OPEN);
    $('#rkFabN').textContent = c;
    var d = days(), pd = perDay();
    $('#rkFabT').textContent = baht(pd * Math.max(1, d)) + (d ? '' : '/วัน');
    var h = '';
    Object.keys(cart.sets).forEach(function (sid) { if (setById[sid]) h += cartRow('s', sid); });
    Object.keys(cart.items).forEach(function (id) { if (byId[id]) h += cartRow('i', id); });
    $('#rkList').innerHTML = h || '<p class="rk-empty">ตะกร้ายังว่าง กด "ใส่ตะกร้า" ที่การ์ดชุดหรืออุปกรณ์</p>';
    var tot = pd * d, dep = Math.round(tot * D.deposit / 100);
    $('#rkSum').innerHTML = d ? '<div><span>' + baht(pd) + ' × ' + d + ' วัน</span><b>' + baht(tot) + '</b></div>' + (D.deposit < 100 ? '<div class="sub"><span>มัดจำ ' + D.deposit + '% (โอนเพื่อยืนยันคิว)</span><b>' + baht(dep) + '</b></div>' : '') : '<div class="sub"><span>กดเลือกวันที่จะเช่าในปฏิทินด้านบน เลือกกี่วันก็ได้ ไม่ต้องติดกัน</span></div>';
    $('#rkDays').innerHTML = cart.days.map(function (k) { return '<button type="button" data-dayx="' + k + '">' + thDate(k, 1) + ' ×</button>'; }).join('');
    miniCal();
    var pr = problems(cart), seen = {};
    $('#rkWarn').innerHTML = pr.filter(function (x) { var k = x.item.id + (x.over ? 'o' : ''); if (seen[k]) return false; seen[k] = 1; return true; }).map(function (x) {
      return '⛔ ' + esc(x.item.name) + (x.over ? ' มีแค่ ' + x.item.qty + ' ชิ้น (เลือกซ้ำทั้งในชุดและแยกชิ้น)' : (x.pending ? ' มีคนขอจองไว้แล้ว' : ' ถูกจองแล้ว') + ' วันที่ ' + thDate(x.day) + (x.left ? ' (เหลือ ' + x.left + ')' : ''));
    }).join('<br>');
    $('#rkWarn').className = 'rk-warn' + (pr.length ? ' hard' : '');
    $('#rkNext').disabled = !OPEN || !c || !d || pr.length > 0;
    $('#rkNext').textContent = !c ? 'ตะกร้าว่าง' : !d ? 'เลือกวันที่จะเช่าก่อน' : pr.length ? 'มีอุปกรณ์ไม่ว่าง' : 'ดำเนินการต่อ · ' + baht(tot);
    paintButtons(); save();
  }
  dr.addEventListener('click', function (e) {
    var dx = e.target.closest('[data-dayx]'); if (dx) { toggleDay(dx.getAttribute('data-dayx')); hint(); return; }
    var md = e.target.closest('[data-mday]'); if (md && !md.disabled) { toggleDay(md.getAttribute('data-mday')); hint(); return; }
    var mn = e.target.closest('[data-mnav]'); if (mn) { miniM.setMonth(miniM.getMonth() + (+mn.getAttribute('data-mnav'))); miniCal(); return; }
    var b = e.target.closest('[data-q]'); if (!b) return;
    var q = b.getAttribute('data-q').split(':'), bag = q[0] === 's' ? cart.sets : cart.items, k = q[1], dlt = +q[2];
    if (dlt > 0) { var w = whyNot(q[0], k); if (w) return toast(w, 1); }
    bag[k] = (bag[k] || 0) + dlt;
    if (bag[k] <= 0) delete bag[k];
    paint();
  });
  $('#rkNext').addEventListener('click', function () { if (!this.disabled) go(2); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-add-set],[data-add-item]');
    if (b) { e.stopPropagation(); var s = b.getAttribute('data-add-set'); add(s ? 's' : 'i', s || b.getAttribute('data-add-item'), b); return; }
    var dot = e.target.closest('.ri-dots button');
    if (dot) { e.stopPropagation(); var ph = dot.closest('.ri-ph'), m = ph.querySelector('.ri-main'); if (m) m.src = dot.getAttribute('data-ph'); $$('button', dot.parentNode).forEach(function (x) { x.classList.toggle('on', x === dot); }); return; }
    var calB = e.target.closest('[data-cal]');
    if (calB) { e.stopPropagation(); closeRd(); sel.value = calB.getAttribute('data-cal'); cal(); document.getElementById('calendar').scrollIntoView({ behavior: 'smooth' }); return; }
    var card = e.target.closest('[data-open]');
    if (card && !e.target.closest('a,button,input,select')) openRd(card.getAttribute('data-open'));
  }, true);
  $$('[data-open]').forEach(function (c) { c.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); openRd(c.getAttribute('data-open')); } }); });

  // category chips for single items
  $$('[data-rcat]').forEach(function (b) { b.addEventListener('click', function () {
    var k = b.getAttribute('data-rcat');
    $$('[data-rcat]').forEach(function (x) { x.classList.toggle('on', x === b); });
    $$('.ri-group').forEach(function (g) { g.classList.toggle('hide', !!k && g.getAttribute('data-cat') !== k); var h = g.querySelector('.ri-gh'); if (h) h.style.display = k ? 'none' : ''; });
    var top = document.getElementById('items').getBoundingClientRect().top + scrollY - 70; if (scrollY > top) scrollTo({ top: top, behavior: 'smooth' });
  }); });

  // ---------- item / set detail (opens when the card is clicked) ----------
  var rd = $('#rd');
  function openRd(key) {
    var k = key.split(':'), s = k[0] === 's' ? setById[k[1]] : null, it = k[0] === 'i' ? byId[k[1]] : null; if (!s && !it) return;
    var pics = s ? [s.photo].concat(s.items.map(function (x) { return photoOf(byId[x.id]); })) : it.photos.length ? it.photos : [it.photo];
    pics = pics.filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var sum = s && !s.items.some(function (x) { return (byId[x.id] || {}).setOnly; }) ? s.items.reduce(function (n, x) { return n + ((byId[x.id] || {}).price || 0) * x.n; }, 0) : 0;
    var h = '<button type="button" class="rd-x" data-rd-close aria-label="ปิด">×</button><div class="rd-g">' + (pics.length ? '<img class="rd-main" id="rdMain" src="' + esc(pics[0]) + '" alt="">' : '<div class="rd-main"></div>') +
      (pics.length > 1 ? '<div class="rd-th">' + pics.map(function (p, i) { return '<button type="button" class="' + (i ? '' : 'on') + '" data-rdp="' + esc(p) + '"><img src="' + esc(p) + '" alt=""></button>'; }).join('') + '</div>' : '') + '</div><div class="rd-b">' +
      '<span class="rs-tag">' + (s ? 'SET' : esc(it.cat || 'อุปกรณ์')) + '</span><h3>' + esc(s ? s.name : it.name) + '</h3>' + (it && it.model ? '<small class="ri-m">' + esc(it.model) + '</small>' : '') +
      ((s ? s.desc : it.desc) ? '<p>' + esc(s ? s.desc : it.desc) + '</p>' : '') +
      (s ? '<div class="rd-its">' + s.items.map(function (x) { var i2 = byId[x.id]; if (!i2) return ''; return '<div class="rd-it">' + imgTag(photoOf(i2)) + '<div><b>' + esc(i2.name) + (x.n > 1 ? ' ×' + x.n : '') + '</b><small>' + esc([i2.model, i2.desc].filter(Boolean).join(' · ')) + '</small></div><em>' + (i2.setOnly ? 'รวมในชุด' : baht(i2.price) + '/วัน') + '</em></div>'; }).join('') + '</div>' + (sum > s.price ? '<p class="rs-sep">ถ้าเช่าแยกรวม ' + baht(sum) + '/วัน · ชุดนี้ประหยัด ' + baht(sum - s.price) + '/วัน</p>' : '')
        : '<dl class="rd-spec">' + (it.model ? '<dt>รุ่น</dt><dd>' + esc(it.model) + '</dd>' : '') + (it.cat ? '<dt>หมวด</dt><dd>' + esc(it.cat) + '</dd>' : '') + '<dt>จำนวนที่มี</dt><dd>' + it.qty + ' ชิ้น</dd></dl>' +
          (function () { var inSets = D.sets.filter(function (x) { return x.items.some(function (y) { return y.id === it.id; }); }); return inSets.length ? '<p class="hint">มีในชุด: ' + inSets.map(function (x) { return esc(x.name); }).join(', ') + '</p>' : ''; })()) +
      '<div class="rd-f"><div class="rs-price"><b>' + baht((s || it).price) + '</b><span>/ วัน</span></div><div class="rs-acts"><button type="button" class="btn btn-ghost" data-cal="' + key + '">ดูคิว</button>' +
      (s || !it.setOnly ? '<button type="button" class="btn btn-main glow rk-add" ' + (s ? 'data-add-set' : 'data-add-item') + '="' + esc(s ? s.id : it.id) + '">ใส่ตะกร้า</button>' : '') + '</div></div></div>';
    $('#rdP').innerHTML = h; rd.classList.add('on'); document.body.style.overflow = 'hidden'; paintButtons();
  }
  function closeRd() { if (!rd.classList.contains('on')) return; rd.classList.remove('on'); if (!dr.classList.contains('on')) document.body.style.overflow = ''; }
  rd.addEventListener('click', function (e) {
    if (e.target.closest('[data-rd-close]')) return closeRd();
    var t = e.target.closest('[data-rdp]'); if (t) { $('#rdMain').src = t.getAttribute('data-rdp'); $$('.rd-th button').forEach(function (x) { x.classList.toggle('on', x === t); }); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (rd.classList.contains('on')) closeRd(); else closeDr(); } });

  // ---------- step 2: review + customer details + confirm ----------
  function linesOf(c) {
    var out = [];
    Object.keys(c.sets).forEach(function (sid) { var s = setById[sid]; if (s) out.push({ name: 'ชุด ' + s.name, sub: s.items.map(function (x) { return (byId[x.id] || {}).name + (x.n > 1 ? ' ×' + x.n : ''); }).join(', '), n: c.sets[sid], price: s.price, photo: setPhoto(s) }); });
    Object.keys(c.items).forEach(function (id) { var it = byId[id]; if (it) out.push({ name: it.name, sub: it.model || '', n: c.items[id], price: it.price, photo: photoOf(it) }); });
    return out;
  }
  function review() {
    var d = days(), tot = perDay() * d, dep = Math.round(tot * D.deposit / 100);
    $('#rkReview').innerHTML = linesOf(cart).map(function (l) { return '<div class="rk-rv">' + imgTag(l.photo) + '<div><b>' + esc(l.name) + (l.n > 1 ? ' ×' + l.n : '') + '</b><small>' + esc(l.sub) + '</small></div><em>' + baht(l.price * l.n) + '/วัน</em></div>'; }).join('') +
      '<div class="rk-rvd"><span>📅 ' + fmtDays(cart.days) + ' · ' + d + ' วัน</span></div>' +
      '<div class="rk-rvd"><span>ยอดรวม</span><b>' + baht(tot) + '</b></div>' + (D.deposit < 100 ? '<div class="rk-rvd dep"><span>มัดจำที่ต้องโอน (' + D.deposit + '%)</span><b>' + baht(dep) + '</b></div>' : '') +
      (D.terms ? '<details class="hint"><summary>เงื่อนไขการเช่า</summary><p style="white-space:pre-line">' + esc(D.terms) + '</p></details>' : '');
    $('#rkAgree').checked = false; $('#rkSend').disabled = true; $('#rkErr').textContent = '';
  }
  $('#rkAgree').addEventListener('change', function () { $('#rkSend').disabled = !this.checked; });

  // the message the customer sends in LINE: easy for people to read; the last line lets the QTO app import it
  function msgText(m) {
    var L = ['📦 ขอเช่าอุปกรณ์ QTO', 'รหัสจอง: ' + m.code, '──────────', '📅 วันที่เช่า (' + m.days + ' วัน)'];
    m.dates.forEach(function (k) { L.push('   • ' + thDate(k, 1)); });
    L.push('', '🎒 รายการที่เช่า');
    m.lines.forEach(function (l, i) { L.push((i + 1) + '. ' + l.name + (l.n > 1 ? ' ×' + l.n : '') + ' — ' + baht(l.price * l.n) + '/วัน'); if (l.sub && /^ชุด /.test(l.name)) L.push('   (' + l.sub + ')'); });
    L.push('', '💰 ยอดรวม ' + baht(m.total) + (m.days > 1 ? ' (' + m.days + ' วัน)' : ''));
    if (m.deposit < 100) L.push('💳 มัดจำ ' + m.deposit + '% = ' + baht(m.pay));
    L.push('──────────', '👤 ' + m.name, '📞 ' + m.contact + (m.lineid ? ' · LINE: ' + m.lineid : ''), '🚚 ' + m.pickup);
    if (m.note) L.push('📝 ' + m.note);
    L.push('──────────', 'QTO2|' + m.code + '|' + m.dates.join('+') + '|' + m.total + '|' + Object.keys(m.sets).map(function (k) { return 's.' + k + '*' + m.sets[k]; }).concat(Object.keys(m.items).map(function (k) { return 'i.' + k + '*' + m.items[k]; })).join(','));
    return L.join('\n');
  }
  function newCode() { var d = new Date(), a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = ''; for (var i = 0; i < 4; i++) r += a[Math.floor(Math.random() * a.length)]; return 'R' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + r; }
  function token() { var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  var post = function (o) { return fetch(D.inbox, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o) }); };

  // requests made on this device
  var mine = []; try { mine = JSON.parse(localStorage.getItem('qtoRentMine') || '[]') || []; } catch (e) { }
  var keepMine = function () { mine = mine.filter(function (m) { return m.end >= ymd(new Date(Date.now() - 14 * 864e5)); }).slice(-10); try { localStorage.setItem('qtoRentMine', JSON.stringify(mine)); } catch (e) { } paintMine(); };
  var lastSent = null;

  $('#rkSend').addEventListener('click', function () {
    var f = $('#rkForm'), g = function (n) { var el = f.querySelector('[name=' + n + ']'); return el ? el.value.trim() : ''; };
    var err = $('#rkErr'); err.textContent = '';
    if (!g('name') || !g('contact')) { err.textContent = 'กรอกชื่อและเบอร์โทรก่อนนะครับ'; return; }
    if (!/^[0-9+\-\s()]{8,}$/.test(g('contact'))) { err.textContent = 'เบอร์โทรไม่ถูกต้อง'; return; }
    if (g('website')) return;
    if (problems(cart).length) { go(1); return; }
    var d = days(), tot = perDay() * d;
    var m = { code: newCode(), token: token(), at: Date.now(), dates: cart.days.slice().sort(), start: cart.days[0], end: cart.days[cart.days.length - 1], days: d, sets: Object.assign({}, cart.sets), items: Object.assign({}, cart.items),
      lines: linesOf(cart), total: tot, deposit: D.deposit, pay: D.deposit < 100 ? Math.round(tot * D.deposit / 100) : tot,
      name: g('name'), contact: g('contact'), lineid: g('lineid'), pickup: g('pickup'), note: g('note'), status: 'pending', slip: 0 };
    m.text = msgText(m);
    var finish = function () {
      mine.push(m); keepMine(); lastSent = m;
      cart = { sets: {}, items: {}, days: [] }; save(); paint(); cal();
      showDone(m);
    };
    if (D.inbox) {
      var b = $('#rkSend'); b.disabled = true; b.textContent = 'กำลังส่ง…';
      var n = needOf(m), label = m.lines.map(function (l) { return l.name.replace(/^ชุด /, ''); }).join(' + ');
      post({ kind: 'rent', booking: { code: m.code, token: m.token, name: m.name, contact: m.contact, lineid: m.lineid, pickup: m.pickup, note: m.note, start: m.start, end: m.end, days: m.days, dates: m.dates, sets: m.sets, items: m.items, need: n, label: label, total: m.total, deposit: m.deposit, pay: m.pay, text: m.text, page: location.href } })
        .then(function () { m.sent = 1; finish(); })
        .catch(function () { b.disabled = false; b.textContent = 'ยืนยันคำสั่งเช่า'; err.textContent = 'ส่งเข้าระบบไม่สำเร็จ (เน็ตหลุด?) ลองอีกครั้ง'; });
    } else finish();
  });

  // ---------- step 3: code, message to copy, PromptPay + LINE QR, slip, cancel ----------
  function qrSvg(text) { try { var q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }); } catch (e) { return ''; } }
  function lineBtn(m) {
    if (!D.line) return '';
    var href = D.line.oa ? 'https://line.me/R/oaMessage/' + encodeURIComponent(D.line.id) + '/?' + encodeURIComponent(m.text) : D.line.addUrl;
    return '<a class="btn btn-main glow" href="' + esc(href) + '" target="_blank" rel="noopener" data-copy-open>' + (D.line.oa ? 'เปิด LINE พร้อมข้อความ' : 'แอด LINE แล้ววางข้อความ') + '</a>';
  }
  var ST = { pending: ['⏳ รอตรวจคิว / รอชำระ', 'pending'], booked: ['✅ ยืนยันแล้ว จองคิวสำเร็จ', 'booked'], done: ['✅ เสร็จสิ้น', 'booked'], cancel: ['✕ ยกเลิกแล้ว', 'cancel'] };
  function showDone(m) {
    var paid = m.slip || m.paid || m.status === 'booked' || m.status === 'done';
    var h = '<div class="rk-dh"><div class="rk-ok">✓</div><div><h4>' + (m === lastSent ? 'ส่งคำขอแล้ว' : 'คำขอเช่า') + '</h4><p>รหัสจอง <b class="rk-code">' + esc(m.code) + '</b></p></div></div>' +
      '<span class="rk-st ' + (ST[m.status] || ST.pending)[1] + '" id="rkStat">' + (ST[m.status] || ST.pending)[0] + '</span>' +
      '<div class="rk-review">' + m.lines.map(function (l) { return '<div class="rk-rv">' + imgTag(l.photo) + '<div><b>' + esc(l.name) + (l.n > 1 ? ' ×' + l.n : '') + '</b><small>' + esc(l.sub) + '</small></div><em>' + baht(l.price * l.n) + '/วัน</em></div>'; }).join('') +
      '<div class="rk-rvd"><span>📅 ' + fmtDays(m.dates || [m.start]) + ' · ' + m.days + ' วัน</span></div><div class="rk-rvd"><span>ยอดรวม</span><b>' + baht(m.total) + '</b></div></div>';
    if (m.status === 'cancel') { h += '<p class="hint">คำขอนี้ถูกยกเลิกแล้ว</p>'; }
    else {
      h += '<div class="rk-sec"><h5><i>1</i>ส่งรายละเอียดให้ QTO ทาง LINE</h5><p>' + (m.sent ? 'คำขอเข้าระบบของ QTO แล้ว ' : '') + (D.line ? (D.line.oa ? 'กดปุ่มด้านล่าง ข้อความจะขึ้นในแชตให้ กดส่งได้เลย' : 'กด "คัดลอกข้อความ" → แอด LINE ของ QTO → วางข้อความในแชตแล้วกดส่ง') : 'คัดลอกข้อความแล้วส่งให้ QTO ทางช่องทางติดต่อ') + '</p>' +
        '<textarea class="rk-msg" id="rkMsg" readonly>' + esc(m.text) + '</textarea><div class="rk-row"><button type="button" class="btn btn-ghost" id="rkCopy">คัดลอกข้อความ</button>' + lineBtn(m) + '</div></div>';
      var qrPay = D.promptpay && window.qrcode && !paid ? qrSvg(promptpay(D.promptpay, m.pay)) : '', qrLine = D.line && window.qrcode ? qrSvg(D.line.addUrl) : '';
      if (qrPay || qrLine) h += '<div class="rk-sec"><h5><i>2</i>' + (paid ? 'ติดต่อ QTO' : 'โอนเงิน & แอด LINE') + '</h5><div class="rk-qrs">' +
        (qrPay ? '<div class="rk-qrb"><b>พร้อมเพย์<em>' + baht(m.pay) + '</em></b><div class="rk-qr">' + qrPay + '</div><small>สแกนด้วยแอปธนาคาร ยอดขึ้นให้อัตโนมัติ' + (m.deposit < 100 ? ' (มัดจำ ' + m.deposit + '%)' : '') + '</small></div>' : '') +
        (qrLine ? '<div class="rk-qrb line"><b>LINE QTO<em>แอดเพื่อน</em></b><div class="rk-qr">' + qrLine + '</div><small>' + esc(D.line.oa ? D.line.id : 'LINE ID: ' + D.line.id) + '</small><a href="' + esc(D.line.addUrl) + '" target="_blank" rel="noopener">เปิดลิงก์แอดเพื่อน</a></div>' : '') + '</div></div>';
      if (!paid || m.slip) h += '<div class="rk-sec rk-slip"><h5><i>3</i>แนบสลิปโอนเงิน</h5>' + (D.inbox ? (m.slip ? '<div class="rk-slipv"><span class="ok">✓ ส่งสลิปแล้ว ทีมงานกำลังตรวจสอบ</span></div>' : '<p>โอนแล้วแนบรูปสลิปที่นี่ ระบบจะเช็ก QR บนสลิปก่อนส่งให้ QTO</p><label class="btn btn-ghost" style="justify-content:center">เลือกรูปสลิป<input type="file" accept="image/*" id="rkSlip"></label><div class="rk-slipv" id="rkSlipV"></div>') : '<p>โอนแล้วส่งรูปสลิปพร้อมรหัสจองในแชต LINE ของ QTO</p>') + '</div>';
      if (paid) h += '<div class="rk-chat">ชำระเงินแล้ว ถ้าต้องการเปลี่ยนวัน เปลี่ยนรายการ หรือยกเลิก กรุณาทักแชต LINE คุยกับ QTO โดยตรงเท่านั้น</div>';
      else h += '<button type="button" class="rk-cancel" id="rkCancel">ยกเลิกคำขอนี้</button>';
    }
    h += '<button type="button" class="btn btn-ghost" id="rkAgain" style="justify-content:center">กลับไปดูอุปกรณ์</button>';
    $('#rkStep3').innerHTML = h;
    openDr(3);
    bindDone(m);
    if (D.inbox && m.sent) refreshStatus(m);
  }
  function copy(text) { try { navigator.clipboard.writeText(text); return true; } catch (e) { var t = $('#rkMsg'); if (t) { t.select(); try { return document.execCommand('copy'); } catch (x) { } } } return false; }
  function bindDone(m) {
    var c = $('#rkCopy'); if (c) c.addEventListener('click', function () { copy(m.text); c.textContent = '✓ คัดลอกแล้ว'; setTimeout(function () { c.textContent = 'คัดลอกข้อความ'; }, 2000); });
    var o = $('[data-copy-open]'); if (o) o.addEventListener('click', function () { copy(m.text); });
    $('#rkAgain').addEventListener('click', function () { lastSent = null; closeDr(); go(1); });
    var cn = $('#rkCancel'); if (cn) cn.addEventListener('click', function () {
      if (!confirm('ยกเลิกคำขอ ' + m.code + ' ?')) return;
      var done = function () { m.status = 'cancel'; keepMine(); showDone(m); toast('ยกเลิกคำขอแล้ว'); };
      if (D.inbox && m.sent) post({ kind: 'rent-cancel', code: m.code, token: m.token }).then(done).catch(function () { toast('ยกเลิกไม่สำเร็จ ลองใหม่ หรือทักแชต LINE', 1); });
      else { copy('❌ ขอยกเลิกคำขอเช่า ' + m.code + ' (' + m.name + ')'); toast('คัดลอกข้อความยกเลิกแล้ว ส่งให้ QTO ในแชต LINE'); done(); if (D.line) window.open(D.line.oa ? 'https://line.me/R/oaMessage/' + encodeURIComponent(D.line.id) + '/?' + encodeURIComponent('❌ ขอยกเลิกคำขอเช่า ' + m.code) : D.line.addUrl, '_blank'); }
    });
    var sl = $('#rkSlip'); if (sl) sl.addEventListener('change', function () { if (sl.files[0]) sendSlip(m, sl.files[0]); });
  }
  function refreshStatus(m) {
    fetch(D.inbox + '?action=status&code=' + encodeURIComponent(m.code) + '&t=' + encodeURIComponent(m.token)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.status) return;
      var ch = j.status !== m.status || (!!j.paid !== !!m.paid);
      m.status = j.status; m.paid = j.paid; if (j.slips) m.slip = j.slips; keepMine();
      if (ch && step === 3 && dr.classList.contains('on')) showDone(m);
    }).catch(function () { });
  }

  // slips carry a bank "slip verification" QR: TLV with tag 00 (api 000001 + bank code + transaction ref), 51 TH, 91 CRC
  function crc16(p) { var crc = 0xFFFF; for (var i = 0; i < p.length; i++) { crc ^= p.charCodeAt(i) << 8; for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF; } return ('0000' + crc.toString(16).toUpperCase()).slice(-4); }
  function tlv(s) { var o = {}, i = 0; while (i + 4 <= s.length) { var t = s.substr(i, 2), n = +s.substr(i + 2, 2); if (isNaN(n)) return null; o[t] = s.substr(i + 4, n); i += 4 + n; } return i === s.length ? o : null; }
  function slipQR(p) {
    if (!p || !/^0041/.test(p) && !/^00\d\d000600000101/.test(p)) return null;
    var t = tlv(p); if (!t || !t['00'] || !t['91']) return null;
    if (crc16(p.slice(0, p.length - 4)) !== t['91'].toUpperCase()) return null;
    var s = tlv(t['00']); if (!s || !s['01'] || !s['02']) return null;
    return { bank: s['01'], ref: s['02'] };
  }
  function loadJsQR() { return window.jsQR ? Promise.resolve() : new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'assets/jsqr.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); }); }
  function sendSlip(m, file) {
    var v = $('#rkSlipV'); v.innerHTML = '<span>กำลังตรวจสลิป…</span>';
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var sc = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      var data = c.toDataURL('image/jpeg', 0.82);
      loadJsQR().then(function () {
        var q = null, raw = '';
        try { var id = g.getImageData(0, 0, c.width, c.height), r = window.jsQR(id.data, c.width, c.height, { inversionAttempts: 'attemptBoth' }); raw = (r && r.data) || ''; q = raw && slipQR(raw); } catch (e) { }
        var dup = q && mine.some(function (x) { return x !== m && x.slipRef === q.ref; });
        if (dup) { v.innerHTML = '<img src="' + data + '" alt=""><span class="bad">✕ สลิปนี้เคยใช้กับคำขออื่นแล้ว</span>'; return; }
        if (!q) { v.innerHTML = '<img src="' + data + '" alt=""><span class="bad">' + (raw ? '✕ QR บนรูปนี้ไม่ใช่ QR ตรวจสลิปของธนาคาร หรือรหัสตรวจสอบไม่ผ่าน (สลิปอาจถูกแต่ง) ระบบไม่รับรูปนี้' : '✕ ไม่พบ QR ตรวจสอบของธนาคารบนรูปนี้ ใช้รูปสลิปจากแอปธนาคารที่เห็น QR ชัดๆ (ไม่ตัดขอบ ไม่แต่งรูป)') + '</span>'; return; }
        v.innerHTML = '<img src="' + data + '" alt=""><span>กำลังส่ง…</span>';
        post({ kind: 'rent-slip', code: m.code, token: m.token, image: data, qr: q.bank + ':' + q.ref }).then(function () {
          m.slip = 1; m.slipRef = q.ref; keepMine(); toast('ส่งสลิปแล้ว ทีมงานจะตรวจและยืนยันคิวให้'); showDone(m);
        }).catch(function () { v.innerHTML = '<span class="bad">ส่งไม่สำเร็จ ลองใหม่ หรือส่งสลิปในแชต LINE</span>'; });
      }).catch(function () { v.innerHTML = '<span class="bad">ตรวจสลิปไม่ได้ ลองใหม่อีกครั้ง</span>'; });
    };
    im.src = url;
  }

  // "my requests" (this device)
  var mineBtn = $('#rkMine');
  function paintMine() { var live = mine.filter(function (m) { return m.status !== 'cancel'; }); mineBtn.classList.toggle('hide', !live.length); mineBtn.textContent = 'คำขอเช่าของฉัน (' + live.length + ')'; }
  mineBtn.addEventListener('click', function () {
    var list = mine.slice().reverse();
    if (list.length === 1) return showDone(list[0]);
    $('#rkStep3').innerHTML = '<div class="rk-mylist">' + list.map(function (m, i) { return '<button type="button" class="rk-my" data-my="' + i + '"><span><b>' + esc(m.code) + '</b><small>' + fmtDays(m.dates || [m.start]) + ' · ' + baht(m.total) + '</small></span><span class="rk-st ' + (ST[m.status] || ST.pending)[1] + '">' + (ST[m.status] || ST.pending)[0] + '</span></button>'; }).join('') + '</div>';
    openDr(3); $('#rkTitle').textContent = 'คำขอเช่าของฉัน';
    $$('[data-my]').forEach(function (b) { b.addEventListener('click', function () { showDone(list[+b.getAttribute('data-my')]); }); });
    if (D.inbox) list.forEach(function (m) { if (m.sent && m.status === 'pending') refreshStatus(m); });
  });
  paintMine();

  // PromptPay (Thai QR) payload with the amount filled in
  function promptpay(id, amount) {
    var f = function (t, v) { return t + pad(v.length) + v; };
    var raw = String(id).replace(/[^0-9]/g, ''), acc;
    if (raw.length >= 15) acc = f('03', raw);
    else if (raw.length === 13) acc = f('02', raw);
    else acc = f('01', ('0000000000000' + raw.replace(/^0/, '66')).slice(-13));
    var p = f('00', '01') + f('01', '12') + f('29', f('00', 'A000000677010111') + acc) + f('53', '764') + f('54', (+amount).toFixed(2)) + f('58', 'TH') + '6304';
    return p + crc16(p);
  }
  window.__qtoPromptPay = promptpay; window.__qtoSlipQR = slipQR;

  // ---------- public calendar (rental bookings only, never who booked) ----------
  var calM = new Date(); calM.setDate(1);
  var sel = $('#rcSel');
  function calItems() { var v = sel.value; if (!v) return null; var k = v.split(':'); if (k[0] === 's') { var s = setById[k[1]]; return s ? s.items.map(function (x) { return [x.id, x.n]; }) : []; } return [[k[1], 1]]; }
  function dayState(k) {
    var want = calItems();
    if (!want) { var b = 0, p = 0; D.cal.forEach(function (r) { if (k >= r.a && k <= r.b) { if (r.st === 'booked') b++; else p++; } }); return { st: b ? 'busy' : p ? 'pend' : '' }; }
    var st = '', left = 1e9, touched = false;
    want.forEach(function (w) {
      var it = byId[w[0]]; if (!it) return; var u = used(w[0], k);
      if (u.all) touched = true;
      if (u.all + w[1] > it.qty) st = u.booked + w[1] > it.qty ? 'full' : (st === 'full' ? st : 'pend');
      left = Math.min(left, Math.floor((it.qty - u.all) / w[1]));
    });
    return { st: st || (touched ? 'part' : ''), left: left };
  }
  function cal() {
    var y = calM.getFullYear(), m = calM.getMonth();
    $('#rcTitle').textContent = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][m] + ' ' + (y + 543);
    var first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), h = '';
    for (var i = 0; i < first; i++) h += '<span class="e"></span>';
    for (var d = 1; d <= n; d++) {
      var k = y + '-' + pad(m + 1) + '-' + pad(d), s = dayState(k), st = s.st, past = k < TODAY, inSel = cart.days.indexOf(k) >= 0;
      h += '<button type="button" class="d ' + st + (past ? ' past' : '') + (k === TODAY ? ' today' : '') + (inSel ? ' sel' : '') + (k === openDay ? ' open' : '') + '" data-day="' + k + '"' + (past ? ' disabled' : '') + '><b>' + d + '</b>' +
        (st === 'full' ? '<i>เต็ม</i>' : st === 'busy' ? '<i>มีคิว</i>' : st === 'pend' ? '<i>มีคนขอจอง</i>' : st === 'part' ? '<i>เหลือ ' + s.left + '</i>' : '') + '</button>';
    }
    $('#rcGrid').innerHTML = h;
    if (openDay) dayPanel(openDay);
  }
  // expanded day: what is taken that day (items only, no customer info)
  var openDay = '';
  function dayPanel(k) {
    var p = $('#rcDay'), rows = [];
    D.cal.forEach(function (r) { if (k >= r.a && k <= r.b) rows.push(r); });
    var want = calItems(), h = '<h5><span>' + thDate(k, 1) + '</span>' + (OPEN ? '<button type="button" data-pick="' + k + '">' + (cart.days.indexOf(k) >= 0 ? '✓ เลือกแล้ว · เอาออก' : '+ เลือกวันนี้') + '</button>' : '') + '</h5><div class="rc-dl">';
    if (want) h += want.map(function (w) { var it = byId[w[0]]; if (!it) return ''; var u = used(w[0], k), left = it.qty - u.all; return '<div class="rc-di">' + imgTag(photoOf(it)) + '<span>' + esc(it.name) + '</span><em class="' + (left <= 0 ? (u.booked >= it.qty ? 'b' : 'p') : 'f') + '">' + (left <= 0 ? (u.booked >= it.qty ? 'จองแล้ว' : 'มีคนขอจอง') : 'ว่าง ' + left + '/' + it.qty) + '</em></div>'; }).join('');
    else h += rows.length ? rows.map(function (r) { var ph = (r.ids || []).map(function (id) { return photoOf(byId[id]); }).filter(Boolean)[0]; return '<div class="rc-di">' + imgTag(ph) + '<span>' + esc(r.label) + '<br><small class="hint">' + thDate(r.a) + (r.b !== r.a ? ' – ' + thDate(r.b) : '') + '</small></span><em class="' + (r.st === 'booked' ? 'b' : 'p') + '">' + (r.st === 'booked' ? 'จองแล้ว' : 'มีคนขอจอง') + '</em></div>'; }).join('') : '<div class="rc-di"><span>วันนี้ยังไม่มีคิว อุปกรณ์ว่างทั้งหมด</span><em class="f">ว่าง</em></div>';
    p.innerHTML = h + '</div>'; p.classList.remove('hide');
  }
  $('#rcPrev').addEventListener('click', function () { calM.setMonth(calM.getMonth() - 1); cal(); });
  $('#rcNext').addEventListener('click', function () { calM.setMonth(calM.getMonth() + 1); cal(); });
  sel.addEventListener('change', cal);
  function hint() { $('#rcHint').textContent = cart.days.length ? 'วันที่เลือก (' + cart.days.length + ' วัน): ' + fmtDays(cart.days) + ' · กดวันอีกครั้งเพื่อเอาออก' : 'กดวันที่อยากเช่า เลือกได้หลายวัน ไม่ต้องติดกัน (เช่น 16, 19, 23)'; }
  $('#rcGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]'); if (!b || b.disabled) return;
    var k = b.getAttribute('data-day');
    openDay = k;
    if (OPEN) toggleDay(k); else cal();
    hint();
  });
  $('#rcDay').addEventListener('click', function (e) { var b = e.target.closest('[data-pick]'); if (b) { toggleDay(b.getAttribute('data-pick')); hint(); } });

  // compact calendar inside the cart: shows which days the gear in the cart is free
  var miniM = new Date(); miniM.setDate(1);
  function miniCal() {
    var box = $('#rkCal'); if (!box) return;
    var y = miniM.getFullYear(), m = miniM.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), nd = need(), h = '';
    for (var i = 0; i < first; i++) h += '<span></span>';
    for (var d = 1; d <= n; d++) {
      var k = y + '-' + pad(m + 1) + '-' + pad(d), past = k < TODAY, full = false, pend = false;
      Object.keys(nd).forEach(function (id) { var it = byId[id], u = used(id, k); if (it && u.all + nd[id] > it.qty) { if (u.booked + nd[id] > it.qty) full = true; else pend = true; } });
      var on = cart.days.indexOf(k) >= 0;
      h += '<button type="button" class="' + (on ? 'sel' : full ? 'full' : pend ? 'pend' : '') + (k === TODAY ? ' today' : '') + '" data-mday="' + k + '"' + (past || ((full || pend) && !on) ? ' disabled' : '') + ' title="' + (full ? 'จองแล้ว' : pend ? 'มีคนขอจอง' : 'ว่าง') + '">' + d + '</button>';
    }
    box.innerHTML = '<div class="rkc-h"><button type="button" data-mnav="-1" aria-label="เดือนก่อน">‹</button><b>' + ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][m] + ' ' + (y + 543) + '</b><button type="button" data-mnav="1" aria-label="เดือนถัดไป">›</button></div><div class="rkc-w">' + ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="rkc-g">' + h + '</div>';
  }

  // live queue from the QTO inbox (new requests show up before the site is re-published)
  if (D.inbox) fetch(D.inbox + '?action=busy').then(function (r) { return r.json(); }).then(function (j) { if (j && j.busy) { D.busy = j.busy; D.cal = j.cal || D.cal; cal(); paint(); } }).catch(function () { });
  hint(); cal(); paint();
  if (!OPEN) toast(D.closedMsg || 'ระบบเช่าอุปกรณ์ปิดรับจองชั่วคราว', 1);
})();
