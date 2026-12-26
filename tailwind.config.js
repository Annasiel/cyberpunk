// Colours that change in dark mode point at CSS variables (RGB channels), set in styles.css for light mode
// and in dark-mode.css under html.theme-dark. Utilities in the markup therefore follow the theme by themselves.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
module.exports = {
  // dark: variants follow the site's theme switch (html.theme-dark)
  darkMode: ['selector', '.theme-dark'],
  // the pages, and the shared scripts that draw markup (portal.js, battlemap.js)
  content: ['./**/*.html', './*.js', '!./tailwind.config.js', '!./node_modules/**'],
  theme: {
    extend: {
      fontFamily: { mono: ['"Courier New"', 'Courier', 'monospace'] },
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
