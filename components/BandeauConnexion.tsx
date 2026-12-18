"use client";
import { useEffect, useState } from "react";

export default function BandeauConnexion() {
  const [enLigne, setEnLigne] = useState(true);

  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine);
    maj();
    window.addEventListener("online", maj);
    window.addEventListener("offline", maj);
    return () => {
      window.removeEventListener("online", maj);
      window.removeEventListener("offline", maj);
    };
  }, []);

  if (enLigne) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-50 bg-retard px-4 py-2 text-center text-sm font-semibold text-ivoire"
    >
      Pas de connexion. Vos saisies restent à l&apos;écran : enregistrez dès que le réseau revient.
    </div>
  );
}