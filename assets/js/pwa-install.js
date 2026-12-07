/* Botón "Instalar app" de Smithers.
   - Android/Chrome/Edge (y escritorio): captura el evento del navegador y lanza
     la instalación nativa al pulsar el botón.
   - iPhone/iPad (Safari): Apple no permite instalación automática, así que el
     botón muestra una miniguía (Compartir -> Añadir a pantalla de inicio).
   - No aparece si la app ya está instalada, y se puede cerrar (no reaparece en 7 días).
   Sin scripts en línea ni estilos externos, para respetar la CSP del sitio. */
(function () {
  'use strict';

  // Registrar el service worker (habilita la instalación y el uso offline básico).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
           window.navigator.standalone === true;
  }
  if (isStandalone()) return; // ya instalada

  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  var DISMISS_KEY = 'pwaInstallDismissed';
  function recentlyDismissed() {
    try {
      var t = localStorage.getItem(DISMISS_KEY);
      return t && (Date.now() - parseInt(t, 10)) < 7 * 24 * 3600 * 1000;
    } catch (e) { return false; }
  }
  function markDismissed() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
  }

  var deferredPrompt = null;
  var styleEl = null, bar = null, iosSheet = null;

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent = [
      '.sm-install{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:2147483000;',
      'display:flex;align-items:center;gap:6px;background:#1A281A;color:#F0E4D2;font-family:inherit;',
      'font-size:15px;font-weight:600;padding:10px 10px 10px 16px;border-radius:999px;',
      'box-shadow:0 6px 24px rgba(0,0,0,.28);max-width:calc(100vw - 24px);}',
      '.sm-install button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;}',
      '.sm-install .sm-cta{display:flex;align-items:center;gap:8px;padding:2px 4px;}',
      '.sm-install .sm-close{font-size:22px;line-height:1;opacity:.7;padding:0 8px;}',
      '.sm-ios{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:2147483000;',
      'background:#F0E4D2;color:#1A281A;border:2px solid #1A281A;border-radius:14px;padding:16px 16px 14px;',
      'max-width:calc(100vw - 24px);width:320px;font-family:inherit;font-size:14px;line-height:1.45;',
      'box-shadow:0 6px 24px rgba(0,0,0,.28);}',
      '.sm-ios b{font-weight:700;}',
      '.sm-ios .sm-ios-close{position:absolute;top:4px;right:12px;font-size:22px;cursor:pointer;opacity:.6;}',
      '.sm-hidden{display:none !important;}'
    ].join('');
    document.head.appendChild(styleEl);
  }

  function buildBar() {
    injectStyles();
    bar = document.createElement('div');
    bar.className = 'sm-install';

    var cta = document.createElement('button');
    cta.className = 'sm-cta';
    cta.type = 'button';
    cta.innerHTML = '<span aria-hidden="true">📲</span><span>Instalar app</span>';

    var close = document.createElement('button');
    close.className = 'sm-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar');
    close.textContent = '×';

    bar.appendChild(cta);
    bar.appendChild(close);
    document.body.appendChild(bar);

    close.addEventListener('click', function () {
      hideBar();
      markDismissed();
    });

    cta.addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          deferredPrompt = null;
          hideBar();
        });
      } else if (isIOS) {
        toggleIosSheet();
      }
    });
  }

  function showBar() {
    if (recentlyDismissed()) return;
    if (!bar) buildBar();
    bar.classList.remove('sm-hidden');
  }
  function hideBar() {
    if (bar) bar.classList.add('sm-hidden');
    if (iosSheet) iosSheet.classList.add('sm-hidden');
  }

  function toggleIosSheet() {
    if (!iosSheet) {
      iosSheet = document.createElement('div');
      iosSheet.className = 'sm-ios';
      iosSheet.innerHTML =
        '<span class="sm-ios-close" role="button" aria-label="Cerrar">×</span>' +
        'Para instalar la app en tu iPhone:<br>' +
        '1) Pulsa <b>Compartir</b> (el icono con la flecha hacia arriba, en la barra de Safari).<br>' +
        '2) Elige <b>«Añadir a pantalla de inicio»</b>.';
      document.body.appendChild(iosSheet);
      iosSheet.querySelector('.sm-ios-close').addEventListener('click', function () {
        iosSheet.classList.add('sm-hidden');
      });
    }
    iosSheet.classList.toggle('sm-hidden');
  }

  // Android/escritorio: el navegador avisa cuando es instalable.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showBar();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideBar();
    markDismissed();
  });

  // iPhone/iPad: no hay aviso del navegador; mostramos el botón tras un momento.
  if (isIOS) {
    window.addEventListener('load', function () {
      setTimeout(showBar, 1500);
    });
  }
})();
