export const UniEventsLogo = ({ compact = false, iconOnly = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <svg
      width={compact ? 24 : 28}
      height={compact ? 24 : 28}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ueSparkleGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9A6BFF" />
          <stop offset="55%" stopColor="#7546E8" />
          <stop offset="100%" stopColor="#5D35D4" />
        </linearGradient>
      </defs>
      <path
        d="M15.5 2.5C16.2 9.2 21.8 14.8 28.5 15.5C21.8 16.2 16.2 21.8 15.5 28.5C14.8 21.8 9.2 16.2 2.5 15.5C9.2 14.8 14.8 9.2 15.5 2.5Z"
        fill="url(#ueSparkleGrad)"
      />
      <path
        d="M25.5 3.5C25.8 5.4 27.1 6.7 29 7C27.1 7.3 25.8 8.6 25.5 10.5C25.2 8.6 23.9 7.3 22 7C23.9 6.7 25.2 5.4 25.5 3.5Z"
        fill="#8E64F7"
      />
    </svg>
    {!iconOnly && (
      <span className="text-[18px] font-bold tracking-[-0.02em] text-[#151820] dark:text-[#F3F4FA] whitespace-nowrap">
        UniEvents
      </span>
    )}
  </div>
)

export const DecorativeBottomWaves = () => (
  <div
    className="pointer-events-none fixed inset-x-0 bottom-0 z-0 overflow-hidden h-28 select-none"
    aria-hidden="true"
  >
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="w-full h-full opacity-75 dark:opacity-55">
      <path
        d="M0,78 C220,24 420,110 720,66 C1020,22 1230,96 1440,48 L1440,120 L0,120 Z"
        style={{ fill: 'var(--ue-wave-1)' }}
        fillOpacity="0.65"
      />
      <path
        d="M0,98 C300,52 540,115 860,78 C1120,48 1300,104 1440,76 L1440,120 L0,120 Z"
        style={{ fill: 'var(--ue-wave-2)' }}
        fillOpacity="0.55"
      />
    </svg>
  </div>
)

export const CategoryBadge = ({ category }) => {
  const label = typeof category === 'string' ? category : category?.name || 'General'
  const lower = label.toLowerCase()
  let cls = 'bg-[#ECE7FC] text-[#6B42E0] dark:bg-[#7546E8]/25 dark:text-[#C4B5FD]'
  if (lower.includes('cultur') || lower.includes('art')) {
    cls = 'bg-[#FFF0D1] text-[#C67D10] dark:bg-[#F59E0B]/20 dark:text-[#FCD34D]'
  } else if (lower.includes('music') || lower.includes('entertain')) {
    cls = 'bg-[#FCE7DC] text-[#D45F2B] dark:bg-[#F97316]/20 dark:text-[#FDBA74]'
  } else if (lower.includes('sport') || lower.includes('health')) {
    cls = 'bg-[#FFF1D4] text-[#C67D10] dark:bg-[#EAB308]/20 dark:text-[#FDE047]'
  } else if (lower.includes('educat') || lower.includes('workshop') || lower.includes('science')) {
    cls = 'bg-[#E2F2FD] text-[#2B70C9] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]'
  } else if (lower.includes('environ') || lower.includes('communit')) {
    cls = 'bg-[#D9F3E7] text-[#179B66] dark:bg-[#179B66]/20 dark:text-[#6EE7B7]'
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${cls}`}>
      {label}
    </span>
  )
}

export const StatusBadge = ({ status }) => {
  const s = String(status || '').toUpperCase()
  let cls = 'bg-[#F0F1F7] text-[#626779] dark:bg-[#22263D] dark:text-[#9EA4BD]'
  if (['APPROVED', 'REGISTERED', 'PRESENT', 'ACTIVE'].includes(s)) {
    cls = 'bg-[#D9F3E7] text-[#179B66] dark:bg-[#179B66]/20 dark:text-[#6EE7B7]'
  } else if (['PENDING', 'WAITLISTED', 'LATE'].includes(s)) {
    cls = 'bg-[#FFF1D4] text-[#C67D10] dark:bg-[#E59D1A]/20 dark:text-[#FCD34D]'
  } else if (['REJECTED', 'CANCELLED', 'SUSPENDED', 'ABSENT', 'INACTIVE'].includes(s)) {
    cls = 'bg-[#FCE7EB] text-[#C83558] dark:bg-[#E11D48]/20 dark:text-[#FDA4AF]'
  } else if (s === 'COMPLETED') {
    cls = 'bg-[#ECE7FC] text-[#6B42E0] dark:bg-[#7546E8]/25 dark:text-[#C4B5FD]'
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {s || '—'}
    </span>
  )
}

export const GoldenBellIllustration = () => (
  <svg width="78" height="78" viewBox="0 0 88 88" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bellBody" x1="24" y1="16" x2="64" y2="68" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFE17D" />
        <stop offset="55%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#E68A00" />
      </linearGradient>
      <linearGradient id="bellHighlight" x1="30" y1="22" x2="46" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF7CC" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
      </linearGradient>
    </defs>
    <circle cx="44" cy="46" r="34" fill="#FDE68A" fillOpacity="0.35" />
    <g transform="rotate(-14 44 44)">
      <path
        d="M44 14C46.8 14 49 16.2 49 19V21.5C57.5 23.6 63 31 63 40V51.5L68.5 58C69.5 59.2 68.7 61 67.1 61H20.9C19.3 61 18.5 59.2 19.5 58L25 51.5V40C25 31 30.5 23.6 39 21.5V19C39 16.2 41.2 14 44 14Z"
        fill="url(#bellBody)"
      />
      <path
        d="M31 40C31 32 35.5 26 42 24.5C37 27.5 34.5 33.5 34.5 41V52H30.5L31 40Z"
        fill="url(#bellHighlight)"
      />
      <circle cx="44" cy="64" r="6" fill="#D97706" />
    </g>
    <path d="M68 18L69.5 22L73.5 23.5L69.5 25L68 29L66.5 25L62.5 23.5L66.5 22L68 18Z" fill="#A855F7" />
    <circle cx="20" cy="24" r="2.5" fill="#F59E0B" />
    <circle cx="72" cy="54" r="2" fill="#8B5CF6" />
  </svg>
)

export const PaperPlaneIllustration = () => (
  <svg width="64" height="58" viewBox="0 0 64 58" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 27L56 8L41 50L28 36L56 8L21 32L6 27Z" fill="#9B7DF5" fillOpacity="0.9" />
    <path d="M21 32L28 36L25 46L21 32Z" fill="#6F47DF" />
    <path d="M28 36L56 8L41 50L28 36Z" fill="#B69DF9" />
    <path d="M10 47C15 44 19 41 22 38" stroke="#9B7DF5" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 4" />
  </svg>
)

export const CalendarIllustration = () => (
  <svg width="68" height="68" viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="14" width="52" height="48" rx="11" fill="#FFFFFF" stroke="#D5CCF7" strokeWidth="2" />
    <path d="M10 25C10 18.9249 14.9249 14 21 14H51C57.0751 14 62 18.9249 62 25V29H10V25Z" fill="#C9BBF8" />
    <rect x="21" y="9" width="5" height="10" rx="2.5" fill="#8D6CF2" />
    <rect x="46" y="9" width="5" height="10" rx="2.5" fill="#8D6CF2" />
    <rect x="19" y="36" width="8" height="7" rx="2" fill="#EAE4FC" />
    <rect x="32" y="36" width="8" height="7" rx="2" fill="#EAE4FC" />
    <rect x="45" y="36" width="8" height="7" rx="2" fill="#EAE4FC" />
    <rect x="19" y="48" width="8" height="7" rx="2" fill="#EAE4FC" />
    <rect x="32" y="48" width="8" height="7" rx="2" fill="#8D6CF2" />
    <rect x="45" y="48" width="8" height="7" rx="2" fill="#EAE4FC" />
  </svg>
)

export const CampusCrowdSilhouette = () => (
  <svg
    viewBox="0 0 220 44"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full h-11 opacity-55 dark:opacity-25"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path
      d="M0 44V30C6 29 10 22 14 14C16 11 18 14 17 20C20 19 25 22 27 28C30 25 35 16 38 11C40 9 42 13 40 21C44 21 48 25 51 30C55 24 60 18 64 18C68 18 71 23 73 27C77 20 82 10 85 7C87 5 89 10 86 19C90 21 94 26 98 29C102 22 107 14 111 14C115 14 118 22 121 28C125 22 130 16 134 17C138 18 140 24 143 29C147 21 153 12 156 9C159 7 160 13 157 22C162 22 167 25 170 30C174 23 179 17 183 18C187 19 190 24 193 29C198 23 203 15 207 15C211 15 215 22 220 28V44H0Z"
      fill="#C8BEF4"
    />
  </svg>
)
