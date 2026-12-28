import { CheckCircle2, Circle, Home, Play, RotateCcw, Settings, Trophy, X } from 'lucide-react';
import {
  CRAFTING_RECIPES,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  ITEM_LABELS,
  ItemId,
  TouchMode,
} from '../game/types';

function PanelShell({ title, onClose, children, width = 'max-w-lg' }: { title: string; onClose?: () => void; children: React.ReactNode; width?: string }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-4">
      <div className={`w-full ${width} max-h-[88vh] overflow-y-auto ws-scroll rounded border border-[#d6c6a2]/30 bg-[#111714] p-6 text-[#eef1ec] shadow-2xl`}>
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-2xl font-bold tracking-wider text-[#eef1ec] uppercase">{title}</h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded border border-white/15 bg-white/5 text-[#d9dcd6] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function PauseModal({
  onResume,
  onOpenSettings,
  onOpenInstructions,
  onRestart,
  onMainMenu,
}: {
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenInstructions: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}) {
  return (
    <PanelShell title="Game Paused" onClose={onResume} width="max-w-sm">
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="flex h-11 items-center justify-center gap-2 rounded bg-[#e2a44d] text-sm font-bold text-[#141714] uppercase hover:bg-[#efba68]"
        >
          <Play className="h-4 w-4 fill-current" />
          Resume
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex h-11 items-center justify-center gap-2 rounded border border-white/15 bg-[#18211c] text-sm font-semibold hover:border-[#e2a44d]"
        >
          <Settings className="h-4 w-4" />
          Settings
        </button>
        <button
          type="button"
          onClick={onOpenInstructions}
          className="flex h-11 items-center justify-center gap-2 rounded border border-white/15 bg-[#18211c] text-sm font-semibold hover:border-[#e2a44d]"
        >
          Instructions
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex h-11 items-center justify-center gap-2 rounded border border-white/15 bg-[#18211c] text-sm font-semibold hover:border-[#e2a44d]"
        >
          <RotateCcw className="h-4 w-4" />
          Restart World
        </button>
        <button
          type="button"
          onClick={onMainMenu}
          className="flex h-11 items-center justify-center gap-2 rounded border border-[#d95843]/40 bg-[#1e1513] text-sm font-semibold text-[#f3a89d] hover:border-[#d95843]"
        >
          <Home className="h-4 w-4" />
          Main Menu
        </button>
      </div>
    </PanelShell>
  );
}

export function InventoryModal({
  hud,
  onClose,
  onCraft,
  onEat,
  onDrink,
  onHeal,
  onBuild,
}: {
  hud: HudSnapshot;
  onClose: () => void;
  onCraft: (recipeId: string) => void;
  onEat: () => void;
  onDrink: () => void;
  onHeal: () => void;
  onBuild: (item: 'campfireKit' | 'shelterKit') => void;
}) {
  const entries = (Object.keys(hud.inventory) as ItemId[]).filter((k) => k !== 'stoneAxe' || hud.inventory[k] > 0);

  return (
    <PanelShell title="Inventory & Crafting" onClose={onClose} width="max-w-3xl">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Left: Bag + Missions */}
        <div className="space-y-5">
          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[#e2a44d] uppercase">Backpack Supplies</h3>
            <div className="grid grid-cols-2 gap-2">
              {entries.map((key) => {
                const qty = hud.inventory[key];
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded border border-white/10 bg-[#161e19] px-3 py-2 text-xs"
                  >
                    <span className="truncate text-[#d9dcd6]">{ITEM_LABELS[key]}</span>
                    <span className="font-mono-num font-bold text-[#e2a44d]">{qty}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onEat}
                className="rounded border border-[#75b858]/40 bg-[#172116] px-3 py-1.5 text-xs font-semibold text-[#a7e094] hover:border-[#75b858]"
              >
                Eat Food (F)
              </button>
              <button
                type="button"
                onClick={onDrink}
                className="rounded border border-[#4e9ec7]/40 bg-[#121e24] px-3 py-1.5 text-xs font-semibold text-[#8cd0f2] hover:border-[#4e9ec7]"
              >
                Drink Flask (Q)
              </button>
              <button
                type="button"
                onClick={onHeal}
                className="rounded border border-[#df5c4b]/40 bg-[#221513] px-3 py-1.5 text-xs font-semibold text-[#f3a69c] hover:border-[#df5c4b]"
              >
                Use Bandage (H)
              </button>
              {hud.inventory.campfireKit > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBuild('campfireKit');
                  }}
                  className="rounded bg-[#e2a44d] px-3 py-1.5 text-xs font-bold text-[#141714]"
                >
                  Place Campfire
                </button>
              )}
              {hud.inventory.shelterKit > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBuild('shelterKit');
                  }}
                  className="rounded bg-[#63a675] px-3 py-1.5 text-xs font-bold text-[#0e1411]"
                >
                  Place Shelter
                </button>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[#e2a44d] uppercase">Survival Objectives</h3>
            <div className="space-y-1.5">
              {hud.missions.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start gap-2 rounded border border-white/8 bg-[#151c18] px-3 py-2 text-xs"
                >
                  {m.completed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#63a675]" />
                  ) : (
                    <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e2a44d]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className={m.completed ? 'text-[#9aa39a] line-through' : 'font-semibold text-[#eef1ec]'}>
                      {m.title}
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#b5bdb6]">
                    {m.current}/{m.target}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Crafting Bench */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[#e2a44d] uppercase">Crafting & Building</h3>
          <div className="space-y-2.5">
            {CRAFTING_RECIPES.map((r) => {
              const ownedAxe = r.outputItem === 'stoneAxe' && hud.inventory.stoneAxe > 0;
              const missingFire = Boolean(r.requiresCampfire && !hud.nearCampfire);
              const canAfford =
                !ownedAxe &&
                !missingFire &&
                Object.entries(r.costs).every(([item, amt]) => hud.inventory[item as ItemId] >= (amt || 0));

              return (
                <div key={r.id} className="rounded border border-white/10 bg-[#161e19] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#eef1ec]">{r.name}</div>
                      <p className="mt-0.5 text-xs text-[#a9b2aa]">{r.description}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono-num text-[#d6ccb4]">
                        {Object.entries(r.costs).map(([item, amt]) => {
                          const have = hud.inventory[item as ItemId];
                          const ok = have >= (amt || 0);
                          return (
                            <span key={item} className={ok ? 'text-[#9ed9a9]' : 'text-[#eb8e82]'}>
                              {ITEM_LABELS[item as ItemId]} {have}/{amt}
                            </span>
                          );
                        })}
                        {r.requiresCampfire && (
                          <span className={hud.nearCampfire ? 'text-[#9ed9a9]' : 'text-[#e2a44d]'}>
                            {hud.nearCampfire ? 'Campfire Nearby' : 'Needs Campfire'}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onCraft(r.id)}
                      className={`h-9 shrink-0 rounded px-3.5 text-xs font-bold uppercase transition-colors ${
                        ownedAxe
                          ? 'bg-white/10 text-[#9aa39a]'
                          : canAfford
                            ? 'bg-[#e2a44d] text-[#141714] hover:bg-[#efba68]'
                            : 'cursor-not-allowed bg-white/8 text-[#788079]'
                      }`}
                    >
                      {ownedAxe ? 'Owned' : 'Craft'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}) {
  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];
  const touchModes: TouchMode[] = ['auto', 'on', 'off'];

  return (
    <PanelShell title="Settings" onClose={onClose} width="max-w-md">
      <div className="space-y-5 text-sm">
        <div>
          <label className="mb-2 block text-xs font-semibold tracking-wider text-[#d6ccb4] uppercase">
            Graphics Quality
          </label>
          <div className="grid grid-cols-3 gap-2">
            {qualities.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChange({ quality: q })}
                className={`h-10 rounded border text-xs font-semibold uppercase ${
                  settings.quality === q
                    ? 'border-[#e2a44d] bg-[#e2a44d] text-[#141714]'
                    : 'border-white/15 bg-[#18211c] text-[#eef1ec]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-semibold tracking-wider text-[#d6ccb4] uppercase">Mouse Sensitivity</span>
            <span className="font-mono-num text-[#e2a44d]">{settings.sensitivity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.sensitivity}
            onChange={(e) => onChange({ sensitivity: parseFloat(e.target.value) })}
            className="ws-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-semibold tracking-wider text-[#d6ccb4] uppercase">Audio Volume</span>
            <span className="font-mono-num text-[#e2a44d]">{Math.round(settings.masterVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.masterVolume}
            onChange={(e) => onChange({ masterVolume: parseFloat(e.target.value) })}
            className="ws-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs">
            <span className="font-semibold tracking-wider text-[#d6ccb4] uppercase">Day-Night Speed</span>
            <span className="font-mono-num text-[#e2a44d]">{settings.daySpeed.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.0}
            step={0.25}
            value={settings.daySpeed}
            onChange={(e) => onChange({ daySpeed: parseFloat(e.target.value) })}
            className="ws-slider w-full"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold tracking-wider text-[#d6ccb4] uppercase">
            Mobile Touch Controls
          </label>
          <div className="grid grid-cols-3 gap-2">
            {touchModes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ touchControls: m })}
                className={`h-10 rounded border text-xs font-semibold uppercase ${
                  settings.touchControls === m
                    ? 'border-[#e2a44d] bg-[#e2a44d] text-[#141714]'
                    : 'border-white/15 bg-[#18211c] text-[#eef1ec]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#d9dcd6]">
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ muted: e.target.checked })}
              className="h-4 w-4 accent-[#e2a44d]"
            />
            Mute Audio
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#d9dcd6]">
            <input
              type="checkbox"
              checked={settings.invertY}
              onChange={(e) => onChange({ invertY: e.target.checked })}
              className="h-4 w-4 accent-[#e2a44d]"
            />
            Invert Camera Y
          </label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-11 w-full rounded bg-[#e2a44d] text-sm font-bold text-[#141714] uppercase hover:bg-[#efba68]"
        >
          Done
        </button>
      </div>
    </PanelShell>
  );
}

export function InstructionsModal({ onClose }: { onClose: () => void }) {
  const rows = [
    ['W A S D / Arrows', 'Move survivor around the valley'],
    ['Mouse Move / Drag', 'Rotate third-person camera (scroll to zoom)'],
    ['Shift', 'Sprint (uses Stamina)'],
    ['Space', 'Jump over logs, rocks, and banks'],
    ['E', 'Chop trees, mine stone, forage, loot crates, drink water, cook, or rest'],
    ['Left Click / X', 'Swing axe / hunt wildlife'],
    ['I / Tab', 'Open Inventory, Objectives & Crafting bench'],
    ['F / Q / H', 'Eat food / Drink flask / Apply bandage'],
    ['B / R', 'Quick-build kit / Rotate structure preview'],
    ['M / Esc', 'Mute audio / Pause game'],
  ];

  return (
    <PanelShell title="Field Guide & Controls" onClose={onClose} width="max-w-lg">
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#b9c2ba]">
          Survive in the alpine valley by balancing Health, Stamina, Hunger, Thirst, and Warmth. Explore the abandoned
          cabin, ranger watchtower, and stone ruins for supplies, avoid wolves and bears at night (campfires scare
          wolves away!), and construct a Wooden Shelter to rest safely until dawn.
        </p>
        <div className="divide-y divide-white/8 rounded border border-white/10 bg-[#151c18]">
          {rows.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between gap-4 px-3.5 py-2 text-xs">
              <span className="shrink-0 font-mono-num font-semibold text-[#e2a44d]">{k}</span>
              <span className="text-right text-[#d9dcd6]">{d}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-11 w-full rounded bg-[#e2a44d] text-sm font-bold text-[#141714] uppercase hover:bg-[#efba68]"
        >
          Back
        </button>
      </div>
    </PanelShell>
  );
}

export function VictoryModal({
  hud,
  onContinue,
  onRestart,
  onMainMenu,
}: {
  hud: HudSnapshot;
  onContinue: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}) {
  return (
    <PanelShell title="Wilderness Mastered" width="max-w-md">
      <div className="space-y-5 text-center">
        <Trophy className="mx-auto h-12 w-12 text-[#e2a44d]" />
        <p className="text-sm text-[#d9dcd6]">
          You completed all survival objectives and conquered the valley on Day {hud.day}.
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Wood Gathered</div>
            <div className="mt-0.5 text-base font-bold text-[#e2a44d]">{hud.stats.woodGathered}</div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Stones Mined</div>
            <div className="mt-0.5 text-base font-bold text-[#e2a44d]">{hud.stats.stonesGathered}</div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Animals Hunted</div>
            <div className="mt-0.5 text-base font-bold text-[#e2a44d]">{hud.stats.animalsHunted}</div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Best Survival</div>
            <div className="mt-0.5 text-base font-bold text-[#e2a44d]">Day {hud.stats.bestDays}</div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onContinue}
            className="h-11 w-full rounded bg-[#63a675] text-sm font-bold text-[#0e1411] uppercase hover:bg-[#76bc89]"
          >
            Keep Surviving (Endless)
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="h-11 w-full rounded bg-[#e2a44d] text-sm font-bold text-[#141714] uppercase hover:bg-[#efba68]"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="h-10 w-full rounded border border-white/15 bg-[#18211c] text-xs font-semibold text-[#d9dcd6]"
          >
            Main Menu
          </button>
        </div>
      </div>
    </PanelShell>
  );
}

export function GameOverModal({
  hud,
  onRestart,
  onMainMenu,
}: {
  hud: HudSnapshot;
  onRestart: () => void;
  onMainMenu: () => void;
}) {
  return (
    <PanelShell title="You Did Not Survive" width="max-w-md">
      <div className="space-y-5 text-center">
        <p className="text-sm text-[#f3a89d]">{hud.deathReason || 'The wilderness claimed you.'}</p>
        <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Days Survived</div>
            <div className="mt-0.5 text-base font-bold text-[#eef1ec]">Day {hud.day}</div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Best Run</div>
            <div className="mt-0.5 text-base font-bold text-[#e2a44d]">Day {hud.stats.bestDays}</div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Wood & Stone</div>
            <div className="mt-0.5 text-base font-bold text-[#eef1ec]">
              {hud.stats.woodGathered} / {hud.stats.stonesGathered}
            </div>
          </div>
          <div className="rounded border border-white/10 bg-[#161e19] p-2.5">
            <div className="text-[#9aa39a]">Distance</div>
            <div className="mt-0.5 text-base font-bold text-[#eef1ec]">{Math.round(hud.stats.distanceTraveled)}m</div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="h-11 w-full rounded bg-[#e2a44d] text-sm font-bold text-[#141714] uppercase hover:bg-[#efba68]"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="h-10 w-full rounded border border-white/15 bg-[#18211c] text-xs font-semibold text-[#d9dcd6]"
          >
            Main Menu
          </button>
        </div>
      </div>
    </PanelShell>
  );
}
