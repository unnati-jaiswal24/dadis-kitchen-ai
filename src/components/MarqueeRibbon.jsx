const ITEMS = [
  'Gajar ka Halwa',
  'गुड़ की चाय',
  'Sarson ka Saag',
  'तिल के लड्डू',
  'Panjiri',
];

function FloralSeparator() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="mx-9 shrink-0 text-[#D6A455]"
    >
      <path
        d="M12 2.5C13.6 6.2 14.8 7.8 18.5 9.5C14.8 11.2 13.6 12.8 12 16.5C10.4 12.8 9.2 11.2 5.5 9.5C9.2 7.8 10.4 6.2 12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <circle cx="12" cy="9.5" r="1.4" fill="currentColor" />
      <path d="M12 18.5L12 21.5" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

export default function MarqueeRibbon() {
  const repeated = [...ITEMS, ...ITEMS];

  return (
    <div
      className="marquee-wrapper w-full overflow-hidden border-y border-[#8C3D23] bg-[#A94E30] py-4 text-[#F6EEDF]"
      role="region"
      aria-label="Seasonal winter dishes"
    >
      <div className="marquee-track items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
            {repeated.map((label, idx) => (
              <span
                key={`${dup}-${idx}`}
                className="flex items-center whitespace-nowrap font-serif text-xl font-normal tracking-wide sm:text-2xl"
              >
                {label}
                <FloralSeparator />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
