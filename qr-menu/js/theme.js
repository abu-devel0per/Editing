/* Light / dark theme. Loaded in <head> so the page never flashes the wrong theme.
   Follows the phone's setting until the guest picks one; the choice is remembered. */
(function () {
  var KEY = 'hearthfig:theme';
  var root = document.documentElement;
  var media = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function system() { return media && media.matches ? 'dark' : 'light'; }
  function apply(t) {
    root.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#000000' : '#fbfbfd');
    var btns = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  apply(saved() || system());
  if (media) {
    var onChange = function () { if (!saved()) apply(system()); };
    media.addEventListener ? media.addEventListener('change', onChange) : media.addListener(onChange);
  }
  // keep other open tabs (and the preview phone on the landing page) in step
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(e.newValue || system()); });
  window.Theme = {
    get: function () { return root.getAttribute('data-theme'); },
    set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); },
    toggle: function () { this.set(this.get() === 'dark' ? 'light' : 'dark'); }
  };
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-theme-toggle]')) window.Theme.toggle();
  });
  document.addEventListener('DOMContentLoaded', function () { apply(root.getAttribute('data-theme')); });
})();
