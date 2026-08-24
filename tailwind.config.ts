import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'deep-navy': '#0B1426',
        'midnight': '#1A2744',
        'cosmic': '#05070F',
        'silver': '#C8D0DE',
        'starlight': '#F8F9FC',
        'gold': '#E0B860',
        'gold-light': '#F0D080',
        'gold-dark': '#C49A40',
        'nebula': '#6B7FB3',
        'nebula-light': '#8B9FD3',
      },
      borderRadius: {
        'DEFAULT': '8px',
        'sm': '6px',
        'md': '8px',
        'lg': '12px',
      },
      fontFamily: {
        'display': ['var(--font-playfair)', 'Playfair Display', 'Georgia', 'serif'],
        'body': ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        'mono': ['var(--font-mono)', 'Space Grotesk', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.8s ease-out forwards',
        'fade-up': 'fadeUp 0.8s ease-out forwards',
        'slide-in-right': 'slideInRight 0.5s ease-out forwards',
        'star-twinkle': 'twinkle 3s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'scroll-indicator': 'scrollIndicator 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(30px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(50px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.3' },
          '50%': { opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(224, 184, 96, 0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(224, 184, 96, 0.6)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        scrollIndicator: {
          '0%, 100%': { transform: 'translateY(0)', opacity: '1' },
          '50%': { transform: 'translateY(10px)', opacity: '0.5' },
        },
      },
      backgroundImage: {
        'star-gradient': 'radial-gradient(ellipse at top, #1A2744 0%, #0B1426 50%, #05070F 100%)',
        'gold-gradient': 'linear-gradient(135deg, #E0B860 0%, #F0D080 50%, #E0B860 100%)',
        'card-gradient': 'linear-gradient(145deg, #1A2744 0%, #0B1426 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
