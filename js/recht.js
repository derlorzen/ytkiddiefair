'use strict';
fetch('api/kk/legal').then((r) => r.json()).then((d) => {
  if (d && d.imprint) document.querySelectorAll('[data-imprint]').forEach((e) => { e.textContent = d.imprint; });
}).catch(() => {});
