/*
 * Code blocks from _includes/code.html: a download button in each block's
 * header, and the file tabs under the code when a folder has more than one file.
 * The include can be used many times on a page, so this runs once.
 */
(function () {
  'use strict';
  if (window.__codeFilesReady) return;
  window.__codeFilesReady = true;

  function addDownload(file) {
    // Chirpy draws the header (file name + copy button) when the page loads
    var header = file.querySelector('.code-header');
    if (!header || header.querySelector('.code-download')) return;
    var a = document.createElement('a');
    a.className = 'code-download';
    a.href = file.dataset.url;
    a.setAttribute('download', file.dataset.name);
    a.setAttribute('aria-label', 'Download ' + file.dataset.name);
    a.title = 'Download ' + file.dataset.name;
    a.innerHTML = '<i class="fas fa-download" aria-hidden="true"></i>';
    var copy = header.querySelector('button');
    header.insertBefore(a, copy);
  }

  function setup(box) {
    var files = Array.prototype.slice.call(box.querySelectorAll('.code-file'));
    files.forEach(addDownload);

    var tabs = Array.prototype.slice.call(box.querySelectorAll('.code-file-tab'));
    if (!tabs.length) return;

    function show(name, focus) {
      files.forEach(function (f) {
        f.classList.toggle('is-active', f.dataset.name === name);
      });
      tabs.forEach(function (t) {
        var on = t.dataset.name === name;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
        if (on) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }

    tabs.forEach(function (t, i) {
      t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
      t.addEventListener('click', function () { show(t.dataset.name); });
      t.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (j === null) return;
        e.preventDefault();
        show(tabs[(j + tabs.length) % tabs.length].dataset.name, true);
      });
    });
  }

  function init() {
    document.querySelectorAll('.code-files').forEach(setup);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
