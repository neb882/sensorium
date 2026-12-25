// Run only by a browser that knows no JavaScript modules, which cannot start the page: all but its top goes, and a line says why (PF-05).
// So it is written in the oldest form of the language: no arrow, no `const`.
(function () {
  var status = document.getElementById('status');
  var top = document.querySelector('.top');
  document.getElementById('app').hidden = true;
  top.parentNode.insertBefore(status, top.nextSibling);
  status.textContent = 'This browser is too old for this page: it cannot run JavaScript modules. A newer one can.';
  status.setAttribute('data-state', 'failed');
}());
