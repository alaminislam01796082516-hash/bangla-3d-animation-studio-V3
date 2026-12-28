import React, { useEffect, useRef, useState } from 'react';
import { TELEPORT_TARGETS, getRiverCenterX, getRiverHalfWidth, BRIDGES } from '../world/terrain';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  onTeleport: (x: number, z: number) => void;
}

const MAP_RANGE = 148;

export const Minimap: React.FC<MinimapProps> = ({ playerX, playerZ, playerYaw, onTeleport }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expanded, setExpanded] = useState(false);

  const size = expanded ? 260 : 128;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const toPx = (wx: number, wz: number) => ({
      x: ((wx + MAP_RANGE) / (MAP_RANGE * 2)) * size,
      y: ((wz + MAP_RANGE) / (MAP_RANGE * 2)) * size,
    });

    // Background split: village green left, city slate right
    ctx.fillStyle = '#4e7d3f';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#6c7a89';
    ctx.beginPath();
    ctx.moveTo(size, 0);
    for (let z = -MAP_RANGE; z <= MAP_RANGE; z += 12) {
      const p = toPx(getRiverCenterX(z), z);
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(size, size);
    ctx.closePath();
    ctx.fill();

    // Natural winding Bangla river
    ctx.fillStyle = '#166d7c';
    ctx.beginPath();
    for (let z = -MAP_RANGE; z <= MAP_RANGE; z += 10) {
      const p = toPx(getRiverCenterX(z) - getRiverHalfWidth(z), z);
      if (z === -MAP_RANGE) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let z = MAP_RANGE; z >= -MAP_RANGE; z -= 10) {
      const p = toPx(getRiverCenterX(z) + getRiverHalfWidth(z), z);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();

    // Two river bridges ONLY
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = expanded ? 5 : 3;
    for (const br of BRIDGES) {
      const p1 = toPx(br.westEdgeX - 4, br.z);
      const p2 = toPx(br.eastEdgeX + 4, br.z);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Continuous railway loop connecting Village & City stations
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = expanded ? 2.2 : 1.4;
    ctx.setLineDash([4, 3]);
    const rPts = [
      toPx(-146, -96),
      toPx(150, -96),
      toPx(150, 110),
      toPx(-146, 110),
    ];
    ctx.beginPath();
    ctx.moveTo(rPts[0].x, rPts[0].y);
    ctx.lineTo(rPts[1].x, rPts[1].y);
    ctx.lineTo(rPts[2].x, rPts[2].y);
    ctx.lineTo(rPts[3].x, rPts[3].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Landmark pins
    for (const t of TELEPORT_TARGETS) {
      const p = toPx(t.x, t.z);
      ctx.fillStyle = t.side === 'city' ? '#38bdf8' : t.side === 'river' ? '#fef08a' : '#a3e635';
      ctx.beginPath();
      ctx.arc(p.x, p.y, expanded ? 4.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
      if (expanded) {
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.font = '600 9.5px Outfit, sans-serif';
        ctx.fillText(t.nameEn, p.x + 6, p.y + 3);
      }
    }

    // Player arrow
    const pp = toPx(playerX, playerZ);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [playerX, playerZ, playerYaw, size, expanded]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    if (!expanded) {
      setExpanded(true);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const wx = rx * MAP_RANGE * 2 - MAP_RANGE;
    const wz = ry * MAP_RANGE * 2 - MAP_RANGE;
    // Snap to closest teleport target if clicked nearby, else direct map coordinate
    let best = TELEPORT_TARGETS[0];
    let bestD = Infinity;
    for (const t of TELEPORT_TARGETS) {
      const d = Math.hypot(wx - t.x, wz - t.z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (bestD < 18) onTeleport(best.x, best.z);
    else onTeleport(wx, wz);
    setExpanded(false);
  };

  return (
    <div
      className="fixed top-3 left-3 z-20 rounded-xl overflow-hidden border border-white/20 shadow-lg"
      style={{ backgroundColor: 'rgba(15, 23, 22, 0.88)' }}
    >
      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-medium text-stone-100 border-b border-white/10">
        <span>{expanded ? 'Tap to Teleport' : 'Map'}</span>
        {expanded && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(false);
            }}
            className="text-stone-300 hover:text-white px-1 cursor-pointer"
            aria-label="Close expanded map"
          >
            ✕
          </button>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        onClick={handleCanvasClick}
        className="block cursor-pointer"
        style={{ width: size, height: size }}
      />
      {expanded && (
        <div className="p-2 flex flex-wrap gap-1 max-w-[260px] border-t border-white/10">
          {TELEPORT_TARGETS.slice(0, 8).map((t) => (
            <button
              key={t.id}
              onClick={(e) => {
                e.stopPropagation();
                onTeleport(t.x, t.z);
                setExpanded(false);
              }}
              className="px-2 py-0.5 text-[10px] rounded bg-white/10 hover:bg-emerald-600 text-stone-100 transition-colors cursor-pointer"
            >
              {t.nameEn}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
