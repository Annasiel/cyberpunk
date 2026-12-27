// Colours that change in dark mode point at CSS variables (RGB channels), set in css/styles.css for light mode
// and in css/dark-mode.css under html.theme-dark. Utilities in the markup therefore follow the theme by themselves.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
module.exports = {
  // dark: variants follow the site's theme switch (html.theme-dark)
  darkMode: ['selector', '.theme-dark'],
  // the pages, and the shared scripts that draw markup (js/portal.js, js/battlemap.js)
  content: ['./**/*.html', './js/*.js', '!./node_modules/**'],
  theme: {
    extend: {
      fontFamily: { mono: ['"Courier New"', 'Courier', 'monospace'] },
      // the dice on a ROLLS ticket: tumbling, landing, the result stamping in, Luck tipping a roll over
      keyframes: {
        'die-tumble': { '0%, 100%': { transform: 'rotate(-14deg) scale(.9)' }, '50%': { transform: 'rotate(12deg) scale(1.05)' } },
        'die-land': { '0%': { transform: 'scale(1.4)' }, '60%': { transform: 'scale(.92)' }, '100%': { transform: 'scale(1)' } },
        'die-stamp': { '0%': { transform: 'scale(1.9)', opacity: '0' }, '70%': { transform: 'scale(.94)', opacity: '1' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        'die-rise': { '0%': { transform: 'translateY(10px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        'luck-pass': { '0%': { backgroundColor: 'rgb(var(--c-tint))', boxShadow: 'inset 0 0 0 2px #b20000' }, '100%': { backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 0 #b20000' } }
      },
      animation: {
        'die-tumble': 'die-tumble 180ms linear infinite', 'die-land': 'die-land 280ms ease-out', 'die-stamp': 'die-stamp 320ms ease-out',
        'die-rise': 'die-rise 260ms ease-out', 'luck-pass': 'luck-pass 900ms ease-out'
      },
      colors: {
        netred: {
          crimson: '#b20000', crimsonDark: '#8a0000', ember: '#6e0000', shared: '#15803d', sharedDark: '#0f5f2c', backdrop: '#333333', gridBg: '#dfe3e8',
          gridLine: 'rgba(178, 0, 0, 0.05)', panel: '#ffffff', subpanel: '#f6f6f6',
          ink: '#000000', muted: '#444444', border: '#111111', blush: '#ffcccc'
        }
      },
      textColor: {
        black: v('ink'),
        netred: { ink: v('ink'), muted: v('muted'), crimson: v('red-text'), green: v('green-text') }
      },
      backgroundColor: {
        white: v('panel'),
        gray: { 200: v('gray-200-bg') },
        netred: { subpanel: v('sub'), tint: v('tint'), border: v('bar') }
      },
      borderColor: {
        gray: { 200: v('gray-200'), 300: v('gray-300'), 400: v('gray-400') },
        netred: { border: v('line') }
      }
    }
  }
};
