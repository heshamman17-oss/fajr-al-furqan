/* فجر الفرقان — شات الفتوى والتفسير
   المصدران: موقع الشيخ مصطفى العدوي الرسمي + قناته على يوتيوب. النص حرفي، والموديل بيختار بس. */
(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycbzFM1DIRWgHhOZaDrlaS_STQS6OC98vaDpYDCEduthINgd3dsr3V17X9-_O7LpLUPWQ/exec';
  // رابط المحرك بيتقرا من ملف صغير، فالتغيير في المحرك مش محتاج تعديل الصفحة
  try {
    fetch('data/engine.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (c) {
      if (c && typeof c.url === 'string' && /^https:\/\/script\.google\.com\/macros\/s\//.test(c.url)) API = c.url;
    }).catch(function () {});
  } catch (e) {}

  var state = { docs: [], postings: {}, df: {}, n: 0, ready: false, tafsir: [], books: [], videos: [], busy: false, pending: null, history: [] };
  var el = {
    form: document.getElementById('form'),
    q: document.getElementById('q'),
    go: document.getElementById('go'),
    chat: document.getElementById('chat'),
    welcome: document.getElementById('welcome'),
    suggest: document.getElementById('suggest'),
    newChat: document.getElementById('newChat'),
    theme: document.getElementById('theme'),
    themeIcon: document.getElementById('themeIcon'),
    menuBtn: document.getElementById('menuBtn'),
    menu: document.getElementById('menu')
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
    return fetch('data/fatwa-index.json').then(function (r) {
      if (!r.ok) throw new Error('index ' + r.status);
      return r.json();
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

  /* ---------- كتب ومرئيات (مراجع، مش فتاوى) ---------- */
  function loadRefs() {
    fetch('data/books-index.json').then(function (r) { return r.json(); }).then(function (b) {
      state.books = (b.items || []).map(function (it) { return { id: it[0], t: it[1], u: it[2] }; });
    }).catch(function () {});
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 2500); };
    idle(function () {
      fetch('data/videos-index.json').then(function (r) { return r.json(); }).then(function (v) {
        state.videos = (v.items || []).map(function (it) { return { id: it[0], t: it[1], u: it[3] }; });
      }).catch(function () {});
    });
  }

  function refMatch(q, list, limit) {
    var qt = tokens(q);
    if (!qt.length || !list.length) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var tt = tokens(list[i].t), sc = 0;
      for (var a = 0; a < qt.length; a++) if (tt.indexOf(qt[a]) >= 0) sc++;
      // لازم المرجع يكون عن نفس الموضوع: نص كلمات السؤال على الأقل موجود في عنوانه
      if (sc >= 2 && (sc / qt.length) >= 0.5) out.push([list[i], sc]);
    }
    out.sort(function (x, y) { return y[1] - x[1]; });
    return out.slice(0, limit || 2).map(function (p) { return p[0]; });
  }

  /* ---------- أدوات ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toBottom() {
    requestAnimationFrame(function () { el.chat.scrollTop = el.chat.scrollHeight; });
  }

  function hideWelcome() {
    if (el.welcome && el.welcome.parentNode) el.welcome.parentNode.removeChild(el.welcome);
    el.welcome = null;
  }

  function addUser(q) {
    hideWelcome();
    var d = document.createElement('div');
    d.className = 'msg-user';
    d.textContent = q;
    el.chat.appendChild(d);
    toBottom();
  }

  function aiHead() {
    return '<div class="ai-head"><img src="assets/ai-icon.png" alt="" width="20" height="20"><b>فتوى وتفسير الشيخ مصطفى العدوي</b></div>';
  }

  function typing() {
    var d = document.createElement('div');
    d.className = 'msg-ai';
    d.innerHTML = aiHead() + '<div class="typing"><i></i><i></i><i></i></div>' +
      '<div class="typing-note">لحظة واحدة…</div>';
    setTimeout(function () {
      var nt = d.querySelector('.typing-note');
      if (nt && d.parentNode) nt.textContent = 'بفكر في سؤالك…';
    }, 10000);
    el.chat.appendChild(d);
    toBottom();
    return d;
  }

  function softBox(title, body, isHtml) {
    var d = document.createElement('div');
    d.className = 'msg-ai';
    d.innerHTML = aiHead() + '<div class="msg-soft">' +
      (title ? '<b>' + esc(title) + '</b>' : '') +
      (isHtml ? body : esc(body || '')) + '</div>';
    el.chat.appendChild(d);
    toBottom();
    return d;
  }

  /* ---------- كارت فاضي ممنوع: رسالة + زرار إعادة ---------- */
  function retryBox() {
    var d = document.createElement('div');
    d.className = 'msg-ai';
    d.innerHTML = aiHead() + '<div class="msg-soft"><b>مش قادر أطلع إجابة دلوقتي</b>' +
      '<p>جرّب تصيغ السؤال تاني، أو ابعت نفس السؤال تاني بعد لحظة.</p>' +
      '<button type="button" class="retry-btn">إعادة السؤال</button></div>';
    var b = d.querySelector('.retry-btn');
    if (b) b.addEventListener('click', function () {
      var last = state.history.length ? state.history[state.history.length - 1] : '';
      if (last) ask(last);
    });
    el.chat.appendChild(d);
    toBottom();
    return d;
  }

  /* ---------- عرض الرد ---------- */
  // الحكم من نص الفتوى: كلمات صريحة موجودة حرفيًا في كلام الشيخ، وإلا مفيش حكم
  // لو مفيش كلمة حكم صريحة: أول جملة من كلام الشيخ نفسه كسطر الحكم (حرفية، بدون أي صياغة)
  function firstRuling_(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var m = t.match(/^.{12,160}?[.؟!]/);
    var out = m ? m[0] : t.slice(0, 140);
    return out.replace(/[.؟!]$/, '').trim();
  }

  function rulingFromText(t) {
    t = String(t || '');
    if (!t) return '';
    if (/(تحريم|تحرم|محرم|محرّم|حرام|لا\s+يجوز|لا\s+يحل|منهي\s+عنه)/.test(t)) return 'حرام';
    if (/(وجوب|يجب|واجب|فرض)/.test(t)) return 'واجب';
    if (/(استحباب|يستحب|مستحب|سنة)/.test(t)) return 'مستحب';
    if (/(كراهة|يكره|مكروه)/.test(t)) return 'مكروه';
    if (/(إباحة|مباح|حلال|لا\s+بأس)/.test(t)) return 'حلال';
    if (/(^|[^ا])\s*يجوز/.test(t)) return 'حلال';
    return '';
  }

  // ===== قائمة الفتاوى المطابقة (verdict: matches) =====
  function renderMatches(res) {
    var wrap = document.createElement('div');
    wrap.className = 'msg-ai';
    var html = aiHead();
    var ms = res.matches || [];
    html += '<div style="font-size:13px;color:#8a7a5c;margin:2px 0 10px">' + esc(res.message || 'أقرب الفتاوى لسؤالك — اختار اللي يخصك:') + '</div>';
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i] || {};
      var first = i === 0;
      html += '<a target="_blank" rel="noopener" href="' + esc(m.url || '#') + '" style="display:block;text-decoration:none;' +
        'border:1px solid ' + (first ? '#0E5A36' : '#e6e0d2') + ';border-radius:14px;padding:12px 14px;margin:0 0 10px;' +
        'background:' + (first ? '#0E5A36' : '#fff') + ';color:' + (first ? '#fff' : '#22201c') + '">' +
        '<div style="font-weight:700;font-size:15px;line-height:1.5;margin-bottom:6px">' + esc(m.title || '') + '</div>' +
        '<div style="font-size:13.5px;line-height:1.7;opacity:.9">' + esc(m.snippet || '') + '</div>' +
        '<div style="font-size:12px;margin-top:8px;color:' + (first ? '#d8e6dc' : '#A2854B') + '">' +
        (m.number ? 'فتوى رقم ' + esc(m.number) + ' · ' : '') + 'اقرأ الفتوى ↗</div>' +
        '</a>';
    }
    if (res.notice) html += '<p class="note">' + esc(res.notice) + '</p>';
    wrap.innerHTML = html;
    el.chat.appendChild(wrap);
    el.chat.scrollTop = el.chat.scrollHeight;
  }

  function renderAnswer(res) {
    var wrap = document.createElement('div');
    wrap.className = 'msg-ai';
    var html = aiHead();
    var sources = res.sources || [];

    // الحكم: بناخده من جذور صريحة في كلام الشيخ بس — مفيش أي استنتاج
    var fatwaText = '';
    for (var st0 = 0; st0 < sources.length; st0++) {
      if (sources[st0] && sources[st0].type !== 'tafsir' && sources[st0].text) { fatwaText = sources[st0].text; break; }
    }
    var rulingWord = res.ruling || rulingFromText(fatwaText);
    // الخط الكبير للخمسة بس — أي حكم تاني يتحول لعنوان صغير + النص
    if (rulingWord && !/^(حرام|حلال|واجب|مستحب|مكروه)$/.test(String(rulingWord).trim())) rulingWord = rulingFromText(fatwaText);
    var emptyCard = !fatwaText && !res.summary;
    if (emptyCard && (res.verdict === 'fatwa' || res.verdict === 'both')) rulingWord = rulingWord || 'وضّح';

    // 1) أول حاجة: الحكم (كلمة واحدة) أو «وضّح»
    if (rulingWord) html += '<div class="ruling">' + esc(rulingWord) + '</div>';

    // منع التكرار: مفيش جملة تظهر مرتين في نفس الرد
    var normT = function (s) { return String(s || '').replace(/[\s\.،,؛:!؟?"'«»\-]+/g, ''); };
    var sumN = normT(res.summary);
    var condN = normT(res.condition);
    var showCond = !!(res.condition && condN && sumN.indexOf(condN) < 0);
    var condList = (res.conds || []).filter(function (c) {
      var n = normT(c && c.c);
      if (!n) return false;
      return sumN.indexOf(n) < 0 && (!condN || condN.indexOf(n) < 0);
    });

    // 2) شروط سؤالك
    if (condList.length) {
      html += '<div class="conds"><div class="conds-h">شروط سؤالك:</div>' +
        condList.map(function (c) {
          return '<div class="cond-row ' + (c.found ? 'ok' : 'miss') + '">' +
            '<span class="mark">' + (c.found ? '✓' : '✗') + '</span>' +
            '<span class="txt">' + esc(c.c) + '</span>' +
            '<span class="note">' + (c.found ? 'مذكور في الفتوى' : 'الفتوى مابتعرّضش للنقطة دي') + '</span>' +
            '</div>';
        }).join('') + '</div>';
    }

    // 3) الخلاصة أو نص الفتوى — مرة واحدة بس، مفيش تكرار
    if (!rulingWord && (res.summary || fatwaText)) html += '<div class="conds-h">الحكم في الفتوى:</div>';
    if (res.summary) {
      html += '<div class="answer-summary"><p>' + esc(res.summary) + '</p></div>';
    }
    if (showCond) html += '<div class="cond">' + esc(res.condition) + '</div>';
    if (!res.summary) {
      if (fatwaText) {
        html += '<div class="fallback-body">' + esc(fatwaText) + '</div>';
      } else if (rulingWord === 'وضّح') {
        html += '<div class="fallback-body">مفيش فتوى مكتوبة عندي تطابق سؤالك. جرّب تصيغ السؤال بشكل تاني.</div>';
      } else if (!rulingWord) {
        html += '<div class="ruling">وضّح</div><div class="fallback-body">مفيش فتوى مكتوبة عندي تطابق سؤالك. جرّب تصيغ السؤال بشكل تاني.</div>';
      }
    }

    // زرار واضح للفيديو تحت الاقتباس مباشرة
    var vsrc = null;
    for (var vi = 0; vi < sources.length; vi++) { if (sources[vi] && sources[vi].type === 'video') { vsrc = sources[vi]; break; } }
    if (vsrc && vsrc.url) {
      html += '<a class="yt-btn" target="_blank" rel="noopener" href="' + esc(vsrc.url) + '">' +
        '<span aria-hidden="true">▶</span> شوف الفيديو على يوتيوب</a>' +
        '<p class="note">من تفريغ آلي للفيديو — قد يرد فيه خطأ، والمرجع هو التسجيل المرئي.</p>';
    }

    // 4) زرار «المصادر»: الاقتباس الحرفي واللينك ورقم الفتوى وتاريخها جواه
    if (sources.length) {
      var inner = sources.map(function (s) {
        var isTaf = s.type === 'tafsir';
        var isVid = s.type === 'video';
        var title = isVid ? 'الفتوى في فيديو — ' + (s.title || '') : (isTaf ? 'تفسير: ' + (s.title || '') : (s.title || 'فتوى'));
        var meta = isTaf
          ? 'قناة الشيخ مصطفى العدوي' + (s.timestamp_label ? ' · ' + s.timestamp_label : '')
          : (isVid ? 'من تفريغ آلي للفيديو — قد يرد فيه خطأ' : ((s.number ? 'فتوى رقم ' + s.number : '') + (s.date ? ' · ' + s.date : '')));
        var body = s.text ? esc(s.text) : esc(res.notice || 'التفريغ النصي مش متاح دلوقتي.');
        return '<div class="src-item">' +
          '<div class="src-head"><b>' + esc(title) + '</b>' + (meta ? '<span class="meta">' + esc(meta) + '</span>' : '') + '</div>' +
          (s.url ? '<a class="src-link" target="_blank" rel="noopener" href="' + esc(s.url) + '">' +
            (isTaf || isVid ? 'الفيديو على يوتيوب ↗' : 'صفحة الفتوى على موقع الشيخ ↗') + '</a>' : '') +
          (isTaf && s.site_url ? '<a class="src-link" target="_blank" rel="noopener" href="' + esc(s.site_url) + '">صفحة الفيديو على موقعه ↗</a>' : '') +
          '<div class="src-body">' + body + '</div>' +
          '</div>';
      }).join('');
      html += '<details class="srcbox"><summary>المصادر</summary><div class="inner">' + inner + '</div></details>';
    }

    if (res.alternates && res.alternates.length) {
      html += '<details class="more"><summary>مصادر قريبة (' + res.alternates.length + ')</summary><div class="inner">' +
        res.alternates.map(function (a) {
          return '<a target="_blank" rel="noopener" href="' + esc(a.url) + '">' + esc(a.title) + ' ↗</a>';
        }).join('') + '</div></details>';
    }

    if (res.notice) html += '<p class="note">' + esc(res.notice) + '</p>';

    // زرار نسخ صغير تحت الرد: بينسخ الحكم + الخلاصة + سطر الشرط بس
    var copyTxt = [rulingWord, res.summary, showCond ? res.condition : ''].filter(Boolean).join('\n');
    if (copyTxt) {
      html += '<button type="button" class="copy-btn" aria-label="نسخ الرد">' +
        '<span class="ico" aria-hidden="true">⧉</span><span class="lbl">نسخ</span></button>';
    }

    wrap.innerHTML = html;
    var cb = wrap.querySelector('.copy-btn');
    if (cb) {
      cb.addEventListener('click', function () { copyText(copyTxt, cb); });
    }
    el.chat.appendChild(wrap);
    toBottom();
  }

  /* ---------- نسخ نص الرد ---------- */
  function copyText(t, btn) {
    var lbl = btn.querySelector('.lbl');
    var flash = function () {
      btn.classList.add('done');
      lbl.textContent = 'تم النسخ';
      setTimeout(function () { btn.classList.remove('done'); lbl.textContent = 'نسخ'; }, 1000);
    };
    var fallback = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, t.length);
        document.execCommand('copy');
        document.body.removeChild(ta);
        flash();
      } catch (e) {}
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(flash).catch(fallback);
    } else {
      fallback();
    }
  }

  /* ---------- السؤال ---------- */
  var ASK_TIMEOUT = 15000;
  function askFetch(payload, ms) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, ms || ASK_TIMEOUT);
    var opt = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) };
    if (ctrl) opt.signal = ctrl.signal;
    return fetch(API, opt).then(function (r) { clearTimeout(to); return r.json(); }, function (e) { clearTimeout(to); throw e; });
  }
  function lateBox(q) {
    var d = document.createElement('div');
    d.className = 'msg-ai';
    var su = 'https://mostafaaladwy.com/?s=' + encodeURIComponent(String(q || '').slice(0, 120));
    d.innerHTML = aiHead() + '<div class="msg-soft"><b>الطلب اتأخر</b>' +
      '<p>السيرفر مش بيرد دلوقتي. جرّب تاني، أو دوّر في موقع الشيخ.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px">' +
      '<button type="button" class="retry-btn">جرّب تاني</button>' +
      '<a target="_blank" rel="noopener" href="' + esc(su) + '" style="color:#0E5A36;font-weight:700;text-decoration:none">ابحث في موقع الشيخ ↗</a></div></div>';
    var b = d.querySelector('.retry-btn');
    if (b) b.addEventListener('click', function () { if (q) ask(q); });
    el.chat.appendChild(d);
    toBottom();
    return d;
  }

  function ask(q) {
    if (state.busy) return;
    var prevCtx = state.history.slice(-4);
    state.history.push(q);
    if (state.history.length > 8) state.history = state.history.slice(-8);
    if (!state.ready) {
      // الفهرس مش شرط: المحرك بيدوّر على السيرفر. نستنى لحظة بس، وبعدين نسأل عادي
      if (state.pending) return;
      state.pending = q;
      addUser(q);
      var w = typing();
      setTimeout(function () {
        if (state.pending === q) {
          state.pending = null;
          if (w && w.parentNode) w.parentNode.removeChild(w.parentNode || w);
          ask(q);
        }
      }, 2500);
      return;
    }
    state.busy = true;
    el.go.disabled = true;
    addUser(q);
    var t = typing();

    var payload = {
      q: q,
      cid: clientId(),
      ip: '',
      fp: devicePrint(),
      ctx: prevCtx,
      fatwa: state.ready ? search(q, 30) : [],
      tafsir: state.ready ? searchTafsir(q, 4) : []
    };
    clientIp().then(function (ip) {
      payload.ip = ip || '';
      return askFetch(payload).catch(function () { return null; }).then(function (r1) {
        if (r1) return r1;
        return new Promise(function (ok) { setTimeout(ok, 2000); }).then(function () {
          return askFetch(payload).catch(function () { return { __timeout: true }; });
        });
      }).then(function (res) {
      if (t && t.parentNode) t.parentNode.removeChild(t);
      if (res && res.__timeout) return lateBox(q);
      if (!res || res.ok === false) {
        if (res && res.error === 'rate_limited') return softBox('استنى شوية', res.message || 'في طلبات كتير دلوقتي، جرب بعد دقيقة.');
        return softBox('', (res && res.message) ? res.message : 'الخدمة مشغولة دلوقتي — جرّب تاني بعد شوية.');
      }
      if (res.verdict === 'matches' && res.matches && res.matches.length) return renderMatches(res);
      if (res.verdict === 'fatwa' || res.verdict === 'tafsir' || res.verdict === 'both' || (res.sources && res.sources.length)) return renderAnswer(res);
      if (res.verdict === 'none') {
        var yt = 'https://www.youtube.com/@ftawamostafaaladwy/search?query=' + encodeURIComponent(q.slice(0, 60));
        var ytLine = '<div class="srcs"><a target="_blank" rel="noopener" href="' + esc(yt) + '">دور على القناة ↗</a></div>';
        var bks = refMatch(q, state.books, 2), vds = refMatch(q, state.videos, 2);
        var extra = '';
        if (bks.length || vds.length) {
          extra = '<div class="note" style="margin-top:10px">بس ممكن تلاقي في كلام الشيخ هنا:</div><div class="refs">' +
            bks.map(function (b) { return '<a target="_blank" rel="noopener" href="' + esc(b.u) + '">كتاب: ' + esc(b.t) + ' ↗</a>'; }).join('') +
            vds.map(function (v) { return '<a target="_blank" rel="noopener" href="' + esc(v.u) + '">فيديو: ' + esc(v.t) + ' ↗</a>'; }).join('') +
            '</div>';
        }
        var siteUrl = res.site_search || ('https://mostafaaladwy.com/?s=' + encodeURIComponent(String(q || '').slice(0, 120)));
        var siteLine = '<div class="srcs"><a target="_blank" rel="noopener" href="' + esc(siteUrl) + '">ابحث في موقع الشيخ ↗</a></div>';
        return softBox('', esc('مفيش فتوى للشيخ عن الموضوع ده.') + extra + siteLine + ytLine, true);
      }
      if (res.verdict === 'clarify') {
        var sg = res.suggestions || [];
        var body = esc(res.message || 'وضّح سؤالك أكتر؟');
        if (sg.length) {
          body += '<div class="sugg"><div class="sugg-h">مفيش فتوى عامة في الموضوع ده، بس دي فتاوى قريبة (مش إجابة على سؤالك):</div>' +
            sg.slice(0, 3).map(function (x) {
              return '<a target="_blank" rel="noopener" href="' + esc(x.url) + '">' + esc(x.t) + ' ↗</a>';
            }).join('') + '</div>';
        }
        return softBox('وضّح', body, true);
      }
      if (res.verdict === 'busy') return softBox('', res.message || 'الخدمة مشغولة دلوقتي — جرّب تاني بعد شوية.');
      if (res.verdict === 'about') {
        var url = res.contact_url || 'https://heshamman17-oss.github.io/store/contact.html';
        return softBox('', esc(res.message || 'المبرمج: هشام مصطفى.') + '<br><a href="' + esc(url) + '" target="_blank" rel="noopener">صفحة التواصل</a>', true);
      }
      if (res.verdict === 'banned') return softBox('', res.message || '');
      if (res.message) return softBox('', res.message);
      return retryBox();
    }).catch(function () {
      if (t && t.parentNode) t.parentNode.removeChild(t);
      softBox('', 'النت عندك واقع شكله كده — جرّب تاني بعد شوية.');
    }).then(function () {
      state.busy = false;
      el.go.disabled = false;
      el.q.focus();
    });
    });
  }


  /* ---------- بصمة الجهاز + الـIP (للحظر على السيرفر) ---------- */
  var _fpCache = null;
  function devicePrint() {
    if (_fpCache) return _fpCache;
    var parts = [
      navigator.userAgent || '',
      screen.width + 'x' + screen.height + 'x' + (screen.colorDepth || 0),
      (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
      (navigator.language || ''),
      (navigator.hardwareConcurrency || 0)
    ];
    try {
      var c = document.createElement('canvas');
      c.width = 120; c.height = 30;
      var x = c.getContext('2d');
      x.textBaseline = 'top'; x.font = '14px Arial';
      x.fillStyle = '#0E5A36'; x.fillRect(0, 0, 120, 30);
      x.fillStyle = '#A2854B'; x.fillText('فجر الفرقان', 4, 4);
      parts.push(c.toDataURL().slice(-90));
    } catch (e) { parts.push('nocanvas'); }
    var str = parts.join('|'), h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    _fpCache = 'f' + Math.abs(h).toString(36) + str.length.toString(36);
    return _fpCache;
  }
  var _ipPromise = null;
  function clientIp() {
    if (_ipPromise) return _ipPromise;
    var _ictrl = (typeof AbortController !== 'undefined') ? new AbortController() : null; /*__IPT__*/
    var _ito = setTimeout(function () { if (_ictrl) { try { _ictrl.abort(); } catch (e) {} } }, 4000);
    var _iopt = { cache: 'no-store' };
    if (_ictrl) _iopt.signal = _ictrl.signal;
    _ipPromise = fetch('https://api.ipify.org?format=json', _iopt)
      .then(function (r) { clearTimeout(_ito); return r.json(); }, function (e) { clearTimeout(_ito); return { ip: '' }; })
      .then(function (j) { return (j && j.ip) ? String(j.ip) : ''; })
      .catch(function () { return ''; });
    return _ipPromise;
  }

  function clientId() {
    try {
      var k = 'fajr_cid', v = localStorage.getItem(k);
      if (!v) { v = 'w' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return 'w' + Date.now().toString(36); }
  }

  /* ---------- الوضع الليلي/الفاتح ---------- */
  function paintTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    if (el.themeIcon) {
      el.themeIcon.innerHTML = t === 'dark'
        ? '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z"/>'
        : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
    }
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0C1410' : '#F9F8F4');
  }
  var cur = document.documentElement.getAttribute('data-theme') || 'light';
  paintTheme(cur);
  el.theme.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('fajr_theme', next); } catch (e) {}
    paintTheme(next);
  });

  /* ---------- قائمة ⋮ ---------- */
  function closeMenu() {
    if (!el.menu) return;
    el.menu.hidden = true;
    el.menuBtn.setAttribute('aria-expanded', 'false');
  }
  el.menuBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    var open = el.menu.hidden;
    el.menu.hidden = !open;
    el.menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.addEventListener('click', function (e) {
    if (!el.menu.hidden && !el.menu.contains(e.target) && e.target !== el.menuBtn) closeMenu();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  /* ---------- الكتابة ---------- */
  function grow() {
    el.q.style.height = 'auto';
    el.q.style.height = Math.min(132, el.q.scrollHeight) + 'px';
  }
  el.q.addEventListener('input', grow);
  el.q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      el.form.requestSubmit ? el.form.requestSubmit() : el.form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  });

  el.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = el.q.value.trim();
    if (q.length < 3) { el.q.focus(); return; }
    el.q.value = '';
    grow();
    ask(q);
  });

  el.suggest.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    ask(b.textContent.trim());
  });

  el.newChat.addEventListener('click', function () {
    if (state.busy) return;
    location.reload();
  });

  /* ---------- تشغيل ---------- */
  loadIndex().then(function (d) {
    build(d);
    return fetch('data/tafsir-index.json').then(function (r) { return r.json(); }).then(function (t) {
      state.tafsir = (t.items || []);
      loadRefs();
      if (state.pending) {
        var pq = state.pending;
        state.pending = null;
        var boxes = el.chat.querySelectorAll('.typing');
        if (boxes.length) boxes[boxes.length - 1].parentNode.removeChild(boxes[boxes.length - 1].parentNode);
        ask(pq);
      }
    });
  }).catch(function () {
    // الفهرس محلي للسرعة بس. لو فشل تحميله، الصفحة تكمل عادي والمحرك يدوّر على السيرفر
    state.ready = true;
    state.docs = state.docs || [];
    if (state.pending) {
      var pq2 = state.pending;
      state.pending = null;
      var boxes2 = el.chat.querySelectorAll('.typing');
      if (boxes2.length) boxes2[boxes2.length - 1].parentNode.removeChild(boxes2[boxes2.length - 1].parentNode);
      ask(pq2);
    }
  });
})();
