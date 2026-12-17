"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function BarreNavigation() {
  const chemin = usePathname();

  const onglet = (href: string, texte: string) => (
    <Link
      href={href}
      className={`flex-1 py-4 text-center font-semibold ${
        chemin === href ? "text-orange-700" : "text-gray-600"
      }`}
    >
      {texte}
    </Link>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-center">
        {onglet("/accueil", "Commandes")}
        <Link
          href="/nouvelle-commande"
          className="-mt-6 rounded-full bg-orange-700 px-5 py-4 text-center text-sm font-bold text-white shadow-lg"
        >
          + Nouvelle commande
        </Link>
        {onglet("/clients", "Clients")}
      </div>
    </nav>
  );
}