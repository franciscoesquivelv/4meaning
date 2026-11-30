/* Testimonio en video de Karla y Alex: arranca solo y con sonido al llegar a la sección.
   - El archivo no se descarga hasta que la sección está cerca (nada en la carga inicial).
   - En pantallas angostas o con ahorro de datos se usa la versión de 480p.
   - Arranca con sonido a volumen medio y el botón ofrece "Silenciar".
   - Si el navegador no deja sonar sin un toque previo (lo deciden Chrome, Safari y Firefox),
     arranca en silencio y el botón dice "Activar sonido"; al tocarlo, el video vuelve al
     principio para que se escuche desde la primera palabra.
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
  var heardFromStart = false; // ya sonó desde el principio con audio

  function load() {
    if (loaded) return;
    loaded = true;
    video.src = small ? video.dataset.srcSmall : video.dataset.src;
    video.preload = 'auto';
    video.volume = VOLUME;
  }

  function sync() {
    if (!button) return;
    var on = !video.muted && video.volume > 0;
    button.textContent = on ? 'Silenciar' : 'Activar sonido';
    button.classList.toggle('is-on', on);
    button.hidden = video.ended || (video.paused && video.currentTime === 0);
  }

  function start() {
    load();
    video.muted = false;
    video.volume = VOLUME;
    var p = video.play();
    if (p && p.then) {
      p.then(function () {
        if (video.currentTime < 1) heardFromStart = true;
        sync();
      }).catch(function () {
        video.muted = true;
        video.play().then(sync).catch(sync);
      });
    }
  }

  if (button) {
    button.addEventListener('click', function () {
      if (video.muted || video.volume === 0) {
        video.muted = false;
        video.volume = VOLUME;
        if (!heardFromStart) { video.currentTime = 0; heardFromStart = true; }
        if (video.paused) video.play();
      } else {
        video.muted = true;
      }
      sync();
    });
  }

  video.addEventListener('volumechange', sync);
  video.addEventListener('playing', sync);
  video.addEventListener('ended', sync);
  video.addEventListener('pause', function () { if (!pausedByScroll && !video.ended) pausedByUser = true; pausedByScroll = false; });
  video.addEventListener('play', function () { pausedByUser = false; });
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
