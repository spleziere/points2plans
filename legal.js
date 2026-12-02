/* Sprache der Rechtsseiten: ?lang=… oder die zuletzt auf der Startseite gewählte Sprache. */
(function(){
  var langs = ['de','en','es'], root = document.documentElement, l = new URLSearchParams(location.search).get('lang');
  if (langs.indexOf(l) < 0) { try { l = localStorage.getItem('p2p-lang'); } catch (e) {} }
  if (langs.indexOf(l) < 0) l = (navigator.language || 'de').slice(0,2).toLowerCase();
  if (langs.indexOf(l) < 0) l = 'de';
  var titles = JSON.parse(root.getAttribute('data-titles') || '{}');
  function set(x){
    root.lang = x; if (titles[x]) document.title = titles[x] + ' · points2plans';
    document.querySelectorAll('.langs button').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.lang === x)); });
    try { localStorage.setItem('p2p-lang', x); } catch (e) {}
  }
  document.querySelectorAll('.langs button').forEach(function(b){ b.addEventListener('click', function(){ set(b.dataset.lang); }); });
  set(l);
})();
