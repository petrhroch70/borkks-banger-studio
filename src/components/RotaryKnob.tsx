import { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number; // 0..1
  defaultValue: number;
  color: string;
  size?: number;
  onChange: (value: number) => void;
}

/**
 * Hardware-inspired 3D Metallic Rotary Knob v2 with neon LED arc, active drag glow,
 * vertical drag control, and double-click reset to default value.
 */
export function RotaryKnob({
  label,
  value,
  defaultValue,
  color,
  size = 48,
  onChange,
}: RotaryKnobProps) {
  const dragState = useRef<{ startY: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(0, Math.min(1, value));
  const angleDeg = -135 + clamped * 270;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75;
  const dashLength = circumference * arcFraction;
  const filledLength = dashLength * clamped;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { startY: e.clientY, startVal: clamped };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const deltaY = dragState.current.startY - e.clientY;
    const next = Math.max(0, Math.min(1, dragState.current.startVal + deltaY / 120));
    onChange(next);
  };

  const handlePointerUp = () => {
    dragState.current = null;
    setDragging(false);
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        className="relative cursor-ns-resize touch-none transition-transform duration-100"
        style={{
          width: size,
          height: size,
          transform: dragging ? 'scale(1.06)' : undefined,
          filter: dragging ? `drop-shadow(0 0 10px ${color})` : undefined,
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[135deg]">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#27272a"
            strokeWidth={strokeWidth}
            strokeDasharray={`${dashLength} ${circumference}`}
            strokeLinecap="round"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${filledLength} ${circumference}`}
            strokeLinecap="round"
          />
        </svg>

        {/* Brushed 3D metallic dial cap */}
        <div
          className="pointer-events-none absolute inset-[6px] rounded-full border border-zinc-700/80 shadow-inner"
          style={{
            background:
              'radial-gradient(circle at 35% 30%, #3f3f46 0%, #18181b 60%, #09090b 100%)',
          }}
        />

        {/* Neon indicator needle */}
        <div
          className="pointer-events-none absolute inset-0 flex items-start justify-center"
          style={{ transform: `rotate(${angleDeg}deg)` }}
        >
          <span
            className="mt-2 h-2.5 w-1 rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 7px ${color}` }}
          />
        </div>
      </div>
      <div className="text-center leading-tight">
        <div className="text-[10px] font-semibold text-zinc-400">{label}</div>
        <div
          className="font-mono text-[10px] font-bold"
          style={{ color: dragging ? color : '#e4e4e7' }}
        >
          {Math.round(clamped * 100)}%
        </div>
      </div>
    </div>
  );
}
