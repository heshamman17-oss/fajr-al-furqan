(function () {
  'use strict';

  var AR = '٠١٢٣٤٥٦٧٨٩';
  var data = null;
  var current = 0;
  var sel = new Set();
  var savedSize = localStorage.getItem('quranSize');
  var size = savedSize ? parseInt(savedSize, 10)
    : (window.innerWidth <= 520 ? 21 : 25);

  var $ = function (id) { return document.getElementById(id); };
  var idxView = $('index-view'), readerView = $('reader-view');
  var grid = $('surah-grid'), juzbar = $('juzbar'), search = $('search');
  var mushaf = $('mushaf'), surahHead = $('surah-head'), basmala = $('basmala');
  var copybar = $('copybar'), copyinfo = $('copyinfo'), toast = $('toast');
  var title = $('reader-title'), prevBtn = $('prev'), nextBtn = $('next');

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function norm(s) {
    return s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').trim();
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function applySize() {
    document.body.style.setProperty('--qsize', (size / 16) + 'rem');
    store('quranSize', size);
  }
  function applyTheme(day) {
    document.body.classList.toggle('day', day);
    $('theme').textContent = day ? 'ليلي' : 'نهاري';
    store('quranTheme', day ? 'day' : 'night');
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(showToast.t);
    showToast.t = setTimeout(function () { toast.hidden = true; }, 1900);
  }

  function load() {
    if (data) return Promise.resolve(data);
    return fetch('data/quran.json').then(function (r) {
      if (!r.ok) throw new Error('data');
      return r.json();
    }).then(function (d) { data = d; return d; });
  }

  function renderIndex() {
    var frag = document.createDocumentFragment();
    data.surahs.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'surah';
      b.dataset.n = s.n;
      b.dataset.name = norm(s.name);
      b.innerHTML = '<span class="num">' + arNum(s.n) + '</span>' +
        '<span class="meta"><strong>' + s.name + '</strong>' +
        '<small>' + s.ayahs.length + ' آية · ' + s.type + '</small></span>';
      frag.appendChild(b);
    });
    grid.appendChild(frag);

    var jf = document.createDocumentFragment();
    data.juz.forEach(function (j) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'الجزء ' + arNum(j.j);
      b.dataset.s = j.s; b.dataset.a = j.a;
      jf.appendChild(b);
    });
    juzbar.appendChild(jf);
  }

  function openSurah(n, ayah) {
    if (!data) return;
    n = Math.min(114, Math.max(1, n));
    current = n;
    sel.clear();
    updateBar();
    var s = data.surahs[n - 1];
    title.textContent = 'سورة ' + s.name;
    surahHead.textContent = 'سورة ' + s.name + ' · ' + s.type + ' · ' + s.ayahs.length + ' آية';
    basmala.hidden = (n === 1 || n === 9);
    var html = s.ayahs.map(function (t, i) {
      return '<span class="ayah" data-a="' + (i + 1) + '" tabindex="0" role="button" ' +
        'aria-label="الآية ' + (i + 1) + ' من سورة ' + s.name + '">' + t +
        '<span class="mark">' + arNum(i + 1) + '</span></span> ';
    }).join('');
    mushaf.innerHTML = html;
    prevBtn.disabled = n === 1;
    nextBtn.disabled = n === 114;
    idxView.hidden = true;
    readerView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    history.replaceState(null, '', '#' + n + (ayah ? '/' + ayah : ''));
    if (ayah) {
      var el = mushaf.querySelector('.ayah[data-a="' + ayah + '"]');
      if (el) {
        el.classList.add('hl');
        setTimeout(function () { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
      }
    }
  }

  function backToIndex() {
    readerView.hidden = true;
    idxView.hidden = false;
    sel.clear(); updateBar();
    history.replaceState(null, '', '#');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function updateBar() {
    var n = sel.size;
    copybar.hidden = n === 0;
    if (n === 0) return;
    copyinfo.textContent = n === 1 ? 'آية واحدة محددة' : arNum(n) + ' آيات محددة';
  }

  function verseText(n) {
    var s = data.surahs[current - 1];
    return s.ayahs[n - 1].replace(/\s+/g, ' ').trim();
  }

  function buildCopy() {
    var s = data.surahs[current - 1];
    var list = Array.from(sel).sort(function (a, b) { return a - b; });
    if (!list.length) return '';
    var contiguous = list[list.length - 1] - list[0] === list.length - 1;
    if (contiguous) {
      var body = list.map(verseText).join(' ');
      var ref = list.length === 1
        ? s.name + ': ' + arNum(list[0])
        : s.name + ': ' + arNum(list[0]) + '-' + arNum(list[list.length - 1]);
      return '\uFD3F ' + body + ' \uFD3E [' + ref + ']';
    }
    return list.map(function (n) {
      return '\uFD3F ' + verseText(n) + ' \uFD3E [' + s.name + ': ' + arNum(n) + ']';
    }).join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  // ---------- الأحداث ----------
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('.surah');
    if (b) openSurah(+b.dataset.n);
  });
  juzbar.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) openSurah(+b.dataset.s, +b.dataset.a);
  });
  search.addEventListener('input', function () {
    var q = norm(search.value);
    var any = false;
    Array.prototype.forEach.call(grid.children, function (c) {
      var hit = !q || c.dataset.name.indexOf(q) > -1 || c.dataset.n === q ||
        arNum(+c.dataset.n) === q;
      c.hidden = !hit;
      if (hit) any = true;
    });
    $('empty').hidden = any;
  });

  mushaf.addEventListener('click', function (e) {
    var a = e.target.closest('.ayah');
    if (!a) return;
    var n = +a.dataset.a;
    if (sel.has(n)) { sel.delete(n); a.classList.remove('sel'); }
    else { sel.add(n); a.classList.add('sel'); }
    updateBar();
  });
  mushaf.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('ayah')) {
      e.preventDefault();
      e.target.click();
    }
  });

  $('copybtn').addEventListener('click', function () {
    var text = buildCopy();
    if (!text) return;
    Promise.resolve(copyText(text)).then(function (ok) {
      showToast(ok === false ? 'تعذّر النسخ، جرّب تاني' : 'اتنسخت مع المرجع');
      sel.clear();
      Array.prototype.forEach.call(mushaf.querySelectorAll('.ayah.sel'), function (el) {
        el.classList.remove('sel');
      });
      updateBar();
    });
  });
  $('clearbtn').addEventListener('click', function () {
    sel.clear();
    Array.prototype.forEach.call(mushaf.querySelectorAll('.ayah.sel'), function (el) {
      el.classList.remove('sel');
    });
    updateBar();
  });

  $('back').addEventListener('click', backToIndex);
  prevBtn.addEventListener('click', function () { if (current > 1) openSurah(current - 1); });
  nextBtn.addEventListener('click', function () { if (current < 114) openSurah(current + 1); });
  $('font-plus').addEventListener('click', function () { size = Math.min(46, size + 3); applySize(); });
  $('font-minus').addEventListener('click', function () { size = Math.max(16, size - 3); applySize(); });
  $('theme').addEventListener('click', function () {
    applyTheme(!document.body.classList.contains('day'));
  });

  window.addEventListener('hashchange', route);
  function route() {
    var m = location.hash.replace('#', '').split('/');
    var n = parseInt(m[0], 10);
    if (n >= 1 && n <= 114) openSurah(n, parseInt(m[1], 10) || 0);
    else if (!readerView.hidden) backToIndex();
  }

  // واجهة صغيرة للاستخدام من الخارج (اختبار/مشاركة)
  window.FajrQuran = { open: openSurah, copy: buildCopy, index: backToIndex };

  // ---------- الإقلاع ----------
  applySize();
  applyTheme(localStorage.getItem('quranTheme') === 'day');
  load().then(function () {
    renderIndex();
    route();
  }).catch(function () {
    grid.innerHTML = '<p class="empty">تعذّر تحميل نص المصحف. حدّث الصفحة.</p>';
  });
})();
