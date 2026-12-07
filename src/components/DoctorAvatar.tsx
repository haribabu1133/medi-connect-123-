import React, { useState } from 'react';

export function DoctorAvatar({
  name,
  avatarUrl,
  size = 'md',
}: {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sizeClass = {
    sm: 'w-9 h-9 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-base',
    xl: 'w-24 h-24 text-xl',
  }[size];

  if (!avatarUrl || failed) {
    return (
      <div
        className={`${sizeClass} rounded-xl bg-[#2563EB]/10 text-[#2563EB] font-display font-semibold flex items-center justify-center shrink-0 border border-[#2563EB]/15`}
        aria-label={name}
      >
        {initials || 'MD'}
      </div>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-xl object-cover shrink-0 border border-slate-200 bg-slate-100`}
    />
  );
}
