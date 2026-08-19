import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#F9FAFB',
        surface: '#FFFFFF',
        hairline: '#E5E7EB',
        ink: '#111827',
        muted: '#6B7280',
        brand: '#059669', // money is green, and money is the point of this app

        // Project status, kept in sync with lib/status.ts
        scoping: '#6B7280',
        proposed: '#3B82F6',
        active: '#10B981',
        hold: '#D97706',
        done: '#94A3B8',

        // Invoice status
        draft: '#6B7280',
        sent: '#3B82F6',
        viewed: '#8B5CF6',
        paid: '#16A34A',
        overdue: '#DC2626',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
