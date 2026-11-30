(function(){
var mb=document.querySelector('.menu-btn'),ln=document.querySelector('.links');
if(mb)mb.addEventListener('click',function(){ln.classList.toggle('open')});
document.querySelectorAll('.links a').forEach(function(a){a.addEventListener('click',function(){ln.classList.remove('open')})});
var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target)}})},{threshold:.12}):null;
document.querySelectorAll('.reveal').forEach(function(el){io?io.observe(el):el.classList.add('on')});
function bindFilter(box){var chips=box.querySelectorAll('[data-f]');var scope=document.querySelector(box.getAttribute('data-scope'));if(!scope)return;
chips.forEach(function(c){c.addEventListener('click',function(){chips.forEach(function(x){x.classList.remove('on')});c.classList.add('on');var f=c.getAttribute('data-f');
scope.querySelectorAll('[data-cat]').forEach(function(it){it.classList.toggle('hide',f!=='all'&&it.getAttribute('data-cat')!==f)})})})}
document.querySelectorAll('.filters[data-scope]').forEach(bindFilter);
document.querySelectorAll('.tabs [data-tab]').forEach(function(t,_,all){t.addEventListener('click',function(){all.forEach(function(x){x.classList.remove('on')});t.classList.add('on');
document.querySelectorAll('[data-pane]').forEach(function(p){p.classList.toggle('hide',p.getAttribute('data-pane')!==t.getAttribute('data-tab'))})})});
document.querySelectorAll('.vid button[data-yt]').forEach(function(b){b.addEventListener('click',function(){var f=document.createElement('iframe');
f.src='https://www.youtube-nocookie.com/embed/'+b.getAttribute('data-yt')+'?autoplay=1&rel=0';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.title=b.getAttribute('aria-label')||'video';b.replaceWith(f)})});
var lb=document.querySelector('.lb');if(lb){var img=lb.querySelector('img'),cap=lb.querySelector('p'),list=[],idx=0;
function show(i){idx=(i+list.length)%list.length;img.src=list[idx].getAttribute('href');cap.textContent=list[idx].getAttribute('data-cap')||'';lb.classList.add('on')}
document.querySelectorAll('.gal a').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();list=[].slice.call(a.closest('.gal').querySelectorAll('a:not(.hide)'));show(list.indexOf(a))})});
lb.querySelector('.x').onclick=function(){lb.classList.remove('on')};lb.querySelector('.pv').onclick=function(){show(idx-1)};lb.querySelector('.nx').onclick=function(){show(idx+1)};
lb.addEventListener('click',function(e){if(e.target===lb)lb.classList.remove('on')});
document.addEventListener('keydown',function(e){if(!lb.classList.contains('on'))return;if(e.key==='Escape')lb.classList.remove('on');if(e.key==='ArrowLeft')show(idx-1);if(e.key==='ArrowRight')show(idx+1)})}
var sp=document.querySelector('.sprog');if(sp){var up=function(){var h=document.documentElement;var m=h.scrollHeight-h.clientHeight;sp.style.width=(m>0?h.scrollTop/m*100:0)+'%'};addEventListener('scroll',up,{passive:true});up()}
var rl=document.querySelector('.reel');if(rl){var rb=rl.querySelector('.box');function closeReel(){rl.classList.remove('on');rb.innerHTML=''}
document.querySelectorAll('[data-reel]').forEach(function(b){b.addEventListener('click',function(){rb.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+b.getAttribute('data-reel')+'?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Showreel"></iframe>';rl.classList.add('on')})});
rl.querySelector('.x').onclick=closeReel;rl.addEventListener('click',function(e){if(e.target===rl)closeReel()});document.addEventListener('keydown',function(e){if(e.key==='Escape')closeReel()})}
document.querySelectorAll('[data-share]').forEach(function(b){b.addEventListener('click',function(){var u=location.href,k=b.getAttribute('data-share');
if(k==='line')window.open('https://social-plugins.line.me/lineit/share?url='+encodeURIComponent(u),'_blank');
else if(k==='fb')window.open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(u),'_blank');
else{if(navigator.clipboard)navigator.clipboard.writeText(u);b.textContent='คัดลอกแล้ว'}})});
var qf=document.querySelector('form.qf');if(qf){function msg(){var g=function(n){var el=qf.querySelector('[name='+n+']');return el?el.value.trim():''};
if(!g('name')||!g('contact')){qf.querySelector('.err').textContent='กรุณากรอกชื่อและช่องทางติดต่อก่อนส่ง';return null}qf.querySelector('.err').textContent='';
return 'สวัสดีครับ QTO Production\nชื่อ/แบรนด์: '+g('name')+'\nติดต่อกลับ: '+g('contact')+'\nประเภทงาน: '+g('type')+'\nช่วงวันถ่าย: '+g('date')+'\nงบประมาณ: '+g('budget')+'\nรายละเอียด: '+g('detail')}
qf.querySelectorAll('[data-send]').forEach(function(b){b.addEventListener('click',function(){var m=msg();if(!m)return;var how=b.getAttribute('data-send'),to=b.getAttribute('data-to');
if(how==='mail')location.href='mailto:'+to+'?subject='+encodeURIComponent('ขอใบเสนอราคา — QTO Production')+'&body='+encodeURIComponent(m);
else if(how==='line')window.open('https://line.me/R/oaMessage/'+encodeURIComponent(to)+'/?'+encodeURIComponent(m),'_blank');
else{if(navigator.clipboard)navigator.clipboard.writeText(m);b.textContent='คัดลอกข้อความแล้ว'}})});
qf.addEventListener('submit',function(e){e.preventDefault()})}
})();