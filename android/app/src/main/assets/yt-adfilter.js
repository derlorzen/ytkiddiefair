/* Kinderkino – Werbefilter für den eingebetteten YouTube-Player.
 * Läuft in der App im YouTube-iframe, bevor YouTubes eigener Code startet.
 * 1. Entfernt Werbe-Einträge (adPlacements, playerAds, …) aus den Player-Daten, bevor der Player sie liest.
 * 2. Falls trotzdem Werbung startet: sofort ans Ende springen bzw. „Überspringen“ drücken.
 * 3. Blendet Werbe-Einblendungen per CSS aus. */
(function () {
  'use strict';
  if (window.__kkAdFilter) return;
  window.__kkAdFilter = true;

  var AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams', 'adBreakParams', 'adParams'];

  function prune(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 4) return obj;
    for (var i = 0; i < AD_KEYS.length; i++) {
      if (Object.prototype.hasOwnProperty.call(obj, AD_KEYS[i])) {
        try { delete obj[AD_KEYS[i]]; } catch (e) { /* egal */ }
      }
    }
    if (obj.playerResponse) prune(obj.playerResponse, depth + 1);
    if (obj.embedded_player_response && typeof obj.embedded_player_response === 'object') prune(obj.embedded_player_response, depth + 1);
    if (Array.isArray(obj)) for (var j = 0; j < obj.length && j < 10; j++) prune(obj[j], depth + 1);
    return obj;
  }

  // JSON.parse
  var origParse = JSON.parse;
  JSON.parse = function () {
    var r = origParse.apply(this, arguments);
    try { prune(r, 0); } catch (e) { /* egal */ }
    return r;
  };

  // fetch(...).json()
  if (window.Response && Response.prototype.json) {
    var origJson = Response.prototype.json;
    Response.prototype.json = function () {
      return origJson.apply(this, arguments).then(function (r) {
        try { prune(r, 0); } catch (e) { /* egal */ }
        return r;
      });
    };
  }

  // Vorab eingebettete Player-Daten
  ['ytInitialPlayerResponse', 'ytInitialData'].forEach(function (name) {
    try {
      var value;
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return value; },
        set: function (v) { value = prune(v, 0); },
      });
    } catch (e) { /* egal */ }
  });

  // Werbe-Einblendungen ausblenden
  function addStyle() {
    var css = '.ytp-ad-overlay-container,.ytp-ad-overlay-slot,.ytp-ad-image-overlay,.ytp-ad-text-overlay,' +
      '.ytp-ad-module .ytp-ad-player-overlay-layout__ad-info-container,.ytp-paid-content-overlay,' +
      '.ytp-suggested-action,.ytp-featured-product,.ytp-ce-element{display:none!important}';
    var s = document.createElement('style');
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  if (document.documentElement) addStyle();
  else document.addEventListener('DOMContentLoaded', addStyle);

  // Falls doch eine Werbung läuft: ans Ende springen / überspringen
  setInterval(function () {
    var player = document.querySelector('.html5-video-player');
    if (!player) return;
    if (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) {
      var v = player.querySelector('video');
      if (v && isFinite(v.duration) && v.duration > 0 && v.currentTime < v.duration - 0.2) {
        try { v.currentTime = v.duration; } catch (e) { /* egal */ }
      }
    }
    var skip = document.querySelector('.ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-skip-ad-button');
    if (skip) { try { skip.click(); } catch (e) { /* egal */ } }
  }, 300);
})();
