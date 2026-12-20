var lang = 'en';
var T = {
  en: {ok:'Active', bad:'Inactive', noz:'Not set', wait:'Checking...', mem:'Memory', size:'Swap size', sw:'Swappiness',
       refresh:'Refresh', reset:'Reset to stock', log:'Log', lang:'AR', err:'Cannot run commands'},
  ar: {ok:'مفعّل', bad:'غير مفعّل', noz:'مش متظبط', wait:'جاري الفحص...', mem:'الذاكرة', size:'حجم السواب', sw:'الالتصاق',
       refresh:'تحديث', reset:'رجوع للوضع الأصلي', log:'السجل', lang:'EN', err:'مش قادر ينفّذ الأوامر'}
};
var last = {dev:'', zram1:0, target:0, swap:0, mt:0, ma:0, st:0, sf:0, sw:60, other:0, orig:0, seen:false};
var buf = '';
var CTL = 'sh /data/adb/modules/zram5gb/ctl.sh ';

function logAdd(s){
  buf += s + '\n';
  if (buf.length > 8000) buf = buf.slice(-6000);
  var el = document.getElementById('log');
  el.textContent = buf;
  el.scrollTop = el.scrollHeight;
}

/* ---- exec bridge: async callback form, with sync fallback ---- */
var pending = null, pendingTimer = null, settledRun = false;

function finish(out, err, errno){
  if (settledRun) return;
  settledRun = true;
  pending = null;
  clearTimeout(pendingTimer);
  out = (out === undefined || out === null) ? '' : String(out);
  err = (err === undefined || err === null) ? '' : String(err);
  if (out.trim() !== '') logAdd('out> ' + out.trim());
  if (err.trim() !== '') logAdd('err> ' + err.trim());
  if (out.trim() === '' && err.trim() === '') logAdd('(no output)');
  if (typeof pending_done === 'function'){ var d = pending_done; pending_done = null; d(out, err, errno); }
}
var pending_done = null;

window.ksuCb = function(a, b, c){
  if (!pending) return;
  var errno = 0, out = '', err = '';
  if (arguments.length === 1 && typeof a === 'string'){
    try { var j = JSON.parse(a); errno = j[0]; out = j[1]; err = j[2]; }
    catch(e){ out = a; }
  } else {
    errno = a; out = b; err = c;
  }
  finish(out, err, errno);
};

function run(cmd, label, done){
  logAdd('$ ' + (label || cmd));
  settledRun = false;
  pending = true;
  pending_done = done;
  var started = false;
  try { ksu.exec(cmd, {cwd:'/'}, 'ksuCb'); started = true; }
  catch(e){}
  pendingTimer = setTimeout(function(){
    if (settledRun) return;
    var o = '';
    try { o = ksu.exec(cmd); } catch(e){ o = 'ERROR: ' + e; }
    if (typeof o !== 'string') o = String(o);
    finish(o, '', 0);
  }, started ? 1500 : 0);
}

function gb(bytes){ return Math.round(bytes / 1073741824 * 10) / 10; }
function num(v){ var n = parseInt(v, 10); return isNaN(n) ? 0 : n; }

function paint(){
  var t = T[lang];
  var dot = document.getElementById('dot');
  var st = document.getElementById('state');
  var det = document.getElementById('detail');
  var z = last.zram1, tg = last.target, w = last.swap;
  if (z < 0){ dot.className = 'dot bad'; st.textContent = t.bad; det.textContent = t.err; return; }
  if (!last.seen){ dot.className = 'dot'; st.textContent = t.wait; det.textContent = ' '; return; }
  var active = w >= 1 && z > 0;
  dot.className = 'dot ' + (z === 0 ? 'bad' : (active ? 'ok' : 'bad'));
  st.textContent = z === 0 ? t.noz : (active ? t.ok : t.bad);
  var dl = (last.dev || '?') + ' ' + gb(z) + ' GB';
  if (last.other > 0) dl += '  \u00b7  total ' + gb(z + last.other) + ' GB';
  if (last.orig > 0) dl += '  \u00b7  stock ' + gb(last.orig) + ' GB';
  det.textContent = dl;
  var sel = Math.round((z + last.other) / 1073741824);
  ['b3','b4','b5'].forEach(function(id, i){
    var el = document.getElementById(id);
    if (el) el.className = (sel === i + 3) ? 'sel' : '';
  });
  if (last.mt > 0){
    var ru = last.mt - last.ma;
    document.getElementById('ramTxt').textContent = gb(ru * 1024) + ' / ' + gb(last.mt * 1024) + ' GB';
    document.getElementById('ramBar').style.width = Math.min(100, Math.round(ru / last.mt * 100)) + '%';
    var su = last.st - last.sf;
    document.getElementById('swapTxt').textContent = gb(su * 1024) + ' / ' + gb(last.st * 1024) + ' GB';
    document.getElementById('swapBar').style.width = (last.st > 0 ? Math.min(100, Math.round(su / last.st * 100)) : 0) + '%';
  }
  document.getElementById('sw').value = last.sw;
  document.getElementById('swVal').textContent = last.sw;
}

function applyLang(){
  var t = T[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = (lang === 'ar') ? 'rtl' : 'ltr';
  document.getElementById('langBtn').textContent = t.lang;
  document.getElementById('memLabel').textContent = t.mem;
  document.getElementById('sizeLabel').textContent = t.size;
  document.getElementById('swLabel').textContent = t.sw;
  document.getElementById('refreshBtn').textContent = t.refresh;
  document.getElementById('resetBtn').textContent = t.reset;
  document.getElementById('logLabel').textContent = t.log;
  paint();
}

function refresh(){
  run(CTL + 'status', 'status', function(out, err, errno){
    var line = out.trim();
    if (line === '' && err.trim() !== '') line = 'ERR';
    var f = line.split(/\s+/);
    last.dev = f[0] || '';
    last.zram1 = num(f[1]);
    last.target = num(f[2]);
    last.swap = num(f[3]);
    last.mt = num(f[4]);
    last.ma = num(f[5]);
    last.st = num(f[6]);
    last.sf = num(f[7]);
    last.sw = num(f[8]);
    last.other = num(f[9]);
    last.orig = num(f[10]);
    last.seen = true;
    if (f.length < 9) { last.zram1 = -1; }
    paint();
  });
}

function setSize(totalGB){
  var btn = document.getElementById('b' + totalGB);
  if (btn) btn.className = 'busy';
  document.getElementById('state').textContent = T[lang].wait;
  setTimeout(function(){
    var other = last.other > 0 ? last.other : 1073741824;
    var target = totalGB * 1073741824 - other;
    if (target < 268435456) target = 268435456;
    run(CTL + 'set ' + target, 'set ' + totalGB + ' GB', function(out, err, errno){
      var ok = out.indexOf('OK') === 0;
      if (btn) btn.className = ok ? 'sel' : '';
      try { if (window.ksu && ksu.toast) ksu.toast(ok ? 'ZRAM ' + totalGB + ' GB' : (out.trim() || err.trim())); } catch(e){}
      refresh();
    });
  }, 80);
}

function setSwap(v){
  setTimeout(function(){
    run(CTL + 'swap ' + v, 'swappiness ' + v, function(){ refresh(); });
  }, 80);
}

function doReset(){
  document.getElementById('state').textContent = T[lang].wait;
  setTimeout(function(){
    run(CTL + 'reset', 'reset', function(){ refresh(); });
  }, 80);
}

document.getElementById('langBtn').onclick = function(){ lang = (lang === 'en') ? 'ar' : 'en'; applyLang(); };
applyLang();
refresh();
