/* Banner "Instalar app" de Smithers (debajo del menú, bien visible).
   - Aparece SIEMPRE en el móvil (iOS y Android) y, en escritorio, cuando el
     navegador indica que la web es instalable.
   - El botón "Instalar app":
       * Android/Chrome/Edge/escritorio: lanza la instalación nativa si el
         navegador lo ofrece; si no, muestra los pasos manuales.
       * iPhone/iPad (Safari): muestra la guía (Compartir -> Añadir a pantalla de inicio).
   - No aparece si la app ya está instalada, y se puede cerrar (no reaparece en 7 días).
   Sin scripts en línea ni estilos externos, para respetar la CSP del sitio. */
(function () {
  'use strict';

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

  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  var isMobile = isIOS || isAndroid;

  var DISMISS_KEY = 'smInstallHidden_v3';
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
  var styleEl = null, banner = null, sheet = null;

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent = [
      '.sm-banner{display:flex;align-items:center;gap:14px;background:#1A281A;color:#F0E4D2;',
      'padding:12px 18px;font-family:inherit;box-shadow:inset 0 -1px 0 rgba(240,228,210,.15);}',
      '.sm-banner .sm-ic{width:44px;height:44px;border-radius:50%;flex:0 0 auto;background:#F0E4D2;}',
      '.sm-banner .sm-txt{flex:1 1 auto;min-width:0;line-height:1.25;}',
      '.sm-banner .sm-txt strong{display:block;font-size:16px;font-weight:700;}',
      '.sm-banner .sm-txt span{display:block;font-size:13px;opacity:.85;}',
      '.sm-banner .sm-btn{flex:0 0 auto;background:#F0E4D2;color:#1A281A;border:0;cursor:pointer;',
      'font:inherit;font-weight:700;font-size:15px;padding:10px 18px;border-radius:999px;white-space:nowrap;}',
      '.sm-banner .sm-btn:hover{background:#fff;}',
      '.sm-banner .sm-x{flex:0 0 auto;background:none;border:0;color:inherit;cursor:pointer;',
      'font-size:24px;line-height:1;opacity:.7;padding:0 2px;}',
      '.sm-banner .sm-x:hover{opacity:1;}',
      '.sm-sheet{background:#F0E4D2;color:#1A281A;border-bottom:2px solid #1A281A;',
      'padding:14px 18px;font-family:inherit;font-size:14px;line-height:1.5;}',
      '.sm-sheet b{font-weight:700;}',
      '@media(max-width:560px){.sm-banner .sm-txt span{display:none;}.sm-banner{gap:10px;padding:10px 12px;}',
      '.sm-banner .sm-btn{padding:9px 14px;font-size:14px;}}',
      '.sm-hidden{display:none !important;}'
    ].join('');
    document.head.appendChild(styleEl);
  }

  function mountPoint() {
    return document.getElementById('main-content') || document.querySelector('main') || document.body;
  }

  function buildBanner() {
    injectStyles();
    banner = document.createElement('div');
    banner.className = 'sm-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Instalar la app de Smithers');

    var ic = document.createElement('img');
    ic.className = 'sm-ic'; ic.src = '/icon-192.png?v=3'; ic.alt = ''; ic.setAttribute('aria-hidden', 'true');

    var txt = document.createElement('div');
    txt.className = 'sm-txt';
    txt.innerHTML = '<strong>Instala la app de Smithers</strong>' +
                    '<span>Acceso directo desde tu móvil, como una app.</span>';

    var btn = document.createElement('button');
    btn.className = 'sm-btn'; btn.type = 'button'; btn.textContent = 'Instalar app';

    var x = document.createElement('button');
    x.className = 'sm-x'; x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '×';

    banner.appendChild(ic); banner.appendChild(txt); banner.appendChild(btn); banner.appendChild(x);

    var mp = mountPoint();
    mp.insertBefore(banner, mp.firstChild);

    x.addEventListener('click', function () { hideAll(); markDismissed(); });

    btn.addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () { deferredPrompt = null; hideAll(); });
      } else if (isIOS) {
        var shareSvg = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" ' +
          'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
          'style="vertical-align:-6px;margin:0 3px;" aria-hidden="true">' +
          '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/>' +
          '<path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>';
        toggleSheet(
          'Para instalar la app en tu iPhone:<br>' +
          '1) Pulsa el botón <b>Compartir</b> ' + shareSvg + ' (en la barra de Safari, abajo).<br>' +
          '2) Elige <b>«Añadir a pantalla de inicio»</b>.');
      } else {
        toggleSheet(
          'Para instalar la app:<br>' +
          '1) Abre el <b>menú del navegador</b> (los <b>tres puntos</b> ⋮, arriba a la derecha).<br>' +
          '2) Pulsa <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.');
      }
    });
  }

  function showBanner() {
    if (recentlyDismissed()) return;
    if (!banner) buildBanner();
    banner.classList.remove('sm-hidden');
  }
  function hideAll() {
    if (banner) banner.classList.add('sm-hidden');
    if (sheet) sheet.classList.add('sm-hidden');
  }

  function toggleSheet(html) {
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.className = 'sm-sheet';
      banner.parentNode.insertBefore(sheet, banner.nextSibling);
    }
    sheet.innerHTML = html;
    sheet.classList.toggle('sm-hidden');
  }

  // Captura el aviso del navegador (Android/escritorio) para la instalación nativa.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showBanner();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null; hideAll(); markDismissed();
  });

  // En el móvil mostramos el banner siempre (poco después de cargar).
  if (isMobile) {
    window.addEventListener('load', function () { setTimeout(showBanner, 1000); });
  }
})();
