/* Swaps the picture for the 3D viewer when the reader asks for it.
   See _includes/front-3d.html. */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest('.front-3d-open');
    if (!button) {
      return;
    }
    var frame = document.createElement('iframe');
    frame.src = button.getAttribute('data-src');
    frame.title = '3D view of the Dakar-style front. Drag to turn, tap a part to see its name and size.';
    button.parentNode.replaceChildren(frame);
    frame.focus();
  });
})();
