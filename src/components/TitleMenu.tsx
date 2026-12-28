import { BookOpen, Maximize2, Minimize2, Play, Settings } from 'lucide-react';

interface TitleMenuProps {
  bestDays: number;
  isFullscreen: boolean;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onToggleFullscreen: () => void;
}

export function TitleMenu({
  bestDays,
  isFullscreen,
  onPlay,
  onOpenSettings,
  onOpenInstructions,
  onToggleFullscreen,
}: TitleMenuProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-14">
      {/* Subtle left-side scrim for WCAG contrast without hiding the live 3D valley */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(10,14,12,0.82) 0%, rgba(10,14,12,0.44) 42%, rgba(10,14,12,0.08) 75%, rgba(10,14,12,0.18) 100%)',
        }}
      />

      {/* Top corner fullscreen affordance */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs tracking-widest text-[#d6ccb4]/90 uppercase font-mono-num">
          <span>Best Run: Day {bestDays}</span>
          <span aria-hidden="true">·</span>
          <span>Open-World Survival</span>
        </div>
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded border border-[#d6c6a2]/30 bg-[#0e1411]/80 text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2a44d]"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Left-aligned main menu lockup over calm negative space */}
      <div className="relative z-10 max-w-xl">
        {/* Bespoke inline SVG title lockup */}
        <svg
          viewBox="0 0 540 164"
          className="mb-6 w-full max-w-[490px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="WILD SURVIVAL 3D"
        >
          {/* Mountain & pine crest motif */}
          <path
            d="M12 42 L44 10 L62 28 L80 6 L108 42 Z"
            fill="#e2a44d"
            opacity="0.92"
          />
          <path d="M80 6 L92 24 L82 22 L76 30 L70 19 Z" fill="#f7e8cb" opacity="0.88" />
          <line x1="122" y1="30" x2="290" y2="30" stroke="#e2a44d" strokeWidth="2" opacity="0.65" />
          <text
            x="10"
            y="108"
            fill="#f4f1ea"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="74"
            letterSpacing="4"
          >
            WILD SURVIVAL
          </text>
          <text
            x="12"
            y="148"
            fill="#e2a44d"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="36"
            letterSpacing="12"
          >
            3D
          </text>
          <line x1="88" y1="136" x2="430" y2="136" stroke="#d6c6a2" strokeWidth="1.5" opacity="0.35" />
        </svg>

        <p className="mb-8 max-w-md text-sm sm:text-base leading-relaxed text-[#d9dcd6]">
          Chart the valley, forage by the crystal lake, hunt or evade wild predators, build a shelter, and endure the night.
        </p>

        {/* Primary CTA + Secondary Menu Actions */}
        <div className="pointer-events-auto flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={onPlay}
            className="flex h-12 items-center justify-center gap-2.5 rounded bg-[#e2a44d] px-8 text-sm font-bold tracking-wider text-[#141714] uppercase transition-transform duration-150 hover:bg-[#efba68] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e8cb]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span className="whitespace-nowrap">Play Game</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-12 items-center justify-center gap-2 rounded border border-[#d6c6a2]/35 bg-[#111714]/88 px-6 text-sm font-semibold text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2a44d]"
          >
            <Settings className="h-4 w-4" />
            <span className="whitespace-nowrap">Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenInstructions}
            className="flex h-12 items-center justify-center gap-2 rounded border border-[#d6c6a2]/35 bg-[#111714]/88 px-6 text-sm font-semibold text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2a44d]"
          >
            <BookOpen className="h-4 w-4" />
            <span className="whitespace-nowrap">Instructions</span>
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#d6ccb4]/85 font-mono-num">
        <span>WASD Move · Mouse Look · Space Jump · Shift Run · E Gather · I Craft · Esc Pause</span>
      </div>
    </div>
  );
}
