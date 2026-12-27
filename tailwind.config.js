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
        'luck-pass': { '0%': { backgroundColor: 'rgb(var(--c-tint))', boxShadow: 'inset 0 0 0 2px #b20000' }, '100%': { backgroundColor: 'transparent', boxShadow: 'inset 0 0 0 0 #b20000' } },
        // Night City Tarot: the three 6s glow, the card rises face down, flips with a glitch and a scan line, then drops into the ticket
        'tarot-six': { '0%, 100%': { boxShadow: '0 0 0 0 rgba(178,0,0,0)' }, '50%': { boxShadow: '0 0 0 4px rgba(178,0,0,.45), 0 0 14px 2px rgba(255,40,40,.7)' } },
        'tarot-rise': { '0%': { transform: 'translateY(140px) scale(.55) rotate(-8deg)', opacity: '0' }, '60%': { opacity: '1' }, '100%': { transform: 'translateY(0) scale(1) rotate(0)', opacity: '1' } },
        'tarot-flip-out': { '0%': { transform: 'rotateY(0)' }, '100%': { transform: 'rotateY(90deg)' } },
        'tarot-flip-in': { '0%': { transform: 'rotateY(-90deg)' }, '100%': { transform: 'rotateY(0)' } },
        'tarot-glitch': { '0%, 100%': { clipPath: 'inset(0 0 0 0)', transform: 'translateX(0)' }, '20%': { clipPath: 'inset(12% 0 64% 0)', transform: 'translateX(-6px)' }, '40%': { clipPath: 'inset(58% 0 18% 0)', transform: 'translateX(5px)' },
          '60%': { clipPath: 'inset(30% 0 44% 0)', transform: 'translateX(-3px)' }, '80%': { clipPath: 'inset(80% 0 4% 0)', transform: 'translateX(4px)' } },
        'tarot-scan': { '0%': { top: '-20%' }, '100%': { top: '120%' } },
        'tarot-settle': { '0%': { transform: 'translateY(0) scale(1)', opacity: '1' }, '100%': { transform: 'translateY(40px) scale(.3)', opacity: '0' } },
        'tarot-fade': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        // the map's HUD attack animations: lock-on brackets, vectors drawing out, packets along them, readout tags
        'fx-draw': { '0%': { strokeDashoffset: 'var(--len)', opacity: '1' }, '100%': { strokeDashoffset: '0', opacity: '1' } },
        'fx-inout': { '0%': { opacity: '0' }, '15%': { opacity: '1' }, '75%': { opacity: '1' }, '100%': { opacity: '0' } },
        'fx-lock': { '0%': { opacity: '0', transform: 'scale(2.2)' }, '40%': { opacity: '1', transform: 'scale(1)' }, '80%': { opacity: '1' }, '100%': { opacity: '0', transform: 'scale(1)' } },
        'fx-pulse': { '0%': { offsetDistance: '0%', opacity: '1' }, '100%': { offsetDistance: '100%', opacity: '1' } },
        'fx-tag': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '20%': { opacity: '1', transform: 'translateY(0)' }, '80%': { opacity: '1', transform: 'translateY(-4px)' }, '100%': { opacity: '0', transform: 'translateY(-8px)' } },
        'fx-ring': { '0%': { opacity: '1', transform: 'scale(.15)' }, '70%': { opacity: '.9' }, '100%': { opacity: '0', transform: 'scale(1)' } },
        'fx-jit': { '0%, 100%': { opacity: '1', transform: 'translate(0,0)' }, '20%': { transform: 'translate(-4px,1px)' }, '40%': { transform: 'translate(3px,-1px)' }, '60%': { transform: 'translate(-2px,0)' }, '80%': { opacity: '1', transform: 'translate(2px,1px)' } }
      },
      animation: {
        'die-tumble': 'die-tumble 180ms linear infinite', 'die-land': 'die-land 280ms ease-out', 'die-stamp': 'die-stamp 320ms ease-out',
        'die-rise': 'die-rise 260ms ease-out', 'luck-pass': 'luck-pass 900ms ease-out',
        'tarot-six': 'tarot-six 450ms ease-in-out infinite', 'tarot-rise': 'tarot-rise 650ms cubic-bezier(.2,.8,.3,1) forwards', 'tarot-flip-out': 'tarot-flip-out 350ms cubic-bezier(.5,0,1,1) forwards', 'tarot-flip-in': 'tarot-flip-in 350ms cubic-bezier(0,0,.3,1) forwards',
        'tarot-glitch': 'tarot-glitch 420ms steps(1) 2', 'tarot-scan': 'tarot-scan 900ms linear forwards', 'tarot-settle': 'tarot-settle 400ms ease-in forwards', 'tarot-fade': 'tarot-fade 250ms ease-out',
        // timing comes from each element (--t how long, --d when, counted from the attack: negative once it's under way)
        'fx-draw': 'fx-draw var(--t,180ms) linear var(--d,0ms) forwards', 'fx-inout': 'fx-inout var(--t,800ms) linear var(--d,0ms) forwards',
        'fx-lock': 'fx-lock var(--t,700ms) cubic-bezier(.2,.8,.3,1) var(--d,0ms) forwards', 'fx-pulse': 'fx-pulse var(--t,160ms) var(--e,linear) var(--d,0ms) forwards',
        'fx-tag': 'fx-tag var(--t,1000ms) linear var(--d,0ms) forwards', 'fx-ring': 'fx-ring var(--t,600ms) cubic-bezier(.2,.8,.3,1) var(--d,0ms) forwards',
        'fx-jit': 'fx-jit var(--t,220ms) steps(1) var(--d,0ms) forwards'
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
