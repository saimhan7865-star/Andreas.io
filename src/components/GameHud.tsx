import React, { useRef, useState } from 'react';
import {
  Apple,
  Axe,
  Backpack,
  Compass,
  Droplets,
  Flame,
  Heart,
  Home,
  Maximize2,
  Minimize2,
  Pause,
  RotateCw,
  ShieldPlus,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BuildItemId, HudSnapshot, TouchMode } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  isFullscreen: boolean;
  muted: boolean;
  touchMode: TouchMode;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onOpenInventory: () => void;
  onSelectHotbar: (idx: number) => void;
  onStartBuild: (item: BuildItemId) => void;
  onPlaceBuild: () => void;
  onRotateBuild: () => void;
  onCancelBuild: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchSprint: (active: boolean) => void;
  onTouchJump: () => void;
  onTouchInteract: () => void;
  onTouchAttack: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  isFullscreen,
  muted,
  touchMode,
  onToggleMute,
  onToggleFullscreen,
  onPause,
  onOpenInventory,
  onSelectHotbar,
  onPlaceBuild,
  onRotateBuild,
  onCancelBuild,
  onTouchMove,
  onTouchLook,
  onTouchSprint,
  onTouchJump,
  onTouchInteract,
  onTouchAttack,
}: GameHudProps) {
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [sprintOn, setSprintOn] = useState(false);
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lookLastRef = useRef<{ x: number; y: number } | null>(null);

  const isTouchDevice =
    typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const showTouch = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  const activeMission = hud.missions[hud.activeMissionIndex];
  const foodCount = hud.inventory.cookedMeat + hud.inventory.cannedFood + hud.inventory.berries;

  // Compass strip helper
  const deg = ((-hud.cameraYaw * 180) / Math.PI + 360) % 360;
  const cardinals = [
    { label: 'N', angle: 0 },
    { label: 'NE', angle: 45 },
    { label: 'E', angle: 90 },
    { label: 'SE', angle: 135 },
    { label: 'S', angle: 180 },
    { label: 'SW', angle: 225 },
    { label: 'W', angle: 270 },
    { label: 'NW', angle: 315 },
  ];

  const getRelAngle = (targetAngle: number) => {
    let diff = targetAngle - deg;
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    return diff;
  };

  // Minimap coordinate transform (world units relative to player, rotated by camera)
  const mapRadius = 56;
  const mapScale = 0.72;
  const cosY = Math.cos(hud.cameraYaw);
  const sinY = Math.sin(hud.cameraYaw);

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    joyOriginRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current) return;
    const t = e.touches[0];
    const maxR = 42;
    const dx = t.clientX - joyOriginRef.current.x;
    const dy = t.clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setJoyOffset({ x: nx, y: ny });
    onTouchMove(nx / maxR, ny / maxR);
  };

  const handleJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyOffset({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    lookLastRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!lookLastRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - lookLastRef.current.x;
    const dy = t.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: t.clientX, y: t.clientY };
    onTouchLook(dx, dy);
  };

  const handleLookEnd = () => {
    lookLastRef.current = null;
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Damage edge flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: `inset 0 0 120px rgba(217, 60, 46, ${hud.damageFlash * 0.72})`,
          }}
        />
      )}

      {/* Touch look pad (right half background, beneath buttons) */}
      {showTouch && (
        <div
          className="pointer-events-auto absolute top-16 right-0 bottom-28 left-1/2 z-0"
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          onTouchCancel={handleLookEnd}
        />
      )}

      {/* TOP CENTER: Compass & Day/Time Strip */}
      <div className="absolute top-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1">
        <div className="relative h-7 w-64 overflow-hidden rounded border border-[#d6c6a2]/25 bg-[#0e1411]/82 sm:w-80">
          {cardinals.map((c) => {
            const rel = getRelAngle(c.angle);
            if (Math.abs(rel) > 95) return null;
            const leftPct = 50 + (rel / 95) * 48;
            const isMain = c.label.length === 1;
            return (
              <span
                key={c.label}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-mono-num text-[11px] font-semibold ${
                  c.label === 'N' ? 'text-[#e2a44d]' : isMain ? 'text-[#eef1ec]' : 'text-[#9aa39a]'
                }`}
                style={{ left: `${leftPct}%` }}
              >
                {c.label}
              </span>
            );
          })}
          {/* Objective & cabin directional pips on compass */}
          {hud.blips
            .filter((b) => b.type === 'objective' || b.type === 'cabin')
            .map((b, idx) => {
              const ang = (Math.atan2(b.x - hud.playerX, -(b.z - hud.playerZ)) * 180) / Math.PI;
              const normAng = (ang + 360) % 360;
              const rel = getRelAngle(normAng);
              if (Math.abs(rel) > 92) return null;
              const leftPct = 50 + (rel / 95) * 48;
              return (
                <div
                  key={`${b.type}_${idx}`}
                  className={`absolute top-0.5 h-1.5 w-1.5 -translate-x-1/2 rotate-45 ${
                    b.type === 'objective' ? 'bg-[#e2a44d]' : 'bg-[#63a675]'
                  }`}
                  style={{ left: `${leftPct}%` }}
                />
              );
            })}
          <div className="absolute bottom-0 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-[#e2a44d]" />
        </div>

        <div className="flex items-center gap-2 rounded bg-[#0e1411]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#d9dcd6] font-mono-num">
          <span>Day {hud.day}</span>
          <span aria-hidden="true">·</span>
          <span>{formatClock(hud.timeOfDay)}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#e2a44d]">{hud.biomeLabel}</span>
        </div>
      </div>

      {/* TOP LEFT: Active Mission Objective */}
      {activeMission && (
        <div className="absolute top-3 left-3 w-56 rounded border border-[#d6c6a2]/25 bg-[#0e1411]/84 p-3 sm:left-4 sm:top-4 sm:w-64">
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#e2a44d] uppercase">
            <span>Objective</span>
            <span className="font-mono-num text-[#d6ccb4]">
              {activeMission.current}/{activeMission.target}
            </span>
          </div>
          <div className="text-xs font-semibold text-[#eef1ec]">{activeMission.title}</div>
          <div className="mt-1 hidden text-[11px] leading-snug text-[#b5bdb6] sm:block">{activeMission.hint}</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-white/10">
            <div
              className="h-full bg-[#e2a44d] transition-transform duration-200 origin-left"
              style={{
                transform: `scaleX(${Math.min(1, activeMission.current / Math.max(1, activeMission.target))})`,
              }}
            />
          </div>
        </div>
      )}

      {/* TOP RIGHT: Utility Controls & Compact SVG Minimap */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-10 w-10 items-center justify-center rounded border border-[#d6c6a2]/25 bg-[#0e1411]/84 text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d]"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute (M)"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex h-10 w-10 items-center justify-center rounded border border-[#d6c6a2]/25 bg-[#0e1411]/84 text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d]"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="flex h-10 w-10 items-center justify-center rounded border border-[#d6c6a2]/25 bg-[#0e1411]/84 text-[#eef1ec] transition-colors hover:border-[#e2a44d] hover:text-[#e2a44d]"
            aria-label="Pause game"
            title="Pause (Esc)"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {/* Circular SVG Minimap (hidden on ultra-small screens to save sightline) */}
        <div className="hidden rounded-full border border-[#d6c6a2]/30 bg-[#0e1411]/86 p-1 sm:block">
          <svg width={mapRadius * 2} height={mapRadius * 2} viewBox={`-${mapRadius} -${mapRadius} ${mapRadius * 2} ${mapRadius * 2}`}>
            <circle cx={0} cy={0} r={mapRadius - 2} fill="#141e18" stroke="rgba(214,198,162,0.18)" strokeWidth={1} />
            <circle cx={0} cy={0} r={mapRadius * 0.55} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
            {hud.blips.map((b, i) => {
              const dx = b.x - hud.playerX;
              const dz = b.z - hud.playerZ;
              // Rotate relative to camera heading so UP = forward
              const rx = (dx * cosY - dz * sinY) * mapScale;
              const rz = (dx * sinY + dz * cosY) * mapScale;
              if (Math.hypot(rx, rz) > mapRadius - 5) return null;
              const fill =
                b.type === 'lake'
                  ? '#4e9ec7'
                  : b.type === 'cabin' || b.type === 'tower' || b.type === 'ruin'
                    ? '#d9c69e'
                    : b.type === 'campfire'
                      ? '#ff9d33'
                      : b.type === 'shelter'
                        ? '#63c97d'
                        : b.type === 'objective'
                          ? '#f5b342'
                          : b.type === 'wolf' || b.type === 'bear'
                            ? '#e05248'
                            : '#9ab398';
              const r = b.type === 'lake' ? 9 : b.type === 'cabin' || b.type === 'shelter' || b.type === 'objective' ? 4 : 2.6;
              return <circle key={`${b.type}_${i}`} cx={rx} cy={rz} r={r} fill={fill} opacity={b.type === 'lake' ? 0.55 : 0.95} />;
            })}
            {/* Player arrow */}
            <polygon points="0,-6 4,4 0,2 -4,4" fill="#eef1ec" />
          </svg>
        </div>
      </div>

      {/* CENTER: Crisp tiny crosshair & contextual interaction prompt */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-1.5 w-1.5 rounded-full bg-white/85 shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
      </div>

      {hud.prompt && (
        <div className="absolute top-[58%] left-1/2 flex -translate-x-1/2 flex-col items-center">
          <div className="flex items-center gap-2 rounded border border-[#e2a44d]/50 bg-[#0e1411]/90 px-3.5 py-2 text-xs font-semibold text-[#eef1ec]">
            <span className="rounded bg-[#e2a44d] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#141714]">
              {hud.prompt.key}
            </span>
            <span>{hud.prompt.label}</span>
          </div>
          {hud.prompt.sublabel && (
            <div className="mt-1 text-[11px] font-medium text-[#d6ccb4]">{hud.prompt.sublabel}</div>
          )}
        </div>
      )}

      {/* NOTIFICATIONS STACK */}
      {hud.notifications.length > 0 && (
        <div className="absolute top-28 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {hud.notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded border px-3 py-1 text-xs font-medium ${
                n.kind === 'mission'
                  ? 'border-[#e2a44d]/60 bg-[#1a160c]/92 text-[#f6ce83]'
                  : n.kind === 'warn'
                    ? 'border-[#d95843]/60 bg-[#1f1210]/92 text-[#f59c8d]'
                    : n.kind === 'gain' || n.kind === 'craft'
                      ? 'border-[#63a675]/55 bg-[#101a13]/92 text-[#a7e0b4]'
                      : 'border-[#d6c6a2]/30 bg-[#0e1411]/90 text-[#eef1ec]'
              }`}
            >
              {n.text}
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM LEFT: Survival Vitals (desktop) */}
      <div className={`absolute bottom-4 left-4 flex flex-col gap-1.5 rounded border border-[#d6c6a2]/22 bg-[#0e1411]/86 p-2.5 ${showTouch ? 'hidden sm:flex' : 'flex'}`}>
        <VitalBar icon={<Heart className="h-3.5 w-3.5 text-[#df5c4b]" />} label="HP" value={hud.health} color="#df5c4b" />
        <VitalBar icon={<Zap className="h-3.5 w-3.5 text-[#e2b44d]" />} label="ST" value={hud.stamina} color="#e2b44d" />
        <VitalBar icon={<Apple className="h-3.5 w-3.5 text-[#75b858]" />} label="FD" value={hud.hunger} color="#75b858" />
        <VitalBar icon={<Droplets className="h-3.5 w-3.5 text-[#4e9ec7]" />} label="TH" value={hud.thirst} color="#4e9ec7" />
        <VitalBar icon={<Flame className="h-3.5 w-3.5 text-[#e88a3a]" />} label="WM" value={hud.warmth} color="#e88a3a" />
      </div>

      {/* Compact mobile vitals row above thumbstick */}
      {showTouch && (
        <div className="absolute top-24 left-3 flex gap-2 rounded border border-[#d6c6a2]/20 bg-[#0e1411]/82 px-2 py-1 text-[10px] font-mono-num sm:hidden">
          <span className="text-[#df5c4b]">HP {hud.health}</span>
          <span className="text-[#e2b44d]">ST {hud.stamina}</span>
          <span className="text-[#75b858]">FD {hud.hunger}</span>
          <span className="text-[#4e9ec7]">TH {hud.thirst}</span>
        </div>
      )}

      {/* BOTTOM CENTER: Hotbar & Build Mode Controls */}
      {hud.buildMode ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded border border-[#e2a44d]/50 bg-[#0e1411]/92 p-2">
          <button
            type="button"
            onClick={onPlaceBuild}
            className={`h-10 rounded px-4 text-xs font-bold uppercase ${
              hud.buildValid ? 'bg-[#63a675] text-[#0e1411]' : 'bg-[#6e332c] text-[#f5b7af]'
            }`}
          >
            Place {hud.buildMode === 'shelterKit' ? 'Shelter' : 'Campfire'}
          </button>
          <button
            type="button"
            onClick={onRotateBuild}
            className="flex h-10 items-center gap-1 rounded border border-[#d6c6a2]/30 bg-[#17201b] px-3 text-xs font-semibold text-[#eef1ec]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Rotate
          </button>
          <button
            type="button"
            onClick={onCancelBuild}
            className="h-10 rounded border border-[#d6c6a2]/30 bg-[#17201b] px-3 text-xs font-semibold text-[#eef1ec]"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div
          className={`pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 items-center gap-1.5 rounded border border-[#d6c6a2]/25 bg-[#0e1411]/86 p-1.5 ${
            showTouch ? 'hidden md:flex' : 'flex'
          }`}
        >
          <HotbarSlot
            slot={1}
            active={hud.hotbarIndex === 0}
            icon={<Axe className={`h-4 w-4 ${hud.inventory.stoneAxe > 0 ? 'text-[#e2a44d]' : 'text-[#d9dcd6]'}`} />}
            label={hud.inventory.stoneAxe > 0 ? 'Axe+' : 'Hatchet'}
            count={1}
            onClick={() => onSelectHotbar(0)}
          />
          <HotbarSlot
            slot={2}
            active={hud.hotbarIndex === 1}
            icon={<Apple className="h-4 w-4 text-[#75b858]" />}
            label="Food"
            count={foodCount}
            onClick={() => onSelectHotbar(1)}
          />
          <HotbarSlot
            slot={3}
            active={hud.hotbarIndex === 2}
            icon={<Droplets className="h-4 w-4 text-[#4e9ec7]" />}
            label="Water"
            count={hud.inventory.waterFlask}
            onClick={() => onSelectHotbar(2)}
          />
          <HotbarSlot
            slot={4}
            active={hud.hotbarIndex === 3}
            icon={<ShieldPlus className="h-4 w-4 text-[#df5c4b]" />}
            label="Heal"
            count={hud.inventory.bandage}
            onClick={() => onSelectHotbar(3)}
          />
          <HotbarSlot
            slot={5}
            active={hud.hotbarIndex === 4}
            icon={<Flame className="h-4 w-4 text-[#ff9d33]" />}
            label="Fire"
            count={hud.inventory.campfireKit}
            onClick={() => onSelectHotbar(4)}
          />
          <HotbarSlot
            slot={6}
            active={hud.hotbarIndex === 5}
            icon={<Home className="h-4 w-4 text-[#c7a069]" />}
            label="Shelter"
            count={hud.inventory.shelterKit}
            onClick={() => onSelectHotbar(5)}
          />
          <div className="mx-1 h-9 w-px bg-[#d6c6a2]/20" />
          <button
            type="button"
            onClick={onOpenInventory}
            className="flex h-12 flex-col items-center justify-center rounded border border-[#e2a44d]/40 bg-[#1a221c] px-3 text-[11px] font-semibold text-[#e2a44d] transition-colors hover:bg-[#e2a44d] hover:text-[#141714]"
          >
            <Backpack className="h-4 w-4" />
            <span>Craft (I)</span>
          </button>
        </div>
      )}

      {/* BOTTOM RIGHT: Resource Summary (non-touch desktop) */}
      {!showTouch && (
        <div className="absolute right-4 bottom-4 hidden items-center gap-3 rounded border border-[#d6c6a2]/22 bg-[#0e1411]/84 px-3 py-2 text-xs font-mono-num text-[#d9dcd6] lg:flex">
          <span>Wood {hud.inventory.wood}</span>
          <span aria-hidden="true">·</span>
          <span>Stone {hud.inventory.stone}</span>
          <span aria-hidden="true">·</span>
          <span>Fiber {hud.inventory.fiber}</span>
        </div>
      )}

      {/* Pointer Lock Helper Notice */}
      {!hud.pointerLocked && !showTouch && !hud.buildMode && (
        <div className="absolute right-4 bottom-16 hidden items-center gap-1.5 text-[11px] text-[#d6ccb4]/75 lg:flex">
          <Compass className="h-3.5 w-3.5" />
          <span>Click canvas or drag mouse to rotate camera</span>
        </div>
      )}

      {/* MOBILE TOUCH CONTROLS */}
      {showTouch && (
        <>
          {/* Virtual movement joystick */}
          <div
            className="pointer-events-auto absolute bottom-6 left-5 flex h-28 w-28 items-center justify-center rounded-full border border-[#d6c6a2]/35 bg-[#0e1411]/55"
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
          >
            <div
              className="h-12 w-12 rounded-full border border-[#e2a44d]/70 bg-[#e2a44d]/40"
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
            />
          </div>

          {/* Right action buttons */}
          <div className="pointer-events-auto absolute right-4 bottom-6 flex flex-col items-end gap-2.5">
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onOpenInventory}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d6c6a2]/35 bg-[#0e1411]/82 text-[#e2a44d]"
                aria-label="Open Inventory and Crafting"
              >
                <Backpack className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !sprintOn;
                  setSprintOn(next);
                  onTouchSprint(next);
                }}
                className={`flex h-12 w-12 items-center justify-center rounded-full border text-xs font-bold ${
                  sprintOn
                    ? 'border-[#e2a44d] bg-[#e2a44d] text-[#141714]'
                    : 'border-[#d6c6a2]/35 bg-[#0e1411]/82 text-[#eef1ec]'
                }`}
                aria-label="Toggle Sprint"
              >
                RUN
              </button>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTouchAttack();
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d95843]/60 bg-[#241411]/85 text-xs font-bold text-[#f7b1a6]"
              >
                ATK
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTouchInteract();
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border border-[#e2a44d]/70 bg-[#e2a44d]/85 text-xs font-bold text-[#141714]"
              >
                USE
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTouchJump();
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d6c6a2]/40 bg-[#0e1411]/85 text-xs font-bold text-[#eef1ec]"
              >
                JMP
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function VitalBar({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="w-5 text-[10px] font-semibold text-[#b5bdb6]">{label}</span>
      <div className="h-2 w-24 overflow-hidden rounded-sm bg-white/12">
        <div
          className="h-full origin-left transition-transform duration-150"
          style={{ backgroundColor: color, transform: `scaleX(${Math.max(0, Math.min(1, value / 100))})` }}
        />
      </div>
      <span className="w-7 text-right font-mono-num text-[11px] font-semibold text-[#eef1ec]">{value}</span>
    </div>
  );
}

function HotbarSlot({
  slot,
  active,
  icon,
  label,
  count,
  onClick,
}: {
  slot: number;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-12 w-12 flex-col items-center justify-center rounded border text-[10px] transition-colors ${
        active
          ? 'border-[#e2a44d] bg-[#262116] text-[#eef1ec]'
          : 'border-[#d6c6a2]/20 bg-[#141c17] text-[#c7cec7] hover:border-[#e2a44d]/60'
      }`}
    >
      <span className="absolute top-0.5 left-1 font-mono-num text-[9px] text-[#9aa39a]">{slot}</span>
      {icon}
      <span className="mt-0.5 truncate text-[9px]">{label}</span>
      <span className="absolute right-1 bottom-0.5 font-mono-num text-[9px] font-bold text-[#e2a44d]">{count}</span>
    </button>
  );
}
