import { useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number; // 0..1
  defaultValue: number;
  color: string;
  size?: number;
  onChange: (value: number) => void;
}

export function RotaryKnob({
  label,
  value,
  defaultValue,
  color,
  size = 44,
  onChange,
}: RotaryKnobProps) {
  const dragState = useRef<{ startY: number; startVal: number } | null>(null);

  const clamped = Math.max(0, Math.min(1, value));
  // Sweep from -135deg to +135deg
  const angleDeg = -135 + clamped * 270;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 deg
  const dashLength = circumference * arcFraction;
  const filledLength = dashLength * clamped;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { startY: e.clientY, startVal: clamped };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const deltaY = dragState.current.startY - e.clientY;
    const next = Math.max(0, Math.min(1, dragState.current.startVal + deltaY / 120));
    onChange(next);
  };

  const handlePointerUp = () => {
    dragState.current = null;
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
        className="relative cursor-ns-resize touch-none"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[135deg]">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="#09090b"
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

        {/* Indicator needle */}
        <div
          className="pointer-events-none absolute inset-0 flex items-start justify-center"
          style={{ transform: `rotate(${angleDeg}deg)` }}
        >
          <span
            className="mt-1.5 h-2.5 w-1 rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
          />
        </div>
      </div>
      <div className="text-center leading-tight">
        <div className="text-[10px] font-semibold text-zinc-400">{label}</div>
        <div className="font-mono text-[10px] text-zinc-200">{Math.round(clamped * 100)}%</div>
      </div>
    </div>
  );
}
