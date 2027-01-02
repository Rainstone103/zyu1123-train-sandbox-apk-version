/*
 * What the Android shell does for the page: the folder of layouts, the system's "save as" and "open"
 * dialogs, and the clipboard. In a browser, or on a computer, there is no AndroidBridge, so this does nothing.
 */
(function () {
  'use strict';
  var A = window.AndroidBridge;
  if (!A) return;

  // Browser storage used to live inside WebView. This transition version reads old entries but writes
  // the whole store into Android/data via the native bridge.
  if (typeof A.storageRead === 'function' && typeof A.storageWrite === 'function') {
    try {
      var data = null;
      var stored = A.storageRead();
      if (stored) {
        try {
          var parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
        } catch (e) {
          data = null;
        }
      }
      var legacy = window.localStorage;
      if (data === null) {
        data = {};
        try {
          if (legacy) {
            for (var i = 0; i < legacy.length; i++) {
              var key = legacy.key(i);
              if (key !== null) data[key] = legacy.getItem(key);
            }
          }
        } catch (e) {
          /* nothing to bring over */
        }
        A.storageWrite(JSON.stringify(data));
      }
      var save = function () {
        try {
          A.storageWrite(JSON.stringify(data));
        } catch (e) {
          /* storage is full or the bridge is gone */
        }
      };
      var getItem = function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      };
      var setItem = function (key, value) {
        data[String(key)] = String(value);
        save();
      };
      var removeItem = function (key) {
        delete data[String(key)];
        save();
      };
      var clear = function () {
        data = {};
        save();
      };
      var keyAt = function (index) {
        var keys = Object.keys(data);
        return index >= 0 && index < keys.length ? keys[index] : null;
      };
      var store = {
        getItem: getItem,
        setItem: setItem,
        removeItem: removeItem,
        clear: clear,
        key: keyAt,
        get length() {
          return Object.keys(data).length;
        },
      };
      var installed = false;
      try {
        Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { return store; } });
        installed = true;
      } catch (e) {
        /* try the Storage prototype instead */
      }
      if (!installed && window.Storage && window.Storage.prototype) {
        try {
          var proto = window.Storage.prototype;
          proto.getItem = getItem;
          proto.setItem = setItem;
          proto.removeItem = removeItem;
          proto.clear = clear;
          proto.key = keyAt;
          Object.defineProperty(proto, 'length', { configurable: true, get: function () { return Object.keys(data).length; } });
          installed = true;
        } catch (e) {
          /* fall back to the browser's own storage */
        }
      }
    } catch (e) {
      /* keep the browser's own storage if anything went wrong */
    }
  }

  var folder = {
    read: function () {
      return new Promise(function (resolve) {
        try {
          resolve(JSON.parse(A.readFolder()));
        } catch (e) {
          resolve({ path: '', shut: true, files: [] });
        }
      });
    },
    write: function (name, text, old) {
      try {
        return A.writeLayout(String(name), String(text), old == null ? '' : String(old));
      } catch (e) {
        return null;
      }
    },
    remove: function (name) {
      try {
        return !!A.removeLayout(String(name));
      } catch (e) {
        return false;
      }
    },
    move: function () {
      return new Promise(function (resolve) {
        window.__androidMoveResolve = function (moved) {
          window.__androidMoveResolve = null;
          resolve(moved);
        };
        try {
          A.moveFolder();
        } catch (e) {
          window.__androidMoveResolve = null;
          resolve({ trouble: '打不开文件选择器' });
        }
      });
    },
    show: function () {
      try {
        A.showFolder();
      } catch (e) {
        /* nothing to show */
      }
    },
  };

  try {
    Object.defineProperty(window, 'layoutFolder', { value: folder, writable: false, configurable: false });
  } catch (e) {
    window.layoutFolder = folder;
  }

  // The system clipboard works without the page having to be in focus.
  try {
    var copy = function (text) {
      try {
        return !!A.clipboard(String(text));
      } catch (e) {
        return false;
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      var original = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = function (text) {
        return copy(text) ? Promise.resolve() : original(text);
      };
    } else {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: function (text) {
            return copy(text) ? Promise.resolve() : Promise.reject(new Error('clipboard'));
          },
        },
      });
    }
  } catch (e) {
    /* the browser clipboard is still there */
  }

  // The top bar and other panels keep clear of display cutouts, while the scene runs under them.
  if (A.safeArea) {
    window.__applySafeArea = function (data) {
      if (!data || !data.width) return;
      var scale = window.innerWidth / data.width;
      var root = document.documentElement.style;
      root.setProperty('--safe-left', Math.round(data.left * scale) + 'px');
      root.setProperty('--safe-top', Math.round(data.top * scale) + 'px');
      root.setProperty('--safe-right', Math.round(data.right * scale) + 'px');
      root.setProperty('--safe-bottom', Math.round(data.bottom * scale) + 'px');
    };
    var apply = function () {
      try {
        A.safeArea();
      } catch (e) {
        /* the browser fallback stays */
      }
    };
    apply();
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    window.setTimeout(apply, 500);
    window.setTimeout(apply, 1500);
  }
})();
