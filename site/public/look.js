/* Before anything is painted: the ground, the writing and the colour somebody chose, or the address asks for. Without a wish the land lies on black. site/src/look/look.ts reads the same words, and Garden writes them. */
(function () {
  var root = document.documentElement, kept = null; try { kept = localStorage.getItem('budlum.look'); } catch (error) { /* It is only not remembered. */ }
  /* A word that says nothing is passed over, and the next one is asked. */
  function read(word) { var found = /^(light|dark|colored)(?:-(\d{1,3}))?(?:-([wkc]))?$/.exec(word || ''); return found && (!found[2] || found[2] < 360) ? found : null; }
  var said = read(new URLSearchParams(location.search).get('look')) || read(kept), own = { light: 'dark', dark: 'light', colored: 'dark' }, ink = { w: 'light', k: 'dark', c: 'colored' };
  var ground = said ? said[1] : 'dark', writing = said && ink[said[3]] && ink[said[3]] !== ground ? ink[said[3]] : own[ground]; root.dataset.ground = ground; root.dataset.ink = writing;
  if (said && said[2] && Number(said[2]) !== 96) { root.style.setProperty('--hue', String(Number(said[2]))); root.dataset.hued = ''; }
})();
