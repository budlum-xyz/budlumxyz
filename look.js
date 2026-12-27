/* Before anything is painted: the ground somebody chose, or the address asks for. Without a wish the land lies on black. site/src/look/look.ts writes the same words. */
(function () {
  var root = document.documentElement, kept = null; try { kept = localStorage.getItem('budlum.look'); } catch (error) { /* It is only not remembered. */ }
  var said = /^(light|dark|colored)(?:-(\d{1,3}))?(?:-[wkc])?$/.exec(new URLSearchParams(location.search).get('look') || kept || ''); root.dataset.ground = said ? said[1] : 'dark';
  if (said && said[1] === 'colored' && said[2] && said[2] < 360) root.style.setProperty('--hue', said[2]);
})();
