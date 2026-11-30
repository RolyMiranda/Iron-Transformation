import { useEffect } from "react";

type AdminConfettiCelebrationProps = {
  onDone: () => void;
};

const COLORS = ["#c89b57", "#e38a4f", "#252321", "#788c69", "#b84b43"];
const PIECES = Array.from({ length: 72 }, (_, index) => ({
  left: `${(index * 37) % 101}%`,
  delay: `${(index % 10) * 0.04}s`,
  duration: `${1.9 + (index % 6) * 0.16}s`,
  drift: `${((index * 71) % 220) - 110}px`,
  spin: `${(index % 2 ? 1 : -1) * (360 + (index % 5) * 180)}deg`,
  width: `${6 + (index % 4) * 2}px`,
  height: `${8 + (index % 3) * 3}px`,
  color: COLORS[index % COLORS.length],
}));

export default function AdminConfettiCelebration({ onDone }: AdminConfettiCelebrationProps) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone();
      return;
    }
    const timeout = window.setTimeout(onDone, 3000);
    return () => window.clearTimeout(timeout);
  }, [onDone]);

  return (
    <div className="admin-confetti" aria-hidden="true">
      <style>{`
        .admin-confetti {
          position: fixed;
          inset: 0;
          z-index: 100;
          overflow: hidden;
          pointer-events: none;
        }
        .admin-confetti-piece {
          position: absolute;
          top: -16px;
          width: var(--confetti-width);
          height: var(--confetti-height);
          background: var(--confetti-color);
          opacity: 0;
          animation: admin-confetti-fall var(--confetti-duration) var(--confetti-delay) cubic-bezier(.2,.7,.35,1) forwards;
        }
        @keyframes admin-confetti-fall {
          0% { opacity: 0; transform: translate3d(0, -24px, 0) rotate(0deg); }
          12% { opacity: 1; }
          100% { opacity: 0; transform: translate3d(var(--confetti-drift), 108vh, 0) rotate(var(--confetti-spin)); }
        }
        @media (prefers-reduced-motion: reduce) {
          .admin-confetti { display: none; }
        }
      `}</style>
      {PIECES.map((piece, index) => (
        <span
          key={index}
          className="admin-confetti-piece"
          style={{
            left: piece.left,
            "--confetti-delay": piece.delay,
            "--confetti-duration": piece.duration,
            "--confetti-drift": piece.drift,
            "--confetti-spin": piece.spin,
            "--confetti-width": piece.width,
            "--confetti-height": piece.height,
            "--confetti-color": piece.color,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}