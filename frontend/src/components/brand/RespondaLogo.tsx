interface RespondaLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  inverted?: boolean
}

export function RespondaLogo({ size = 'md', showWordmark = true, inverted = false }: RespondaLogoProps) {
  const dim = size === 'sm' ? 32 : size === 'lg' ? 44 : 36
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg'

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex items-center justify-center rounded-xl shadow-sm ${
          inverted ? 'bg-white/15 ring-1 ring-white/25' : 'bg-[#292344]'
        }`}
        style={{ width: dim, height: dim }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-[74%] h-[74%]">
          <path d="M32 13V26" stroke="#EAE4FF" strokeWidth="3.6" strokeLinecap="round" />
          <path
            d="M32 24.5C28.8 24.5 25.2 22 21.2 23C15.2 24.5 12.8 33.2 13.8 41.8C14.6 48 19.3 49.8 23.3 48.3C26.6 47 28.4 43 28.4 37.8V30"
            stroke="#8065E8"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32 24.5C35.2 24.5 38.8 22 42.8 23C48.8 24.5 51.2 33.2 50.2 41.8C49.4 48 44.7 49.8 40.7 48.3C37.4 47 35.6 43 35.6 37.8V30"
            stroke="#91C8F5"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 36C24.8 34.2 28.2 37.8 32 36C35.8 34.2 39.2 37.8 43 36"
            stroke="#FF806E"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-heading font-bold tracking-tight ${textSize} ${
              inverted ? 'text-white' : 'text-[#292344]'
            }`}
          >
            RESPONDA
          </span>
          <span
            className={`text-[10px] font-medium tracking-wider uppercase mt-0.5 ${
              inverted ? 'text-[#EAE4FF]/80' : 'text-[#7E7B94]'
            }`}
          >
            Connected Care
          </span>
        </div>
      )}
    </div>
  )
}
