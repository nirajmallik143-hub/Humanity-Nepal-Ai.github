import React, { useEffect, useRef, useState } from 'react';

interface Background3DViewProps {
  immersivePeek?: boolean;
  onClosePeek?: () => void;
}

export const Background3DView: React.FC<Background3DViewProps> = ({
  immersivePeek = false,
  onClosePeek,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2; // -1..1
      const ny = (e.clientY / window.innerHeight - 0.5) * 2; // -1..1
      setTilt({
        rx: Number((-ny * 4.5).toFixed(2)),
        ry: Number((nx * 5.5).toFixed(2)),
        tx: Number((-nx * 14).toFixed(1)),
        ty: Number((-ny * 10).toFixed(1)),
      });
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Lightweight 3D depth starfield & orbital grid canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const particles = Array.from({ length: 48 }, () => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: Math.random() * 1.8 + 0.2,
      speed: 0.002 + Math.random() * 0.003,
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      for (const p of particles) {
        p.z -= p.speed;
        if (p.z <= 0.1) {
          p.x = (Math.random() - 0.5) * 2;
          p.y = (Math.random() - 0.5) * 2;
          p.z = 2.0;
        }
        const sx = cx + (p.x / p.z) * (w * 0.45);
        const sy = cy + (p.y / p.z) * (h * 0.45);
        const radius = Math.max(0.6, (2.1 - p.z) * 1.4);
        const alpha = Math.min(0.65, (2.1 - p.z) * 0.32);

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 212, 255, ${alpha})`;
        ctx.fill();
      }
      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 overflow-hidden transition-all duration-300 ${
        immersivePeek ? 'z-50 bg-[#050812]' : 'z-0 pointer-events-none'
      }`}
    >
      {/* 3D Perspective Stage */}
      <div
        className="w-full h-full flex items-center justify-center"
        style={{ perspective: '1200px' }}
      >
        <div
          className="w-full h-full transition-transform duration-150 ease-out"
          style={{
            transform: `translate3d(${tilt.tx}px, ${tilt.ty}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.07)`,
          }}
        >
          <img
            src="/assets/aistudio/mallik_group_3d_logo_be051f10.png"
            alt="Mallik Group 3D Himalayan Backdrop"
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              immersivePeek ? 'opacity-100' : 'opacity-30'
            }`}
          />
        </div>
      </div>

      {/* 3D Depth Particle Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
      />

      {/* Atmospheric Readability Scrim (reduced when peeking 3D background) */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${
          immersivePeek
            ? 'bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/30'
            : 'bg-gradient-to-b from-[#0A0F1C]/80 via-[#070B15]/85 to-[#02040A]/95'
        }`}
      />

      {immersivePeek && onClosePeek && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 glass-card px-5 py-3 rounded-2xl border border-cyan-400/40">
          <img
            src="/assets/aistudio/357107676_03f698c2.jpeg"
            alt="Mallik Group Emblem"
            className="w-9 h-9 rounded-full object-cover border border-cyan-400"
          />
          <div className="text-xs">
            <p className="font-bold text-white">Mallik Group 3D Himalayan View 🇳🇵</p>
            <p className="text-slate-300">Move cursor to tilt 3D perspective</p>
          </div>
          <button
            onClick={onClosePeek}
            className="ml-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
          >
            Back to App
          </button>
        </div>
      )}
    </div>
  );
};
