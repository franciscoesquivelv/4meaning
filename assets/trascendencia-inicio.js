/* Testimonio en video de Karla y Alex: arranca solo al llegar a la sección.
   - El archivo no se descarga hasta que la sección está cerca (nada en la carga inicial).
   - En pantallas angostas o con ahorro de datos se usa la versión de 480p.
   - Intenta sonar a volumen medio. Si el navegador bloquea el sonido sin un toque previo
     (Chrome, Safari y Firefox lo hacen), arranca en silencio y muestra "Activar sonido".
   - Se pausa al salir de la vista y sigue al volver, salvo que la persona lo haya pausado.
   - Con "reducir movimiento" o ahorro de datos no arranca solo: queda con la portada y los controles. */
(function () {
  var video = document.querySelector('.film-video');
  if (!video || !('IntersectionObserver' in window)) return;
  var button = document.querySelector('.film-sound');
  var VOLUME = 0.5;
  var conn = navigator.connection || {};
  var saveData = !!conn.saveData;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = saveData || window.matchMedia('(max-width: 760px)').matches;
  var loaded = false, pausedByUser = false, pausedByScroll = false;

  function load() {
    if (loaded) return;
    loaded = true;
    video.src = small ? video.dataset.srcSmall : video.dataset.src;
    video.preload = 'auto';
    video.volume = VOLUME;
  }

  function showButton(on) { if (button) button.hidden = !on; }

  function start() {
    load();
    video.muted = false;
    video.volume = VOLUME;
    var p = video.play();
    if (p && p.catch) {
      p.then(function () { showButton(false); }).catch(function () {
        video.muted = true;
        showButton(true);
        video.play().catch(function () { showButton(false); });
      });
    }
  }

  if (button) {
    button.addEventListener('click', function () {
      video.muted = false;
      video.volume = VOLUME;
      showButton(false);
      if (video.paused) video.play();
    });
  }

  video.addEventListener('volumechange', function () { if (!video.muted) showButton(false); });
  video.addEventListener('pause', function () { if (!pausedByScroll && !video.ended) pausedByUser = true; pausedByScroll = false; });
  video.addEventListener('play', function () { pausedByUser = false; });
  video.addEventListener('ended', function () { showButton(false); });
  video.addEventListener('loadedmetadata', function () { video.volume = VOLUME; });

  // Precarga cuando falta una pantalla para llegar
  new IntersectionObserver(function (entries, obs) {
    if (entries[0].isIntersecting) { load(); obs.disconnect(); }
  }, { rootMargin: '100% 0px' }).observe(video);

  if (reduce || saveData) return;

  new IntersectionObserver(function (entries) {
    var e = entries[0];
    if (e.intersectionRatio >= 0.5) {
      if (video.paused && !video.ended && !pausedByUser) start();
    } else if (!video.paused) {
      pausedByScroll = true;
      video.pause();
    }
  }, { threshold: [0, 0.5] }).observe(video);
})();
