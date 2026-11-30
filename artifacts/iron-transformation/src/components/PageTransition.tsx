import { createPortal } from "react-dom";
import { useLocation } from "wouter";

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const transitionLine =
    typeof document === "undefined"
      ? null
      : createPortal(
          <div className="page-transition__line" aria-hidden="true" />,
          document.body,
          `transition-line-${location}`,
        );

  return (
    <>
      {transitionLine}
      <div key={`transition-content-${location}`} className="page-transition min-h-full">
        {children}
      </div>
    </>
  );
}
