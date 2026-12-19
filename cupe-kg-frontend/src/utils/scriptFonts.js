// Loads the Noto font family for a language's script on demand and makes it
// part of the --font-display / --font-body stacks via --font-script-serif / --font-script-sans.

const SCRIPT_FONTS = {
  hi: 'Devanagari',
  mr: 'Devanagari',
  bn: 'Bengali',
  ta: 'Tamil',
  te: 'Telugu',
  gu: 'Gujarati',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Gurmukhi',
};

const loaded = new Set();

export function loadScriptFont(lang) {
  const code = (lang || 'en').split('-')[0];
  const script = SCRIPT_FONTS[code];
  const root = document.documentElement;

  if (!script) {
    root.style.setProperty('--font-script-serif', ' ');
    root.style.setProperty('--font-script-sans', ' ');
    return;
  }

  if (!loaded.has(script)) {
    const family = (name) => `family=${name.replace(/ /g, '+')}:wght@400;500;600;700`;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${family(`Noto Serif ${script}`)}&${family(`Noto Sans ${script}`)}&display=swap`;
    document.head.appendChild(link);
    loaded.add(script);
  }

  root.style.setProperty('--font-script-serif', `'Noto Serif ${script}',`);
  root.style.setProperty('--font-script-sans', `'Noto Sans ${script}',`);
}
