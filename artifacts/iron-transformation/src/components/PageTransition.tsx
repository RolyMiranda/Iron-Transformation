import { useLocation } from "wouter";

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  return (
    <div key={location} className="page-transition min-h-full">
      <div className="page-transition__line" aria-hidden="true" />
      {children}
    </div>
  );
}