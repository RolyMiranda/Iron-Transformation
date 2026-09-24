import { useEffect, useState } from 'react';
import { Current } from './mockups/appointments/Current';
import { FullWidth } from './mockups/appointments/FullWidth';

const previews = {
  'appointments/Current': Current,
  'appointments/FullWidth': FullWidth,
};

function getPreviewPath() {
  return window.location.hash.replace(/^#\/?/, '').replace(/\/$/, '');
}

export default function App() {
  const [previewPath, setPreviewPath] = useState(getPreviewPath);

  useEffect(() => {
    const updatePath = () => setPreviewPath(getPreviewPath());
    window.addEventListener('hashchange', updatePath);
    return () => window.removeEventListener('hashchange', updatePath);
  }, []);

  const Preview = previews[previewPath as keyof typeof previews];

  if (!Preview) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-8 text-center text-foreground">
        <p>Selecciona una vista de invitaciones desde el lienzo.</p>
      </main>
    );
  }

  return <Preview />;
}