import React, { useEffect, useRef, useState } from 'react';
import { Interactive3DExplorer, ExplorerSceneMode } from './Interactive3DExplorer';

type Peek3DMode = ExplorerSceneMode | 'himalayan';

interface Background3DViewProps {
  immersivePeek?: boolean;
  onClosePeek?: () => void;
}

export const Background3DView: React.FC<Background3DViewProps> = ({
  immersivePeek = false,
  onClosePeek,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });
  const [peekMode, setPeekMode] = useState<Peek3DMode>('respiratory');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const showingWebGLExplorer = immersivePeek && peekMode !== 'himalayan';

  useEffect(() => {
    if (showingWebGLExplorer) return;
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
  }, [showingWebGLExplorer]);

  // Lightweight 3D depth starfield & orbital grid canvas (paused while WebGL Explorer is open)
  useEffect(() => {
    if (showingWebGLExplorer) return;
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
  }, [showingWebGLExplorer]);

  if (showingWebGLExplorer) {
    return (
      <div className="fixed inset-0 z-50 bg-[#060b18] overflow-hidden">
        {/* Top Mode Switcher Bar (NO backdrop-filter over WebGL) */}
        <div
          className="fixed top-3 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-cyan-500/40 shadow-2xl max-w-[96vw]"
          style={{ backgroundColor: 'rgba(8, 13, 28, 0.92)' }}
        >
          <button
            type="button"
            onClick={() => setPeekMode('respiratory')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              peekMode === 'respiratory'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-700'
            }`}
          >
            <i className="fa-solid fa-lungs" />
            <span>3D Respiratory System</span>
          </button>

          <button
            type="button"
            onClick={() => setPeekMode('repository')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              peekMode === 'repository'
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-700'
            }`}
          >
            <i className="fa-solid fa-diagram-project" />
            <span>My Repository 3D</span>
          </button>

          <button
            type="button"
            onClick={() => setPeekMode('himalayan')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-700 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-mountain" />
            <span>Himalayan 3D 🇳🇵</span>
          </button>

          {onClosePeek && (
            <button
              type="button"
              onClick={onClosePeek}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 font-bold text-xs transition"
            >
              Back to App
            </button>
          )}
        </div>

        <Interactive3DExplorer mode={peekMode} />
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 overflow-hidden transition-all duration-300 ${
        immersivePeek ? 'z-50 bg-[#050812]' : 'z-0 pointer-events-none bg-[#050812]'
      }`}
    >
      {immersivePeek && (
        <div
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-cyan-500/40 shadow-2xl max-w-[96vw]"
          style={{ backgroundColor: 'rgba(8, 13, 28, 0.92)' }}
        >
          <button
            type="button"
            onClick={() => setPeekMode('respiratory')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-700 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-lungs" />
            <span>3D Respiratory System</span>
          </button>
          <button
            type="button"
            onClick={() => setPeekMode('repository')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-700 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-diagram-project" />
            <span>My Repository 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setPeekMode('himalayan')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500 text-slate-950 transition flex items-center gap-1.5"
          >
            <i className="fa-solid fa-mountain" />
            <span>Himalayan 3D 🇳🇵</span>
          </button>
          {onClosePeek && (
            <button
              type="button"
              onClick={onClosePeek}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 font-bold text-xs transition"
            >
              Back to App
            </button>
          )}
        </div>
      )}

      {/* Atmospheric blurred mountain fill so tall mobile screens have seamless depth */}
      <img
        src={`${import.meta.env.BASE_URL}assets/aistudio/mallik_group_3d_logo_be051f10.png`}
        alt=""
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full object-cover blur-2xl scale-110 transition-opacity duration-300 ${
          immersivePeek ? 'opacity-45' : 'opacity-20'
        }`}
      />

      {/* 3D Perspective Stage framing the full Mallik Group sculpture */}
      <div
        className="relative w-full h-full flex items-center justify-center p-2 sm:p-6"
        style={{ perspective: '1200px' }}
      >
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{
            transform: `translate3d(${tilt.tx}px, ${tilt.ty}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/mallik_group_3d_logo_be051f10.png`}
            alt="Mallik Group 3D Himalayan Backdrop"
            className={`w-full h-full object-contain md:object-cover transition-opacity duration-300 ${
              immersivePeek ? 'opacity-100' : 'opacity-35'
            }`}
          />
        </div>
      </div>

      {/* 3D Depth Particle Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none opacity-75"
      />

      {/* Atmospheric Readability Scrim (reduced when peeking 3D background) */}
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${
          immersivePeek
            ? 'bg-gradient-to-t from-slate-950/65 via-transparent to-slate-950/30'
            : 'bg-gradient-to-b from-[#0A0F1C]/75 via-[#070B15]/82 to-[#02040A]/94'
        }`}
      />

      {immersivePeek && onClosePeek && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl border border-cyan-400/40 shadow-2xl"
          style={{ backgroundColor: 'rgba(8, 13, 28, 0.92)' }}
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/357107676_03f698c2.jpeg`}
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

