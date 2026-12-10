import React from "react";

export function FormaLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="9"
        fill="#1F1F1D"
        stroke="#36342F"
        strokeWidth="1.5"
      />
      {/* Editorial F monogram + balanced plate bar */}
      <path
        d="M12 11H28V15H16.5V19H25V23H16.5V30H12V11Z"
        fill="#F5F2EC"
      />
      <rect x="24" y="24.5" width="5" height="5.5" rx="1.5" fill="#B5563A" />
      <circle cx="26.5" cy="13" r="1.5" fill="#5F6B4E" />
    </svg>
  );
}
