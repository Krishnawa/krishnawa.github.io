/*
 * Code blocks in posts (see docs/code-blocks.md):
 *  - every code block gets a download button next to Chirpy's copy button
 *  - blocks wrapped in <div class="code-tabs" markdown="1"> become one box
 *    with a tab per file under the code
 * Loaded on every page by _includes/metadata-hook.html.
 */
(function () {
  'use strict';

  // file extension to use when a block has no file="..." name
  var EXT = {
    c: 'c', cpp: 'cpp', 'c++': 'cpp', arduino: 'ino', python: 'py', py: 'py',
    javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', json: 'json',
    yaml: 'yml', yml: 'yml', bash: 'sh', shell: 'sh', sh: 'sh', console: 'txt',
    html: 'html', css: 'css', scss: 'scss', markdown: 'md', md: 'md',
    rust: 'rs', go: 'go', java: 'java', csharp: 'cs', matlab: 'm',
    verilog: 'v', vhdl: 'vhd', make: 'mk', cmake: 'cmake', toml: 'toml',
    ini: 'ini', xml: 'xml', sql: 'sql', lua: 'lua', powershell: 'ps1'
  };

  function langOf(block) {
    var m = block.className.match(/language-(\S+)/);
    return m ? m[1] : 'plaintext';
  }

  function nameOf(block, i) {
    var f = block.getAttribute('file');
    if (f) return f;
    var ext = EXT[langOf(block)] || 'txt';
    return 'code' + (i ? '-' + (i + 1) : '') + '.' + ext;
  }

  function textOf(block) {
    // with line numbers Rouge puts the code in .rouge-code
    var code = block.querySelector('.rouge-code') || block.querySelector('code');
    return code ? code.textContent.replace(/\n$/, '') + '\n' : '';
  }

  function addDownload(block, i) {
    var header = block.querySelector('.code-header');
    if (!header || header.querySelector('.code-download')) return;
    var name = nameOf(block, i);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-download';
    btn.title = 'Download ' + name;
    btn.setAttribute('aria-label', 'Download ' + name);
    btn.innerHTML = '<i class="fas fa-download" aria-hidden="true"></i>';
    btn.addEventListener('click', function () {
      var url = URL.createObjectURL(new Blob([textOf(block)], { type: 'text/plain' }));
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    header.insertBefore(btn, header.querySelector('button'));
  }

  function makeTabs(box) {
    var blocks = Array.prototype.filter.call(box.children, function (el) {
      return /\blanguage-/.test(el.className) && el.querySelector('.highlight');
    });
    if (blocks.length < 2) return;
    box.classList.add('has-tabs');

    var bar = document.createElement('div');
    bar.className = 'code-file-tabs';
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'Files');
    box.appendChild(bar);

    var tabs = blocks.map(function (block, i) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'code-file-tab';
      t.setAttribute('role', 'tab');
      t.innerHTML = '<i class="far fa-file-code" aria-hidden="true"></i> ';
      t.appendChild(document.createTextNode(nameOf(block, i)));
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (j === null) return;
        e.preventDefault();
        show((j + blocks.length) % blocks.length, true);
      });
      bar.appendChild(t);
      return t;
    });

    function show(n, focus) {
      blocks.forEach(function (b, i) { b.classList.toggle('is-active', i === n); });
      tabs.forEach(function (t, i) {
        t.setAttribute('aria-selected', i === n ? 'true' : 'false');
        t.tabIndex = i === n ? 0 : -1;
      });
      if (focus) tabs[n].focus();
    }
    show(0);
  }

  function init() {
    document.querySelectorAll('.code-tabs').forEach(function (box) {
      Array.prototype.forEach.call(box.querySelectorAll('div[class*="language-"]'), addDownload);
      makeTabs(box);
    });
    document.querySelectorAll('div.highlighter-rouge').forEach(function (b) { addDownload(b, 0); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
