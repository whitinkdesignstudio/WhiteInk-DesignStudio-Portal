import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@shared';

// Automatically expires on Dec 27, 2026 at 00:00:00 local time
const CHRISTMAS_EXPIRY_MS = new Date(2026, 11, 27, 0, 0, 0).getTime();
const SNOW_RESET_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
}

type SantaPhase = 'SCOOP' | 'WALK_TO_SNOWMAN' | 'THROW' | 'WALK_BACK';

function playWarmChristmasGreeting(userName?: string | null) {
  // 1. Soft, warm festive bell chime
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.11;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.52);
      });
    }
  } catch {
    // Ignore Web Audio errors
  }

  // 2. Warm, affectionate spoken greeting: "Happy Christmas to [Name]!"
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const firstName = userName?.trim();
      const text = firstName ? `Happy Christmas to ${firstName}!` : 'Happy Christmas!';
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.84;
      utter.pitch = 0.96;
      utter.volume = 1;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /en-GB/i.test(v.lang) && /natural|google|daniel|libby|sonia/i.test(v.name)) ||
        voices.find((v) => /en/i.test(v.lang) && /natural|neural|google|samantha|daniel|karen/i.test(v.name)) ||
        voices.find((v) => /en-GB/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Ignore SpeechSynthesis errors
  }
}

