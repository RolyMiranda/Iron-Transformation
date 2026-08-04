import { useEffect, useState } from "react";

const logoPath = "/logo.png";

export default function BrandLoader() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exitTimer = window.setTimeout(() => setExiting(true), reducedMotion ? 250 : 850);
    const hideTimer = window.setTimeout(() => setVisible(false), reducedMotion ? 400 : 1250);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`brand-loader fixed inset-0 z-[100] flex items-center justify-center bg-[#211f1b] ${
        exiting ? "brand-loader--exit" : ""
      }`}
      aria-label="Loading Iron Transformation"
      role="status"
    >
      <div className="brand-loader__grid absolute inset-0 opacity-30" aria-hidden="true" />
      <div className="brand-loader__beam absolute left-0 right-0 top-1/2 h-px bg-primary/55" aria-hidden="true" />
      <div className="relative flex w-[min(82vw,360px)] flex-col items-center">
        <div className="brand-loader__bracket absolute -inset-5 border border-primary/25" aria-hidden="true" />
        <div className="brand-loader__bracket brand-loader__bracket--inner absolute -inset-2 border border-primary/45" aria-hidden="true" />
        <div className="relative bg-[#fffdf8] px-5 py-3 shadow-[0_0_50px_rgba(198,166,100,0.12)]">
          <img src={logoPath} alt="Iron Transformation" className="h-16 w-auto object-contain sm:h-20" />
        </div>
        <div className="mt-9 w-full">
          <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.28em] text-primary">
            <span>Ironwork / Studio</span>
            <span className="brand-loader__dots">///</span>
          </div>
          <div className="h-1 overflow-hidden bg-[#4a4238]">
            <div className="brand-loader__progress h-full bg-primary" />
          </div>
          <p className="mt-3 text-center text-[10px] uppercase tracking-[0.32em] text-[#a9a096]">
            Shaping something lasting
          </p>
        </div>
      </div>
    </div>
  );
}