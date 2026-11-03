// Apply the saved color scheme before the app loads, so a dark page doesn't
// flash white. Mantine stores it under this key. A file, not inline in
// index.html: the Content-Security-Policy (vercel.json) allows only scripts
// served from the app itself.
try {
  var scheme = localStorage.getItem('mantine-color-scheme-value');
  if (scheme === 'auto') {
    scheme = matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  document.documentElement.setAttribute(
    'data-mantine-color-scheme',
    scheme === 'dark' ? 'dark' : 'light',
  );
} catch (e) {}
