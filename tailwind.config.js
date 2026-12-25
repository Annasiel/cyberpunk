module.exports = {
  content: ['./**/*.html', '!./node_modules/**'],
  theme: {
    extend: {
      fontFamily: { mono: ['"Courier New"', 'Courier', 'monospace'] },
      colors: {
        netred: {
          crimson: '#b20000', crimsonDark: '#8a0000', backdrop: '#333333', gridBg: '#dfe3e8',
          gridLine: 'rgba(178, 0, 0, 0.05)', panel: '#ffffff', subpanel: '#f6f6f6',
          ink: '#000000', muted: '#444444', border: '#111111'
        }
      }
    }
  }
};
