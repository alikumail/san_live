/**
 * "Direct" player: the web view opens YouTube's own embed page (youtube.com/embed/<id>)
 * instead of our GitHub page with YouTube in a frame. Because YouTube's page is then the
 * web view's main page, the app can run a script inside it. That script:
 *
 *  1. Runs Ghostery's YouTube rules (src/player/ghosteryRules.ts, npm run update-adblock)
 *     and removes ad entries (adPlacements, playerAds, adSlots, …) from YouTube's video
 *     data before the player reads it, so the player has no ads to show.
 *  2. Skips any ad that still gets through: mutes it, jumps to its end and presses Skip.
 *     The app is told when an ad starts and ends, and window.sl.skipAd() lets the viewer
 *     skip one with the remote (the web view never has focus, so YouTube's own Skip
 *     button cannot be pressed).
 *  3. Reports {state: 'playing'} and {error} like youtube-player/index.html, plus
 *     {type: 'ad', showing, skippable}.
 */
import { BLOCK_ADS, GHOSTERY_RULES, YOUTUBE_PLAYER_PAGE } from '../config';
import { GHOSTERY_CSS, GHOSTERY_SCRIPT } from './ghosteryRules';

/**
 * The direct player opens our hosted page with direct=1; it forwards straight to YouTube's
 * own player page, so YouTube sees a visit from our site (needed, or YouTube says
 * "Video unavailable") and the app's script below runs inside YouTube's page.
 */
export function directPlayerUrl(pageUrl: string): string {
  return pageUrl ? `${pageUrl}&direct=1` : '';
}

const GHOSTERY = `
(function () {
  if (location.hostname.indexOf('youtube') < 0) { return; }
  ${GHOSTERY_SCRIPT}
  var css = ${JSON.stringify(GHOSTERY_CSS)};
  function addCss() {
    if (!css || document.getElementById('sl-ghostery')) { return; }
    var root = document.head || document.documentElement;
    if (!root) { return; }
    var el = document.createElement('style');
    el.id = 'sl-ghostery';
    el.textContent = css;
    root.appendChild(el);
  }
  if (document.documentElement) { addCss(); }
  document.addEventListener('DOMContentLoaded', addCss);
})();
`;

const AD_BLOCK = `
(function () {
  if (location.hostname.indexOf('youtube') < 0) { return; }
  var KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams', 'adBreakParams'];
  function prune(o) {
    try {
      if (!o || typeof o !== 'object') { return o; }
      var targets = [o, o.playerResponse, o.response];
      if (Array.isArray(o)) { targets = targets.concat(o); }
      targets.forEach(function (t) {
        if (t && typeof t === 'object') {
          KEYS.forEach(function (k) { if (k in t) { delete t[k]; } });
          if (t.playerResponse && typeof t.playerResponse === 'object') {
            KEYS.forEach(function (k) { if (k in t.playerResponse) { delete t.playerResponse[k]; } });
          }
        }
      });
    } catch (e) {}
    return o;
  }
  var parse = JSON.parse;
  JSON.parse = function () { return prune(parse.apply(this, arguments)); };
  try {
    var json = Response.prototype.json;
    Response.prototype.json = function () { return json.apply(this, arguments).then(prune); };
  } catch (e) {}
  // Ghostery's rules guard these properties themselves: do not replace their guards
  if (__GHOSTERY__) { return; }
  ['ytInitialPlayerResponse', 'playerResponse'].forEach(function (name) {
    try {
      var value;
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return value; },
        set: function (v) { value = prune(v); }
      });
    } catch (e) {}
  });
})();
`;

const BRIDGE = `
(function () {
  if (location.hostname.indexOf('youtube') < 0) { return; }
  var BLOCK_ADS = __BLOCK_ADS__;
  function send(msg) {
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); }
  }
  function mp() {
    var p = document.getElementById('movie_player');
    return p && typeof p.getPlayerState === 'function' ? p : null;
  }
  function vid() { return document.querySelector('video'); }
  function inAd() {
    var p = document.getElementById('movie_player');
    return !!(p && (p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting')));
  }
  var SKIP = '.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, ' +
    '.ytp-ad-skip-button-slot button, .ytp-ad-skip-button-container button, .videoAdUiSkipButton, ' +
    '#movie_player [class*="skip-ad"], #movie_player [class*="ad-skip"]';
  function skipButton() {
    var all = document.querySelectorAll(SKIP);
    for (var i = 0; i < all.length; i++) { if (all[i].offsetParent !== null) { return all[i]; } }
    return all[0] || null;
  }
  function press(el) {
    try {
      ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (t) {
        el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
      });
      el.click();
    } catch (e) {}
  }
  // Press Skip if YouTube shows it, otherwise jump to the end of the ad (or race through it)
  function skipAd() {
    var b = skipButton();
    if (b) { press(b); }
    var v = vid();
    if (v && inAd()) {
      v.muted = true;
      if (isFinite(v.duration) && v.duration > 0) {
        if (v.currentTime < v.duration - 0.2) { v.currentTime = v.duration - 0.1; }
      } else {
        try { v.playbackRate = 16; } catch (e) {}
      }
    }
  }

  send({ type: 'hello', url: location.pathname });
  window.sl = { player: mp, skipAd: skipAd };

  var started = false, playingSent = false, adWas = false, adSkippable = null, errorSent = false;
  function tick() {
    var p = mp();

    // YouTube shows its own error screen (not live, blocked, unavailable, …)
    var err = document.querySelector('.ytp-error');
    if (err && !errorSent && err.offsetParent !== null) {
      errorSent = true;
      var text = (document.querySelector('.ytp-error-content-wrap-reason') || err).textContent || '';
      send({ error: text.trim() || 'YouTube could not play this channel', direct: true });
      return;
    }
    if (!p) { return; }

    if (!started) {
      started = true;
      window.slYtError = function (code) {
        if (errorSent) { return; }
        errorSent = true;
        send({ error: 'YouTube error ' + code, code: code, direct: true });
      };
      try { p.addEventListener('onError', 'slYtError'); } catch (e) {}
      try { p.unMute(); p.setVolume(100); p.playVideo(); } catch (e) {}
    }

    // An ad is showing: tell the app (it offers OK = skip); with BLOCK_ADS skip it at once
    if (inAd()) {
      var canSkip = !!skipButton();
      if (!adWas || canSkip !== adSkippable) { send({ type: 'ad', showing: true, skippable: canSkip }); }
      adWas = true;
      adSkippable = canSkip;
      if (BLOCK_ADS) { skipAd(); }
      return;
    }
    if (adWas) {
      adWas = false;
      adSkippable = null;
      send({ type: 'ad', showing: false });
      var v2 = vid(); if (v2) { v2.muted = false; try { v2.playbackRate = 1; } catch (e) {} }
      try { p.unMute(); p.playVideo(); } catch (e) {}
    }

    if (!playingSent && p.getPlayerState() === 1) {
      playingSent = true;
      send({ state: 'playing' });
    }
  }
  setInterval(tick, 250);
})();
`;

const USE_GHOSTERY = BLOCK_ADS && GHOSTERY_RULES;

/** Runs inside YouTube's page before its own scripts. */
export const DIRECT_PLAYER_SCRIPT =
  (USE_GHOSTERY ? GHOSTERY : '') +
  (BLOCK_ADS ? AD_BLOCK.replace('__GHOSTERY__', USE_GHOSTERY ? 'true' : 'false') : '') +
  BRIDGE.replace('__BLOCK_ADS__', BLOCK_ADS ? 'true' : 'false') +
  '\ntrue;';
