/* Before anything is painted: the ground somebody chose, or the address asks for. Without a wish the land lies on black. site/src/look/look.ts writes the same words. */
(function () {
  var root = document.documentElement, kept = null; try { kept = localStorage.getItem('budlum.look'); } catch (error) { /* It is only not remembered. */ }
  /* A word that says nothing is passed over, and the next one is asked. */
  function read(word) { var found = /^(light|dark|colored)(?:-(\d{1,3}))?(?:-[wkc])?$/.exec(word || ''); return found && (!found[2] || found[2] < 360) ? found : null; }
  var said = read(new URLSearchParams(location.search).get('look')) || read(kept); root.dataset.ground = said ? said[1] : 'dark';
  if (said && said[1] === 'colored' && said[2]) root.style.setProperty('--hue', String(Number(said[2])));
})();
