import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface IconProps {
  className?: string;
}

export function VisaIcon({ className = '' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 32" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Visa">
      <rect width="48" height="32" rx="4" fill="#1A1F71" />
      <path d="M20.5 21.5L22.2 10.5H24.9L23.2 21.5H20.5Z" fill="white" />
      <path d="M32.2 10.8C31.7 10.6 30.9 10.4 29.9 10.4C27.2 10.4 25.3 11.8 25.3 13.8C25.3 15.3 26.7 16.1 27.8 16.6C28.9 17.1 29.3 17.4 29.3 17.9C29.3 18.6 28.4 18.9 27.6 18.9C26.5 18.9 25.9 18.7 25 18.3L24.6 18.1L24.2 20.5C24.8 20.7 26 20.9 27.3 20.9C30.2 20.9 32 19.5 32 17.4C32 16.2 31.3 15.3 29.7 14.6C28.7 14.1 28.1 13.8 28.1 13.3C28.1 12.9 28.6 12.4 29.7 12.4C30.6 12.4 31.2 12.6 31.7 12.8L31.9 12.9L32.2 10.8Z" fill="white" />
      <path d="M35.8 17.6C36 17.1 36.8 15 36.8 15C36.8 15 37 14.4 37.2 14L37.3 14.9C37.3 14.9 37.8 17.1 37.9 17.6H35.8ZM38.2 10.5H36.1C35.5 10.5 35 10.7 34.8 11.3L31.2 21.5H33.9L34.4 20H37.8L38.1 21.5H40.5L38.2 10.5Z" fill="white" />
      <path d="M17.9 10.5L15.4 18.2L15.1 16.6C14.6 14.7 13.1 12.6 11.4 11.5L13.7 21.5H16.4L20.6 10.5H17.9Z" fill="white" />
      <path d="M13 10.5H8.9L8.8 10.7C11.9 11.5 14 13.4 14.8 15.8L13.9 11.3C13.7 10.7 13.4 10.5 13 10.5Z" fill="#F7B600" />
    </svg>
  );
}

export function MastercardIcon({ className = '' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 32" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mastercard">
      <rect width="48" height="32" rx="4" fill="white" />
      <circle cx="19" cy="16" r="7" fill="#EB001B" />
      <circle cx="29" cy="16" r="7" fill="#F79E1B" />
      <path d="M24 10.2C25.3 11.3 26 13 26 15C26 17 25.3 18.7 24 19.8C22.7 18.7 22 17 22 15C22 13 22.7 11.3 24 10.2Z" fill="#FF5F00" />
    </svg>
  );
}

export function AmexIcon({ className = '' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 32" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="American Express">
      <rect width="48" height="32" rx="4" fill="#2E77BC" />
      <text x="24" y="15" textAnchor="middle" fill="white" fontSize="5.5" fontWeight="700" fontFamily="Arial">AMERICAN</text>
      <text x="24" y="21" textAnchor="middle" fill="white" fontSize="5.5" fontWeight="700" fontFamily="Arial">EXPRESS</text>
    </svg>
  );
}

export function DiscoverIcon({ className = '' }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 32" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Discover">
      <rect width="48" height="32" rx="4" fill="white" />
      <circle cx="36" cy="16" r="10" fill="#F76B1C" fillOpacity="0.9" />
      <text x="5" y="19" fill="#1A1A1A" fontSize="6.5" fontWeight="700" fontFamily="Arial">DISCOVER</text>
    </svg>
  );
}

export function PaymentRow({ className = '' }: IconProps) {
  return (
    <div
      className={`flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-3 ${className}`}
      role="group"
      aria-label="Payment methods preview: Visa, Mastercard, American Express, Discover"
    >
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-silver/50">
        <ShieldCheck size={14} strokeWidth={1.8} className="text-gold/80" aria-hidden="true" />
        Payment methods
      </span>
      <span className="hidden h-5 w-px bg-silver/20 sm:block" aria-hidden="true" />
      <div className="flex items-center gap-1.5">
        <VisaIcon className="h-6 w-auto opacity-90" />
        <MastercardIcon className="h-6 w-auto opacity-90" />
        <AmexIcon className="h-6 w-auto opacity-90" />
        <DiscoverIcon className="h-6 w-auto opacity-90" />
      </div>
    </div>
  );
}