export const ChristmasOverlay: React.FC = () => {
  const { user } = useAuth();
  const [isActive, setIsActive] = useState<boolean>(() => Date.now() < CHRISTMAS_EXPIRY_MS);
  const [snowProgress, setSnowProgress] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [vw, setVw] = useState<number>(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));
  const [vh, setVh] = useState<number>(() => (typeof window !== 'undefined' ? window.innerHeight : 800));

  const snowmanRef = useRef({
    x: typeof window !== 'undefined' ? Math.max(220, window.innerWidth - 200) : 900,
    y: typeof window !== 'undefined' ? window.innerHeight - 142 : 650,
    vx: 0,
    vy: 0,
    isDragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
  });
  const [snowmanPos, setSnowmanPos] = useState({
    x: snowmanRef.current.x,
    y: snowmanRef.current.y,
  });
  const [snowmanSplash, setSnowmanSplash] = useState(false);

  // Smooth 60fps Santa state
  const santaHomeX = 40;
  const [santaX, setSantaX] = useState<number>(santaHomeX);
  const [santaPhase, setSantaPhase] = useState<SantaPhase>('SCOOP');
  const [santaFacingRight, setSantaFacingRight] = useState<boolean>(true);
  const [santaSpeech, setSantaSpeech] = useState<boolean>(false);
  const [snowballProgress, setSnowballProgress] = useState<number>(0);
  const [walkCycle, setWalkCycle] = useState<number>(0);

  // Auto-disable at Dec 27 00:00:00
  useEffect(() => {
    const remaining = CHRISTMAS_EXPIRY_MS - Date.now();
    if (remaining <= 0) {
      setIsActive(false);
      return;
    }
    const expiryTimer = setTimeout(() => setIsActive(false), remaining);
    return () => clearTimeout(expiryTimer);
  }, []);

  // Track window resize
  useEffect(() => {
    const onResize = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      const floorY = window.innerHeight - 142;
      if (!snowmanRef.current.isDragging) {
        snowmanRef.current.x = Math.min(snowmanRef.current.x, window.innerWidth - 135);
        snowmanRef.current.y = Math.min(snowmanRef.current.y, floorY);
        setSnowmanPos({ x: snowmanRef.current.x, y: snowmanRef.current.y });
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 10-minute bottom snow accumulation & auto-clear cycle
  useEffect(() => {
    if (!isActive) return;
    let cycleStart = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - cycleStart;
      if (elapsed >= SNOW_RESET_INTERVAL_MS) {
        cycleStart = Date.now();
        setSnowProgress(0);
      } else {
        setSnowProgress(Math.min(1, elapsed / SNOW_RESET_INTERVAL_MS));
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isActive]);

  // Subtle falling snow canvas
  useEffect(() => {
    if (!isActive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const flakes: Snowflake[] = Array.from({ length: 30 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.5 + Math.random() * 2.5,
      speedY: 0.45 + Math.random() * 0.75,
      speedX: (Math.random() - 0.5) * 0.35,
      opacity: 0.35 + Math.random() * 0.45,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakes) {
        f.y += f.speedY;
        f.x += f.speedX;
        if (f.y > canvas.height + 6) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
        }
        if (f.x > canvas.width + 6) f.x = -6;
        if (f.x < -6) f.x = canvas.width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
        ctx.shadowColor = 'rgba(186, 149, 79, 0.25)';
        ctx.shadowBlur = 4;
        ctx.fill();
      }
      animId = requestAnimationFrame(render);
    };
    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [isActive]);

  // Snowman throw & gravity physics loop
  useEffect(() => {
    if (!isActive) return;
    let animId = 0;

    const tick = () => {
      const s = snowmanRef.current;
      const floorY = window.innerHeight - 142;
      const maxX = window.innerWidth - 130;

      if (!s.isDragging) {
        const isMoving = Math.abs(s.vx) > 0.15 || Math.abs(s.vy) > 0.15 || s.y < floorY - 0.5;
        if (isMoving) {
          s.vy += 0.65;
          s.x += s.vx;
          s.y += s.vy;

          if (s.x < 10) {
            s.x = 10;
            s.vx = Math.abs(s.vx) * 0.65;
          } else if (s.x > maxX) {
            s.x = maxX;
            s.vx = -Math.abs(s.vx) * 0.65;
          }

          if (s.y < 10) {
            s.y = 10;
            s.vy = Math.abs(s.vy) * 0.55;
          }

          if (s.y >= floorY) {
            s.y = floorY;
            if (Math.abs(s.vy) > 2.2) {
              s.vy = -s.vy * 0.45;
            } else {
              s.vy = 0;
            }
            s.vx *= 0.86;
          } else {
            s.vx *= 0.992;
          }

          if (Math.abs(s.vx) < 0.15 && Math.abs(s.vy) < 0.15 && s.y >= floorY - 0.5) {
            s.vx = 0;
            s.vy = 0;
            s.y = floorY;
          }

          setSnowmanPos({ x: s.x, y: s.y });
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isActive]);

  // Smooth 60fps Santa walk & snow-throw loop (gentle & unhurried)
  useEffect(() => {
    if (!isActive) return;

    let animId = 0;
    let phase: SantaPhase = 'SCOOP';
    let currentX = santaHomeX;
    let phaseElapsedMs = 0;
    let walkTimeSec = 0;
    let splashedThisThrow = false;
    let lastTime = performance.now();

    const WALK_SPEED_PX_PER_SEC = 58; // Calm, smooth walking pace

    const step = (now: number) => {
      const dtMs = Math.min(50, Math.max(0, now - lastTime));
      const dtSec = dtMs / 1000;
      lastTime = now;
      phaseElapsedMs += dtMs;

      const targetSnowmanX = snowmanRef.current.x;
      const stopDistance = 125;
      const destinationX =
        targetSnowmanX > currentX
          ? Math.max(santaHomeX, targetSnowmanX - stopDistance)
          : Math.min(vw - 165, targetSnowmanX + stopDistance);

      if (phase === 'SCOOP') {
        setSantaPhase('SCOOP');
        setSantaFacingRight(targetSnowmanX >= currentX);
        if (phaseElapsedMs >= 1400) {
          phase = 'WALK_TO_SNOWMAN';
          phaseElapsedMs = 0;
        }
      } else if (phase === 'WALK_TO_SNOWMAN') {
        setSantaPhase('WALK_TO_SNOWMAN');
        const diff = destinationX - currentX;
        setSantaFacingRight(diff >= 0);
        walkTimeSec += dtSec;
        setWalkCycle(walkTimeSec);

        const moveDist = WALK_SPEED_PX_PER_SEC * dtSec;
        if (Math.abs(diff) <= moveDist + 1) {
          currentX = destinationX;
          setSantaX(currentX);
          phase = 'THROW';
          phaseElapsedMs = 0;
          splashedThisThrow = false;
        } else {
          currentX += Math.sign(diff) * moveDist;
          setSantaX(currentX);
        }
      } else if (phase === 'THROW') {
        setSantaPhase('THROW');
        setSantaFacingRight(targetSnowmanX >= currentX);
        const throwProg = Math.min(1, phaseElapsedMs / 850);
        setSnowballProgress(throwProg);

        if (phaseElapsedMs >= 850 && !splashedThisThrow) {
          splashedThisThrow = true;
          setSnowmanSplash(true);
          setTimeout(() => setSnowmanSplash(false), 700);
        }
        if (phaseElapsedMs >= 1350) {
          setSnowballProgress(0);
          phase = 'WALK_BACK';
          phaseElapsedMs = 0;
        }
      } else if (phase === 'WALK_BACK') {
        setSantaPhase('WALK_BACK');
        const diff = santaHomeX - currentX;
        setSantaFacingRight(diff >= 0);
        walkTimeSec += dtSec;
        setWalkCycle(walkTimeSec);

        const moveDist = WALK_SPEED_PX_PER_SEC * dtSec;
        if (Math.abs(diff) <= moveDist + 1) {
          currentX = santaHomeX;
          setSantaX(currentX);
          setSantaFacingRight(true);
          phase = 'SCOOP';
          phaseElapsedMs = 0;
        } else {
          currentX += Math.sign(diff) * moveDist;
          setSantaX(currentX);
        }
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [isActive, vw]);

  // Snowman pointer drag & throw handlers
  const handleSnowmanPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const s = snowmanRef.current;
    s.isDragging = true;
    s.vx = 0;
    s.vy = 0;
    s.dragOffsetX = e.clientX - s.x;
    s.dragOffsetY = e.clientY - s.y;
    s.lastPointerX = e.clientX;
    s.lastPointerY = e.clientY;
    s.lastPointerTime = performance.now();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleSnowmanPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = snowmanRef.current;
    if (!s.isDragging) return;
    const now = performance.now();
    const dt = Math.max(8, now - s.lastPointerTime);

    const newX = Math.max(10, Math.min(window.innerWidth - 130, e.clientX - s.dragOffsetX));
    const newY = Math.max(10, Math.min(window.innerHeight - 142, e.clientY - s.dragOffsetY));

    s.vx = ((e.clientX - s.lastPointerX) / dt) * 16;
    s.vy = ((e.clientY - s.lastPointerY) / dt) * 16;
    s.lastPointerX = e.clientX;
    s.lastPointerY = e.clientY;
    s.lastPointerTime = now;

    s.x = newX;
    s.y = newY;
    setSnowmanPos({ x: newX, y: newY });
  };

  const handleSnowmanPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = snowmanRef.current;
    if (!s.isDragging) return;
    s.isDragging = false;
    s.vx = Math.max(-28, Math.min(28, s.vx));
    s.vy = Math.max(-28, Math.min(28, s.vy));
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleSantaClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    playWarmChristmasGreeting(user?.name);
    setSantaSpeech(true);
    setTimeout(() => setSantaSpeech(false), 3000);
  };

  if (!isActive) return null;

  const driftHeightPx = Math.round(2 + snowProgress * 12);
  const santaY = vh - 178;
  const isWalking = santaPhase === 'WALK_TO_SNOWMAN' || santaPhase === 'WALK_BACK';
  const isScooping = santaPhase === 'SCOOP';
  const isThrowing = santaPhase === 'THROW';

  // Smooth sinusoidal stride & gentle body bob
  const strideSin = Math.sin(walkCycle * 5.2);
  const bodyBobY = isWalking ? Math.abs(strideSin) * -3.5 : 0;
  const leftLegOffset = isWalking ? strideSin * 6 : 0;
  const rightLegOffset = isWalking ? -strideSin * 6 : 0;

  // Snowball arc coordinates from Santa's hand to Snowman's head
  const throwStartX = santaX + (santaFacingRight ? 108 : 38);
  const throwStartY = santaY + 58;
  const throwEndX = snowmanPos.x + 60;
  const throwEndY = snowmanPos.y + 24;
  const ballX = throwStartX + (throwEndX - throwStartX) * snowballProgress;
  const ballY =
    throwStartY +
    (throwEndY - throwStartY) * snowballProgress -
    Math.sin(snowballProgress * Math.PI) * 85;

  const greetingLabel = user?.name?.trim()
    ? `Happy Christmas to ${user.name.trim()}!`
    : 'Happy Christmas!';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden"
    >
      {/* Gentle Falling Snowflakes */}
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Subtle Bottom Snow Accumulation (auto-clears every 10 mins) */}
      <div
        className="absolute bottom-0 left-0 right-0 transition-all duration-1000"
        style={{
          height: `${driftHeightPx}px`,
          background:
            'linear-gradient(to top, rgba(255,255,255,0.88) 0%, rgba(250,247,242,0.45) 65%, rgba(255,255,255,0) 100%)',
        }}
      />

      {/* Flying Snowball Arc when Santa tosses snow onto Snowman */}
      {isThrowing && snowballProgress > 0 && snowballProgress < 1 && (
        <div
          className="absolute w-5 h-5 rounded-full bg-white shadow-md border border-sky-100"
          style={{
            left: `${ballX}px`,
            top: `${ballY}px`,
            transform: 'translate(-50%, -50%)',
          }}
        />
      )}

      {/* Interactive Larger Santa Claus */}
      <div
        onClick={handleSantaClick}
        role="button"
        tabIndex={-1}
        title="Click Santa!"
        className="pointer-events-auto cursor-pointer absolute flex flex-col items-center group"
        style={{
          left: `${santaX}px`,
          top: `${santaY}px`,
          width: '150px',
        }}
      >
        {/* "Click me!" prompt or Warm Greeting Speech Bubble */}
        {santaSpeech ? (
          <div className="mb-1 px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold shadow-md whitespace-nowrap animate-bounce">
            {greetingLabel} 🎄
          </div>
        ) : (
          <div className="mb-1 px-2.5 py-0.5 rounded-full bg-white/95 text-rose-700 border border-rose-200 text-[11px] font-extrabold shadow-xs whitespace-nowrap group-hover:scale-105 transition-transform">
            Click me! 🎅
          </div>
        )}

        {/* Larger Smoothly Animated Santa SVG */}
        <svg
          viewBox="0 0 120 130"
          className="w-36 h-36 sm:w-40 sm:h-40 drop-shadow-md"
          style={{
            transform: `${santaFacingRight ? 'scaleX(1)' : 'scaleX(-1)'} translateY(${
              isScooping ? 6 : bodyBobY
            }px) ${isScooping ? 'rotate(6deg)' : ''}`,
          }}
        >
          <defs>
            <linearGradient id="santaSuit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </linearGradient>
            <linearGradient id="santaSkin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FED7AA" />
              <stop offset="100%" stopColor="#FDBA74" />
            </linearGradient>
          </defs>

          <ellipse cx="60" cy="124" rx="28" ry="5" fill="rgba(0,0,0,0.14)" />

          {/* Smoothly Striding Boots */}
          <g transform={`translate(${leftLegOffset}, ${Math.min(0, -leftLegOffset * 0.4)})`}>
            <rect x="42" y="102" width="13" height="18" rx="4" fill="#1C1917" />
            <ellipse cx="50" cy="120" rx="10" ry="5" fill="#0C0A09" />
          </g>
          <g transform={`translate(${rightLegOffset}, ${Math.min(0, -rightLegOffset * 0.4)})`}>
            <rect x="65" y="102" width="13" height="18" rx="4" fill="#1C1917" />
            <ellipse cx="73" cy="120" rx="10" ry="5" fill="#0C0A09" />
          </g>

          <ellipse cx="60" cy="82" rx="27" ry="26" fill="url(#santaSuit)" />
          <rect x="33" y="98" width="54" height="9" rx="4.5" fill="#FFFFFF" />
          <rect x="56" y="60" width="8" height="40" rx="4" fill="#FFFFFF" />

          <rect x="34" y="81" width="52" height="8" rx="2" fill="#1C1917" />
          <rect x="53" y="79" width="14" height="12" rx="2" fill="none" stroke="#FBBF24" strokeWidth="3" />

          <path d="M36 68 Q22 76 26 90" stroke="#9F1239" strokeWidth="11" strokeLinecap="round" fill="none" />
          <circle cx="26" cy="91" r="6" fill="#FFFFFF" />

          <g
            transform={
              isThrowing
                ? 'rotate(-55 78 68)'
                : isScooping
                ? 'rotate(35 78 68)'
                : isWalking
                ? `rotate(${strideSin * 12} 78 68)`
                : ''
            }
          >
            <path d="M78 68 Q96 74 96 86" stroke="#E11D48" strokeWidth="11" strokeLinecap="round" fill="none" />
            <circle cx="96" cy="87" r="6.5" fill="#15803D" />
            {santaPhase === 'WALK_TO_SNOWMAN' && (
              <circle cx="101" cy="83" r="8" fill="#FFFFFF" stroke="#E0F2FE" strokeWidth="1.5" />
            )}
          </g>

          <circle cx="60" cy="44" r="18" fill="url(#santaSkin)" />
          <circle cx="49" cy="47" r="3.5" fill="#FDA4AF" opacity="0.7" />
          <circle cx="71" cy="47" r="3.5" fill="#FDA4AF" opacity="0.7" />
          <circle cx="53" cy="41" r="2.2" fill="#1C1917" />
          <circle cx="67" cy="41" r="2.2" fill="#1C1917" />
          <circle cx="60" cy="46" r="3.5" fill="#FB7185" />

          <path d="M42 48 Q42 74 60 76 Q78 74 78 48 Q70 55 60 54 Q50 55 42 48 Z" fill="#FFFFFF" />
          <path d="M47 49 Q54 45 60 49 Q66 45 73 49 Q66 54 60 51 Q54 54 47 49 Z" fill="#F8FAFC" />

          <path d="M40 34 Q55 8 84 22 Q76 32 78 36 Z" fill="#E11D48" />
          <rect x="38" y="30" width="44" height="9" rx="4.5" fill="#FFFFFF" />
          <circle cx="85" cy="23" r="6" fill="#FFFFFF" />
        </svg>
      </div>

      {/* Interactive Throwable 2-Sphere Snowman Character */}
      <div
        onPointerDown={handleSnowmanPointerDown}
        onPointerMove={handleSnowmanPointerMove}
        onPointerUp={handleSnowmanPointerUp}
        onPointerCancel={handleSnowmanPointerUp}
        title="Drag & throw me!"
        className="pointer-events-auto cursor-grab active:cursor-grabbing absolute flex flex-col items-center touch-none"
        style={{
          left: `${snowmanPos.x}px`,
          top: `${snowmanPos.y}px`,
          width: '125px',
        }}
      >
        {snowmanSplash && (
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 flex gap-1.5 animate-ping">
            <span className="w-2.5 h-2.5 rounded-full bg-white shadow" />
            <span className="w-3 h-3 rounded-full bg-sky-100 shadow" />
            <span className="w-2.5 h-2.5 rounded-full bg-white shadow" />
          </div>
        )}

        <svg
          viewBox="0 0 120 135"
          className={`w-32 h-32 sm:w-36 sm:h-36 drop-shadow-md transition-transform ${
            snowmanSplash ? 'scale-105 -rotate-3' : ''
          }`}
        >
          <defs>
            <radialGradient id="snowSphere" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="75%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </radialGradient>
          </defs>

          <ellipse cx="60" cy="128" rx="32" ry="5" fill="rgba(0,0,0,0.14)" />

          <path d="M30 82 L10 68 M17 73 L12 62" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M90 82 L110 68 M103 73 L108 62" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />

          <circle cx="60" cy="95" r="31" fill="url(#snowSphere)" stroke="#E2E8F0" strokeWidth="1.5" />
          <circle cx="60" cy="84" r="3" fill="#1C1917" />
          <circle cx="60" cy="96" r="3" fill="#1C1917" />
          <circle cx="60" cy="108" r="3" fill="#1C1917" />

          <circle cx="60" cy="50" r="21" fill="url(#snowSphere)" stroke="#E2E8F0" strokeWidth="1.5" />

          <rect x="40" y="65" width="40" height="9" rx="4.5" fill="#DC2626" />
          <rect x="65" y="70" width="9" height="20" rx="3" fill="#B91C1C" />
          <line x1="65" y1="84" x2="74" y2="84" stroke="#FBBF24" strokeWidth="2.5" />

          <circle cx="52" cy="45" r="2.6" fill="#1C1917" />
          <circle cx="68" cy="45" r="2.6" fill="#1C1917" />
          <path d="M52 57 Q60 62 68 57" stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round" fill="none" />

          <polygon points="60,48 76,51 60,54" fill="#F97316" />

          <rect x="37" y="29" width="46" height="5" rx="2.5" fill="#1C1917" />
          <rect x="45" y="10" width="30" height="20" rx="3" fill="#292524" />
          <rect x="45" y="24" width="30" height="4" fill="#DC2626" />
        </svg>
      </div>
    </div>
  );
};
