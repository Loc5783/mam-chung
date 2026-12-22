/** The two-leaf sprout of Mầm Chung, mint and pink, in its rounded tile. */
export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 21v-8" stroke="#3ce8b5" />
        <path
          d="M12 13C12 8.5 7.5 6 3.5 7c0 4 3 6.5 8.5 6Z"
          stroke="#3ce8b5"
          fill="#3ce8b5"
          fillOpacity="0.3"
        />
        <path
          d="M12 13c0-4.5 4.5-7 8.5-6 0 4-3 6.5-8.5 6Z"
          stroke="#ff6b9d"
          fill="#ff6b9d"
          fillOpacity="0.3"
        />
      </svg>
    </span>
  );
}
