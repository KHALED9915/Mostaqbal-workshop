/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/** Isometric building skeleton — columns, beams, and floor slabs. */
export default function StructuralFrameIcon({
  className,
  fill = 'none',
  style,
  ...props
}: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill={fill === 'currentColor' ? 'none' : fill}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
      {...props}
    >
      {/* Roof slab */}
      <path d="M12 2.5 20 6.5 12 10.5 4 6.5Z" />
      {/* Mid floor */}
      <path d="M12 8 20 12 12 16 4 12Z" />
      {/* Ground slab */}
      <path d="M12 13.5 20 17.5 12 21.5 4 17.5Z" />
      {/* Corner columns */}
      <path d="M12 2.5v11" />
      <path d="M20 6.5v11" />
      <path d="M12 10.5v11" />
      <path d="M4 6.5v11" />
    </svg>
  );
}
