import React from 'react';

export function BrandLogo({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#2563EB" />
        <path
          d="M14 8.5C14 7.94772 14.4477 7.5 15 7.5H17C17.5523 7.5 18 7.94772 18 8.5V14H23.5C24.0523 14 24.5 14.4477 24.5 15V17C24.5 17.5523 24.0523 18 23.5 18H18V23.5C18 24.0523 17.5523 24.5 17 24.5H15C14.4477 24.5 14 24.0523 14 23.5V18H8.5C7.94772 18 7.5 17.5523 7.5 17V15C7.5 14.4477 7.94772 14 8.5 14H14V8.5Z"
          fill="#FFFFFF"
        />
        <circle cx="24" cy="8" r="2.5" fill="#0D9488" />
      </svg>
      {!compact && (
        <span className="font-display font-bold tracking-tight text-lg text-[#0F172A]">
          Medi<span className="text-[#2563EB]">Connect</span>
        </span>
      )}
    </span>
  );
}
