/* فجر الفرقان — صفحة الفتوى والتفسير
   المصدران: موقع الشيخ مصطفى العدوي الرسمي + قناته على يوتيوب. النص حرفي، والموديل بيختار بس. */
(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycbwvedsT65IDHtraBCDYO492sG7oorlAZ4p5e6EiwFMaKeZUa4HuZlKitxBZh07Njqvd/exec';
  var FATWA_URL = 'https://mostafaaladwy.com/fatwa/';

  var state = { docs: [], postings: {}, df: {}, n: 0, ready: false, tafsir: [], busy: false };
  var el = {
    form: document.getElementById('form'),
    q: document.getElementById('q'),
    go: document.getElementById('go'),
    status: document.getElementById('status'),
    progress: document.getElementById('progress'),
    out: document.getElementById('out'),
    chips: document.getElementById('chips')
  };

  /* ---------- تطبيع عربي ---------- */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\u0621-\u064A0-9A-Za-z]+/g, ' ')
      .toLowerCase().trim();
  }
  var STOP = ('في من على عن الى إلى مع هذا هذه ذلك التي الذي اللي كان كانت يكون هل ما ماذا لماذا كيف اين أين متى مين هو هي هم انا أنا انت أنت'
    + ' حكم حكمه حكمها ما يجوز يجوز هل حلال حرام فتوى الشيخ العدوي مصطفى قال يقول الله').split(' ');
  var STOP_SET = {};
  STOP.forEach(function (w) { STOP_SET[norm(w)] = 1; });

  function tokens(s) {
    var out = [], t = norm(s).split(' ');
    for (var i = 0; i < t.length; i++) {
      if (t[i].length > 1 && !STOP_SET[t[i]]) out.push(t[i]);
    }
    return out;
  }

  /* ---------- تحميل الفهرس ---------- */
  function loadIndex() {
    var url = 'data/fatwa-index.json';
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('index ' + r.status);
      if (!r.body || !r.body.getReader) return r.json();
      var total = +(r.headers.get('content-length') || 0), got = 0;
      var reader = r.body.getReader(), chunks = [];
      return new Promise(function (res, rej) {
        (function pump() {
          reader.read().then(function (d) {
            if (d.done) {
              var buf = new Uint8Array(got), off = 0;
              chunks.forEach(function (c) { buf.set(c, off); off += c.length; });
              try { res(JSON.parse(new TextDecoder('utf-8').decode(buf))); } catch (e) { rej(e); }
              return;
            }
            chunks.push(d.value); got += d.value.length;
            if (total && el.progress) el.progress.style.width = Math.min(99, Math.round(got / total * 100)) + '%';
            pump();
          }).catch(rej);
        })();
      });
    });
  }

  function build(d) {
    state.n = d.items.length;
    state.cats = d.categories || {};
    for (var i = 0; i < d.items.length; i++) {
      var it = d.items[i];
      var toks = tokens(it[1]);
      state.docs.push({ id: it[0], t: it[1], c: it[2], d: it[3], toks: toks });
      for (var k = 0; k < toks.length; k++) {
        var w = toks[k];
        (state.postings[w] || (state.postings[w] = [])).push(i);
        state.df[w] = (state.df[w] || 0) + 1;
      }
    }
    state.ready = true;
  }

  /* ---------- استرجاع ---------- */
  function search(q, limit) {
    var qt = tokens(q);
    if (!qt.length) return [];
    var scores = {}, N = state.n;
    qt.forEach(function (w) {
      var ids = state.postings[w];
      if (!ids) return;
      var idf = Math.log(1 + N / ids.length);
      for (var i = 0; i < ids.length; i++) scores[ids[i]] = (scores[ids[i]] || 0) + idf;
    });
    var arr = [];
    for (var k in scores) arr.push([+k, scores[k]]);
    arr.sort(function (a, b) { return b[1] - a[1]; });
    return arr.slice(0, limit || 40).map(function (p) {
      var doc = state.docs[p[0]];
      return { id: String(doc.id), t: doc.t, score: p[1] };
    });
  }

  function searchTafsir(q, limit) {
    var qt = tokens(q);
    if (!qt.length || !state.tafsir.length) return [];
    var scored = [];
    for (var i = 0; i < state.tafsir.length; i++) {
      var v = state.tafsir[i], tt = tokens(v[1]), sc = 0;
      for (var a = 0; a < qt.length; a++) if (tt.indexOf(qt[a]) >= 0) sc++;
      if (sc) scored.push([v, sc]);
    }
    scored.sort(function (x, y) { return y[1] - x[1]; });
    return scored.slice(0, limit || 6).map(function (p) {
      return { v: p[0][0], t: p[0][1], u: p[0][3] };
    });
  }

  /* ---------- عرض ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function setStatus(html) {
    el.status.innerHTML = html;
    el.status.style.display = html ? 'block' : 'none';
  }

  function renderQuestion(q) {
    var b = document.createElement('div');
    b.className = 'bubble';
    b.innerHTML = '<div>' + esc(q) + '</div>';
    el.out.appendChild(b);
  }

  function renderAnswer(res, q) {
    var frag = document.createDocumentFragment();
    var sources = res.sources || [];

    sources.forEach(function (s, i) {
      var card = document.createElement('article');
      card.className = 'card';
      var isTaf = s.type === 'tafsir';
      var head = isTaf ? 'من تفسير الشيخ' : 'فتوى: ' + (s.title || '');
      var meta = isTaf
        ? 'قناة الشيخ مصطفى العدوي' + (s.timestamp_label ? ' · التوقيت ' + s.timestamp_label : '')
        : (s.number ? 'فتوى رقم ' + s.number : '') + (s.date ? ' · ' + s.date : '');

      var html = '<h2>' + esc(head) + '</h2><div class="meta">' + esc(meta) + '</div>';
      if (s.text) {
        html += '<div class="quote"><span class="label">النص كما هو</span>' + esc(s.text) + '</div>';
      } else {
        html += '<div class="quote"><span class="label">ملاحظة</span>' + esc(res.notice || 'التفريغ النصي مش متاح دلوقتي.') + '</div>';
      }
      html += '<div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="' + esc(s.url) + '">'
        + (isTaf ? 'افتح الفيديو' : 'افتح الفتوى') + '</a>';
      if (isTaf && s.site_url) html += '<a class="btn" target="_blank" rel="noopener" href="' + esc(s.site_url) + '">صفحة الفيديو على موقعه</a>';
      html += '</div>';
      card.innerHTML = html;
      frag.appendChild(card);
    });

    if (res.summary) {
      var sm = document.createElement('div');
      sm.className = 'card';
      sm.innerHTML = '<div class="summary"><b>' + esc(res.summary_label || 'خلاصة من كلام الشيخ') + '</b><p>' + esc(res.summary) + '</p></div>';
      frag.appendChild(sm);
    }

    if (res.notice) {
      var nt = document.createElement('p');
      nt.className = 'note';
      nt.textContent = res.notice;
      frag.appendChild(nt);
    }

    if (res.alternates && res.alternates.length) {
      var al = document.createElement('div');
      al.className = 'card';
      al.innerHTML = '<div class="alts"><h3>مصادر قريبة كمان</h3>' + res.alternates.map(function (a) {
        return '<a target="_blank" rel="noopener" href="' + esc(a.url) + '">' + esc(a.title) + '</a>';
      }).join('') + '</div>';
      frag.appendChild(al);
    }
    el.out.appendChild(frag);
  }

  function renderMessage(title, body, cls) {
    var d = document.createElement('div');
    d.className = 'card';
    d.innerHTML = '<div class="empty"><b>' + esc(title) + '</b>' + esc(body || '') + '</div>';
    el.out.appendChild(d);
  }

  function ask(q) {
    if (state.busy) return;
    state.busy = true;
    el.go.disabled = true;
    renderQuestion(q);
    setStatus('بيدوّر في فتاوى الشيخ وتفسيره…');

    var payload = {
      q: q,
      cid: clientId(),
      fatwa: state.ready ? search(q, 30) : [],
      tafsir: state.ready ? searchTafsir(q, 4) : []
    };

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (res) {
      setStatus('');
      if (!res || res.ok === false) {
        if (res && res.error === 'rate_limited') return renderMessage('استنى شوية', res.message || 'في طلبات كتير دلوقتي، جرب بعد دقيقة.');
        return renderMessage('حصلت مشكلة', 'مش قادر أوصل للمحرك دلوقتي. جرب تاني.');
      }
      if (res.verdict === 'fatwa' || res.verdict === 'tafsir') return renderAnswer(res, q);
      if (res.verdict === 'none') return renderMessage('مفيش فتوى ولا تفسير', res.message || 'مفيش فتوى ولا تفسير للشيخ مصطفى العدوي عن الموضوع ده في مصادره الرسمية.');
      if (res.verdict === 'about') {
        return renderMessage(res.message || 'المبرمج: هشام مصطفى.', 'للتواصل: ' + (res.contact_url || ''));
      }
      if (res.verdict === 'banned') return renderMessage('الخدمة متوقفة عندك', res.message || '');
      return renderMessage('', res.message || '');
    }).catch(function () {
      setStatus('');
      renderMessage('مش قادر أوصل للمحرك', 'اتأكد من الاتصال وجرب تاني.');
    }).then(function () {
      state.busy = false;
      el.go.disabled = false;
    });
  }

  function clientId() {
    try {
      var k = 'fajr_cid', v = localStorage.getItem(k);
      if (!v) { v = 'w' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return 'w' + Date.now().toString(36); }
  }

  /* ---------- تشغيل ---------- */
  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = el.q.value.trim();
    if (q.length < 3) { el.q.focus(); return; }
    ask(q);
  });
  el.chips.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    el.q.value = b.textContent.trim();
    ask(el.q.value);
  });

  loadIndex().then(function (d) {
    build(d);
    setStatus('بيتجهّز الفهرس…<div class="spin"></div><div class="bar"><i id="progress"></i></div>');
    return fetch('data/tafsir-index.json').then(function (r) { return r.json(); }).then(function (t) {
      state.tafsir = (t.items || []);
      setStatus('');
    });
  }).catch(function () {
    setStatus('');
    renderMessage('الفهرس مش متاح', 'تعذر تحميل فهرس الفتاوى. جرب تحديث الصفحة.');
  });
})();
