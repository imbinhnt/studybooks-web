import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        petrol: '#124E68',
        'petrol-deep': '#113F55',
        navy: '#0B2E42',
        teal: '#176B87',
        'teal-band': '#206A8A',
        amber: '#F5A800',
        'amber-bright': '#FFBE0B',
        'amber-eyebrow': '#9A6200',
        'amber-soft': '#FFF1CC',
        'amber-deep': '#B45309',
        'mint-bg': '#E8F7EE',
        'mint-text': '#15803D',
        pagebg: '#EFF4F8',
        cardline: '#E2E8F0',
        ink: '#334155',
        muted: '#64748B',
        nav: '#1F2937',
      },
      borderRadius: { card: '18px' },
      boxShadow: { card: '0 2px 10px rgba(17,63,85,0.06)' },
      fontFamily: { sans: ["'Be Vietnam Pro'", 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};

export default config;
