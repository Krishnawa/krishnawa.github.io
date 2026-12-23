/* Read aloud: a text-to-speech player under the post title and description.
 *
 * Uses the browser's own voices (Web Speech API), so there is nothing to pay
 * for and nothing to build. It picks the most natural voice the device has
 * (Microsoft "Natural"/"Online", Google, Apple "Enhanced"/"Premium"), reads the
 * post one sentence at a time, highlights the sentence (and the word, when the
 * voice reports word positions) and skips code blocks, viewers and tables.
 *
 * Skip any part of a post by wrapping it in <div class="tts-skip">…</div>.
 * Turn the player off for one post with `read_aloud: false` in its front matter.
 * See section 13 of docs/HOW-TO-USE-THE-TOOLS.md.
 */
(function () {
  'use strict';

  var synth = window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return;

  /* Parts of a post that are not read. */
  var SKIP = [
    'pre', '.highlighter-rouge', '.code-tabs', '.code-header', '.code-source',
    '.kicanvas-frame', '.kicanvas-bar', 'kicanvas-embed', '.board-page', '.emi-sim', '.block-diagram', '.bus-animation',
    'table', 'script', 'style', 'noscript', 'template', 'svg', 'math', 'mjx-container',
    '.MathJax', '.katex', 'iframe', 'video', 'audio', 'canvas', 'button', 'select',
    'input', 'textarea', 'sup.footnote', '.footnotes', 'figcaption', 'nav', 'aside', '#toc',
    '.tts-skip', '[aria-hidden="true"]'
  ].join(',');

  /* Elements that each start a new run of text. */
  var BLOCK = 'p,li,h1,h2,h3,h4,h5,h6,dt,dd,blockquote,figcaption,summary,details,div,section,article';

  var MAX_CHUNK = 220; // Chrome's online voices can stop on long utterances
  var WPM = 165;
  var RATES = [1, 1.25, 1.5, 1.75, 0.75];
  var STORE = 'read-aloud:';

  function load(key, fallback) {
    try { var v = localStorage.getItem(STORE + key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(STORE + key, value); } catch (e) { /* private mode */ }
  }

  /* ---------- reading the post ---------- */

  function visible(el) {
    if (el.checkVisibility) return el.checkVisibility();
    return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  // Chirpy writes an image caption as _text_ right after the picture.
  function isCaption(el) {
    var em = el.closest('em');
    var prev = em && em.previousElementSibling;
    return !!(prev && (prev.matches('img, a.img-link') || prev.querySelector('img')));
  }

  // Returns [{text, nodes[], offs[]}]: one entry per block, with whitespace
  // collapsed and a map from each character back to its text node and offset.
  function collectBlocks(root) {
    var blocks = [];
    var cur = null;
    var curOwner = null;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var parent = node.parentElement;
        if (!parent || parent.closest(SKIP) || isCaption(parent)) return NodeFilter.FILTER_REJECT;
        if (!/\S/.test(node.nodeValue)) return NodeFilter.FILTER_SKIP;
        if (!visible(parent)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    var node;
    while ((node = walker.nextNode())) {
      var owner = node.parentElement.closest(BLOCK) || root;
      if (owner !== curOwner) {
        finish();
        cur = { text: '', nodes: [], offs: [] };
        curOwner = owner;
      }
      var s = node.nodeValue;
      for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        if (/\s/.test(ch)) {
          if (!cur.text.length || cur.text[cur.text.length - 1] === ' ') continue;
          ch = ' ';
        }
        cur.text += ch;
        cur.nodes.push(node);
        cur.offs.push(i);
      }
    }
    finish();
    return blocks;

    function finish() {
      if (!cur) return;
      while (cur.text.length && cur.text[cur.text.length - 1] === ' ') {
        cur.text = cur.text.slice(0, -1);
        cur.nodes.pop();
        cur.offs.pop();
      }
      // keep blocks with words in them; drop raw TeX ($$…$$, \[…\]) shown before MathJax runs
      if (/[\p{L}\p{N}]/u.test(cur.text) && !/^(\$\$|\\\[|\\\()/.test(cur.text)) blocks.push(cur);
      cur = null;
    }
  }

  function sentenceSpans(text) {
    var spans = [];
    if (window.Intl && Intl.Segmenter) {
      var seg = new Intl.Segmenter(document.documentElement.lang || 'en', { granularity: 'sentence' });
      for (var it = seg.segment(text)[Symbol.iterator](), r = it.next(); !r.done; r = it.next()) {
        spans.push([r.value.index, r.value.index + r.value.segment.length]);
      }
    } else {
      var re = /[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g, m;
      while ((m = re.exec(text)) && m[0].length) spans.push([m.index, m.index + m[0].length]);
    }
    var out = [];
    spans.forEach(function (sp) { splitLong(text, sp[0], sp[1], out); });
    return out;
  }

  // Trim the span, and cut it at commas or spaces if it is too long to speak in one go.
  function splitLong(text, a, b, out) {
    while (a < b && text[a] === ' ') a++;
    while (b > a && text[b - 1] === ' ') b--;
    if (b <= a) return;
    while (b - a > MAX_CHUNK) {
      var piece = text.slice(a, a + MAX_CHUNK);
      var cut = Math.max(piece.lastIndexOf(', '), piece.lastIndexOf('; '), piece.lastIndexOf(': '));
      cut = cut > MAX_CHUNK / 3 ? cut + 1 : piece.lastIndexOf(' ');
      if (cut <= 0) cut = MAX_CHUNK;
      out.push([a, a + cut]);
      a += cut;
      while (a < b && text[a] === ' ') a++;
    }
    if (b > a) out.push([a, b]);
  }

  function buildItems(roots) {
    var items = [];
    var blocks = [];
    roots.forEach(function (root) { if (root) blocks = blocks.concat(collectBlocks(root)); });
    blocks.forEach(function (block) {
      sentenceSpans(block.text).forEach(function (sp) {
        var t = block.text.slice(sp[0], sp[1]);
        if (/[\p{L}\p{N}]/u.test(t)) items.push({ block: block, start: sp[0], end: sp[1], text: t });
      });
    });
    return items;
  }

  function makeRange(block, a, b) {
    var r = document.createRange();
    r.setStart(block.nodes[a], block.offs[a]);
    r.setEnd(block.nodes[b - 1], block.offs[b - 1] + 1);
    return r;
  }

  /* ---------- highlighting ---------- */

  var useHighlightApi = !!(window.CSS && CSS.highlights && window.Highlight);
  var overlay = null;

  function paint(sentence, word) {
    if (useHighlightApi) {
      CSS.highlights.delete('tts-sentence');
      CSS.highlights.delete('tts-word');
      if (sentence) CSS.highlights.set('tts-sentence', new Highlight(sentence));
      if (word) CSS.highlights.set('tts-word', new Highlight(word));
      return;
    }
    // Older browsers: draw boxes behind the sentence.
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'tts-overlay';
      document.body.appendChild(overlay);
    }
    overlay.textContent = '';
    if (!sentence) return;
    var rects = sentence.getClientRects();
    for (var i = 0; i < rects.length; i++) {
      var box = document.createElement('div');
      box.style.left = rects[i].left + window.scrollX + 'px';
      box.style.top = rects[i].top + window.scrollY + 'px';
      box.style.width = rects[i].width + 'px';
      box.style.height = rects[i].height + 'px';
      overlay.appendChild(box);
    }
  }

  var lastUserScroll = 0;
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastUserScroll = Date.now(); }, { passive: true });
  });

  function follow(range) {
    if (Date.now() - lastUserScroll < 5000) return; // the reader is scrolling: leave them be
    var r = range.getBoundingClientRect();
    var h = window.innerHeight;
    if (r.top < 70 || r.bottom > h - 70) {
      window.scrollTo({ top: window.scrollY + r.top - h / 3, behavior: 'smooth' });
    }
  }

  /* ---------- voices ---------- */

  var NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ/i;

  function voiceScore(v, lang) {
    var name = v.name, s = 0;
    var vl = (v.lang || '').toLowerCase().replace('_', '-');
    if (vl === lang) s += 30;
    else if (vl.split('-')[0] === lang.split('-')[0]) s += 20;
    else return -1;
    if (NOVELTY.test(name)) return -1;
    if (/natural/i.test(name)) s += 100;              // Edge: "Microsoft Aria Online (Natural)"
    else if (/online/i.test(name)) s += 90;
    if (/^google/i.test(name)) s += 80;                // Chrome: "Google US English"
    if (/premium/i.test(name)) s += 75;                // Apple
    if (/enhanced|neural/i.test(name)) s += 70;
    if (/siri/i.test(name)) s += 60;
    if (/compact|espeak|robot/i.test(name)) s -= 50;
    if (/^en-(us|gb)$/.test(vl)) s += 5;
    if (!v.localService) s += 3;
    return s;
  }

  function rankedVoices() {
    var lang = (document.documentElement.lang || 'en').toLowerCase();
    return synth.getVoices()
      .map(function (v) { return { v: v, s: voiceScore(v, lang) }; })
      .filter(function (x) { return x.s >= 0; })
      .sort(function (a, b) { return b.s - a.s; })
      .map(function (x) { return x.v; });
  }

  /* ---------- the player ---------- */

  function icon(name) {
    return '<i class="fas fa-' + name + '" aria-hidden="true"></i>';
  }

  function init() {
    var article = document.querySelector('article');
    var content = article && article.querySelector('.content');
    if (!content) return;

    var anchor = article.querySelector('header .post-desc') || article.querySelector('header h1');
    if (!anchor) return;

    // Only the post's own text: not the title, description, captions or code.
    var items = buildItems([content]);
    if (!items.length) return;

    var words = 0;
    items.forEach(function (it) { words += it.text.split(' ').length; });

    var el = document.createElement('div');
    el.className = 'tts-player';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Listen to this post');
    el.innerHTML =
      '<button type="button" class="tts-play" aria-label="Play">' + icon('play') + '</button>' +
      '<div class="tts-main">' +
        '<div class="tts-top">' +
          '<span class="tts-title">Listen to this post</span>' +
          '<span class="tts-time"></span>' +
        '</div>' +
        '<div class="tts-bar" role="slider" tabindex="0" aria-label="Position" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
          '<div class="tts-fill"></div>' +
        '</div>' +
      '</div>' +
      '<div class="tts-tools">' +
        '<button type="button" class="tts-prev" aria-label="Previous sentence">' + icon('backward-step') + '</button>' +
        '<button type="button" class="tts-next" aria-label="Next sentence">' + icon('forward-step') + '</button>' +
        '<button type="button" class="tts-rate" aria-label="Reading speed">1×</button>' +
        '<select class="tts-voice" aria-label="Voice"></select>' +
      '</div>' +
      '<p class="tts-msg" role="status" hidden></p>';

    anchor.insertAdjacentElement('afterend', el);

    var btnPlay = el.querySelector('.tts-play');
    var btnPrev = el.querySelector('.tts-prev');
    var btnNext = el.querySelector('.tts-next');
    var btnRate = el.querySelector('.tts-rate');
    var selVoice = el.querySelector('.tts-voice');
    var bar = el.querySelector('.tts-bar');
    var fill = el.querySelector('.tts-fill');
    var timeEl = el.querySelector('.tts-time');
    var msg = el.querySelector('.tts-msg');

    var index = 0;        // the sentence being read, or next to read
    var playing = false;
    var gen = 0;          // bumps on every stop, so late events from old utterances are ignored
    var current = null;
    var heard = false;    // has any sentence actually started speaking since play was pressed?
    var watchdog = 0;   // keeps the utterance alive (Chrome drops events of collected ones)
    var voices = [];
    var rate = parseFloat(load('rate', '1')) || 1;

    function fmtMinutes(n) {
      var m = Math.max(1, Math.round(n / WPM / rate));
      return m + ' min';
    }

    function wordsFrom(i) {
      var n = 0;
      for (var k = i; k < items.length; k++) n += items[k].text.split(' ').length;
      return n;
    }

    function update() {
      var pct = Math.round((index / items.length) * 100);
      fill.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(pct));
      timeEl.textContent = index === 0 && !playing ? fmtMinutes(words) : fmtMinutes(wordsFrom(index)) + ' left';
      btnRate.textContent = rate + '×';
      btnPlay.innerHTML = icon(playing ? 'pause' : 'play');
      btnPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      el.classList.toggle('is-playing', playing);
    }

    function fillVoices() {
      voices = rankedVoices();
      var saved = load('voice', '');
      selVoice.textContent = '';
      voices.forEach(function (v, i) {
        var o = document.createElement('option');
        o.value = v.voiceURI;
        o.textContent = v.name.replace(/^Microsoft\s+/, '').replace(/\s+-\s+.*$/, '');
        if (v.voiceURI === saved || (!saved && i === 0)) o.selected = true;
        selVoice.appendChild(o);
      });
      selVoice.hidden = voices.length < 2;
    }

    function chosenVoice() {
      for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === selVoice.value) return voices[i];
      return voices[0] || null;
    }

    function speak() {
      if (!playing) return;
      if (index >= items.length) { stop(true); return; }
      var item = items[index];
      var myGen = gen;
      var range = makeRange(item.block, item.start, item.end);
      paint(range, null);
      follow(range);
      update();

      var u = new SpeechSynthesisUtterance(item.text);
      var v = chosenVoice();
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = rate;
      u.onboundary = function (e) {
        if (myGen !== gen || e.name === 'sentence') return;
        var a = e.charIndex, len = e.charLength;
        if (!len) { var m = /^\S+/.exec(item.text.slice(a)); len = m ? m[0].length : 0; }
        if (!len) return;
        var b = Math.min(a + len, item.text.length);
        paint(range, makeRange(item.block, item.start + a, item.start + b));
      };
      var started = false;
      u.onstart = function () {
        if (myGen !== gen) return;
        started = true;
        heard = true;
        clearTimeout(watchdog);
        say('');
      };
      u.onend = function () {
        if (myGen !== gen) return;
        clearTimeout(watchdog);
        // Ended without ever starting, and nothing has played yet: there is no
        // working speech engine (common on Linux), so don't race through the post.
        if (!started && !heard) { fail('silent'); return; }
        index++;
        speak();
      };
      u.onerror = function (e) {
        if (myGen !== gen || e.error === 'interrupted' || e.error === 'canceled') return;
        clearTimeout(watchdog);
        if (!heard || e.error === 'not-allowed' || e.error === 'synthesis-unavailable' || e.error === 'audio-hardware') {
          fail(e.error || 'silent');
          return;
        }
        index++;
        speak();
      };
      current = u;
      clearTimeout(watchdog);
      watchdog = setTimeout(function () {
        if (myGen === gen && playing && !started) fail('silent');
      }, heard ? 12000 : 8000);
      if (synth.paused) synth.resume(); // Chrome can be stuck "paused" after sleep
      synth.speak(u);
    }

    /* ---------- when speech doesn't work ---------- */

    var isLinux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
    var isEdge = /Edg\//.test(navigator.userAgent);

    function say(html) {
      msg.innerHTML = html;
      msg.hidden = !html;
    }

    function help() {
      if (isLinux && !isEdge) {
        return 'On Linux the browser needs a speech engine: run ' +
          '<code>sudo apt install speech-dispatcher espeak-ng</code> and restart the browser. ' +
          'For natural voices, open this page in <strong>Microsoft Edge</strong>.';
      }
      if (isLinux) return 'Check that Edge can reach the internet: its natural voices are online.';
      return 'Try Microsoft Edge, Chrome or Safari.';
    }

    function fail(why) {
      stop(false);
      var text;
      if (why === 'novoices') text = 'This browser has no text-to-speech voices, so it can\'t read the post aloud.';
      else if (why === 'not-allowed') text = 'The browser blocked speech. Press play again.';
      else if (why === 'silent') text = 'The browser didn\'t start speaking. Check that the sound isn\'t muted.';
      else text = 'The browser couldn\'t speak (' + String(why).replace(/[^\w-]/g, '') + ').';
      say(text + (why === 'not-allowed' ? '' : ' ' + help()));
    }

    // Voices load in the background; give them a moment before deciding there are none.
    function whenVoices(done) {
      if (synth.getVoices().length) { done(true); return; }
      var waited = 0;
      (function poll() {
        if (synth.getVoices().length) { fillVoices(); done(true); return; }
        if ((waited += 250) >= 2000) { done(false); return; }
        setTimeout(poll, 250);
      })();
    }

    function play() {
      if (!voices.length) fillVoices();
      if (index >= items.length) index = 0;
      playing = true;
      heard = false;
      gen++;
      var myGen = gen;
      say('');
      synth.cancel();
      update();
      whenVoices(function (ok) {
        if (myGen !== gen) return;
        if (!ok) { fail('novoices'); return; }
        // Chrome can drop an utterance queued in the same tick as cancel().
        setTimeout(function () { if (myGen === gen) speak(); }, 60);
      });
    }

    // Pausing cancels speech and resumes from the start of the sentence: the
    // browsers' own pause()/resume() is unreliable with online voices and on Android.
    function stop(finished) {
      playing = false;
      clearTimeout(watchdog);
      gen++;
      synth.cancel();
      current = null;
      if (finished) { index = 0; paint(null, null); }
      update();
    }

    function jump(i) {
      index = Math.max(0, Math.min(items.length - 1, i));
      if (playing) play();
      else { paint(makeRange(items[index].block, items[index].start, items[index].end), null); update(); }
    }

    btnPlay.addEventListener('click', function () { playing ? stop(false) : play(); });
    btnPrev.addEventListener('click', function () { jump(index - 1); });
    btnNext.addEventListener('click', function () { jump(index + 1); });
    btnRate.addEventListener('click', function () {
      rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length] || 1;
      save('rate', String(rate));
      if (playing) play(); else update();
    });
    selVoice.addEventListener('change', function () {
      save('voice', selVoice.value);
      if (playing) play();
    });
    bar.addEventListener('click', function (e) {
      var r = bar.getBoundingClientRect();
      jump(Math.floor(((e.clientX - r.left) / r.width) * items.length));
    });
    bar.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { jump(index + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { jump(index - 1); e.preventDefault(); }
    });

    fillVoices();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', fillVoices);
    else synth.onvoiceschanged = fillVoices;

    // Stop talking when the reader leaves the page.
    window.addEventListener('pagehide', function () { stop(false); });
    if (!useHighlightApi) {
      window.addEventListener('resize', function () {
        if (items[index] && (playing || index)) paint(makeRange(items[index].block, items[index].start, items[index].end), null);
      });
    }

    synth.cancel(); // clear speech left over from a previous page
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
