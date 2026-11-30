/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#0B0F14',
          800: '#141B23',
          700: '#1F2937',
          600: '#374151',
          500: '#4B5563',
          400: '#6B7280',
          300: '#9CA3AF',
        },
        canvas: {
          DEFAULT: '#F7F8FA',
          raised: '#FFFFFF',
          sunken: '#F1F3F7',
        },
        critical: { DEFAULT: '#EF4444', soft: '#FEF2F2', ring: '#FECACA', deep: '#B91C1C' },
        warn: { DEFAULT: '#F59E0B', soft: '#FFFBEB', ring: '#FDE68A', deep: '#92400E' },
        safe: { DEFAULT: '#10B981', soft: '#ECFDF5', ring: '#A7F3D0', deep: '#047857' },
        telemetry: { DEFAULT: '#2563EB', soft: '#EFF6FF', ring: '#BFDBFE', deep: '#1E40AF' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px rgba(15, 23, 42, 0.03), 0 12px 32px -24px rgba(15, 23, 42, 0.25)',
        lift: '0 2px 6px rgba(15, 23, 42, 0.05), 0 24px 56px -32px rgba(15, 23, 42, 0.35)',
      },
      keyframes: {
        sweep: { to: { transform: 'rotate(360deg)' } },
        pulseRing: {
          '0%': { transform: 'scale(0.6)', opacity: '0.75' },
          '80%, 100%': { transform: 'scale(2.1)', opacity: '0' },
        },
        blink: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.25' } },
        ticker: { from: { backgroundPosition: '0 0' }, to: { backgroundPosition: '32px 0' } },
        rise: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        dash: { to: { strokeDashoffset: '-24' } },
      },
      animation: {
        sweep: 'sweep 6s linear infinite',
        pulseRing: 'pulseRing 2.4s cubic-bezier(0.2, 0.6, 0.4, 1) infinite',
        blink: 'blink 1.4s steps(2, end) infinite',
        ticker: 'ticker 0.9s linear infinite',
        rise: 'rise 0.28s ease-out both',
        dash: 'dash 1s linear infinite',
      },
    },
  },
  plugins: [],
}
