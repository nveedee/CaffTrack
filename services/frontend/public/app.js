'use strict';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((e) => console.error('Service Worker:', e));
}

// Android/Chrome: eigener Installieren-Button
let deferredPrompt = null;
const button = document.getElementById('install');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  button.hidden = false;
});
button.addEventListener('click', async () => {
  button.hidden = true;
  deferredPrompt.prompt();
  deferredPrompt = null;
});

// iOS/Safari kennt beforeinstallprompt nicht: Hinweis anzeigen
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (isIos && !navigator.standalone) document.getElementById('ios-hint').hidden = false;
