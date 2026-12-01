/**
 * Bridge bootstrap — injected by the shell on every onPageFinished.
 * Defines window.imuslimShell EXACTLY matching the InjectedShell contract in
 * src/lib/bridge/shell-bridge.ts. Native primitives come from the
 * addJavascriptInterface object (window.__imuslimNative); addJavascriptInterface
 * cannot call JS synchronously, so callbacks (onUrlChange, _clipResult) are
 * registered here and pushed by the native side.
 * ENGINE-ARCHITECTURE.md §2/§4.
 */
(function () {
  'use strict';
  if (window.imuslimShell) return;
  var Native = window.__imuslimNative;
  if (!Native) return;

  var urlListeners = [];
  var pendingClips = {};
  var clipSeq = 0;

  /** Native pushes URL changes here (MainActivity.doUpdateVisitedHistory). */
  window.__shellUrlChanged = function (url) {
    var u = String(url == null ? '' : url);
    for (var i = 0; i < urlListeners.length; i++) {
      try { urlListeners[i](u); } catch (e) { /* a broken listener must not break the shell */ }
    }
  };

  window.imuslimShell = {
    shellName: 'android',
    navigate: function (url) { Native.navigate(String(url == null ? '' : url)); },
    canGoBack: function () { return Native.canGoBack() === true; },
    canGoForward: function () { return Native.canGoForward() === true; },
    goBack: function () { Native.goBack(); },
    goForward: function () { Native.goForward(); },
    reload: function () { Native.reload(); },
    onUrlChange: function (cb) {
      if (typeof cb !== 'function') return function () {};
      urlListeners.push(cb);
      return function () {
        var idx = urlListeners.indexOf(cb);
        if (idx >= 0) urlListeners.splice(idx, 1);
      };
    },
    requestPermission: function (kind, reason) {
      // The native call blocks the bridge thread (latch) until the OS dialog
      // resolves or the 10 s cap hits, then returns 'granted'|'denied'.
      return new Promise(function (resolve) {
        try {
          resolve(String(Native.requestPermission(String(kind || ''), String(reason || ''))));
        } catch (e) {
          resolve('denied');
        }
      });
    },
    openExternal: function (url) { Native.openExternal(String(url == null ? '' : url)); },
    clipPage: function () {
      return new Promise(function (resolve) {
        var cbId = 'clip' + (++clipSeq) + '_' + Date.now();
        pendingClips[cbId] = resolve;
        Native.clipPage(cbId);
      });
    },
    /** Native answers clipPage here with the JSON payload (object or JSON string). */
    _clipResult: function (cbId, json) {
      var resolve = pendingClips[cbId];
      if (!resolve) return;
      delete pendingClips[cbId];
      try {
        var clip = typeof json === 'string' ? JSON.parse(json) : json;
        resolve(clip && typeof clip === 'object' ? clip : null);
      } catch (e) {
        resolve(null);
      }
    },
    notify: function (title, body) {
      return new Promise(function (resolve) {
        try {
          resolve(Native.notify(String(title || ''), String(body || '')) === true);
        } catch (e) {
          resolve(false);
        }
      });
    }
  };
})();
