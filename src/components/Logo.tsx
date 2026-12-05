/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Language } from '../types';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  lang?: Language;
  variant?: 'default' | 'light';
}

export function IsometricLogoIcon({ className = "w-12 h-12" }: { className?: string }) {
  const slabs = [
    { top: '#4caf50', left: '#1a531b', right: '#2e7d32' },
    { top: '#81c784', left: '#2d6a31', right: '#4caf50' },
    { top: '#aed581', left: '#4f772d', right: '#8bc34a' },
    { top: '#fff176', left: '#fbc02d', right: '#fdd835' },
    { top: '#ffb74d', left: '#e65100', right: '#ff9800' },
    { top: '#ff8a65', left: '#bf360c', right: '#ff5722' },
    { top: '#ef5350', left: '#990000', right: '#d32f2f' },
  ];

  const x0 = 35;

  return (
    <svg
      viewBox="0 0 110 170"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      id="isometric_logo_icon"
      referrerPolicy="no-referrer"
    >
      {slabs.map((colors, i) => {
        const y = 30 + i * 19;
        return (
          <g key={i} id={`slab_level_${i + 1}`}>
            <path
              d={`M ${x0} ${y} L ${x0 - 28} ${y - 14} L ${x0 + 32} ${y - 26} L ${x0 + 60} ${y - 12} Z`}
              fill={colors.top}
              id={`slab_top_${i}`}
            />
            <path
              d={`M ${x0} ${y} L ${x0 - 28} ${y - 14} L ${x0 - 28} ${y - 14 + 12} L ${x0} ${y + 12} Z`}
              fill={colors.left}
              id={`slab_left_${i}`}
            />
            <path
              d={`M ${x0} ${y} L ${x0 + 60} ${y - 12} L ${x0 + 60} ${y - 12 + 12} L ${x0} ${y + 12} Z`}
              fill={colors.right}
              id={`slab_right_${i}`}
            />
          </g>
        );
      })}
    </svg>
  );
}

export default function Logo({ size = 'md', lang = 'ar', variant = 'default' }: LogoProps) {
  const isLg = size === 'lg';
  const isSm = size === 'sm';

  const iconSize = isLg ? 'w-14 h-20' : isSm ? 'w-8 h-12' : 'w-10 h-15';
  const titleSize = isLg ? 'text-2xl md:text-3xl' : isSm ? 'text-sm' : 'text-lg md:text-xl';
  const subtitleSize = isLg ? 'text-[10px] md:text-xs' : isSm ? 'text-[8px]' : 'text-[9px] md:text-[10px]';

  const isLight = variant === 'light';
  const titleColor = isLight ? 'text-white' : 'text-gray-800';
  const subtitleColor = isLight ? 'text-white/75' : 'text-gray-500';

  return (
    <div
      className={`flex items-center gap-3 flex-row w-fit ${lang === 'ar' ? 'self-start' : ''}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      id="logo_container"
    >
      <div className="shrink-0 flex items-center justify-center" id="logo_icon_wrapper">
        <IsometricLogoIcon className={iconSize} />
      </div>

      <div
        className="flex flex-col select-none text-start items-start"
        id="logo_typography"
      >
        {lang === 'ar' ? (
          <div className="flex flex-col" id="logo_brand_row">
            <span
              className={`font-extrabold tracking-wide leading-none ${titleColor} ${titleSize}`}
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              المستقبل
            </span>
            <span
              className={`font-bold leading-snug mt-1 ${subtitleColor} ${subtitleSize}`}
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              للاستشارات الهندسية والبيئية
            </span>
          </div>
        ) : (
          <div className="flex flex-col" id="logo_brand_row">
            <span
              className={`font-serif font-medium tracking-wide leading-none ${titleColor} ${titleSize}`}
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              MOSTAQBAL
            </span>
            <span
              className={`font-serif tracking-[0.12em] uppercase font-medium leading-normal mt-0.5 ${subtitleColor} ${subtitleSize}`}
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Engineering & Environmental Consultants
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
