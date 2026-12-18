"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function BarreNavigation() {
  const chemin = usePathname();

  const onglet = (href: string, texte: string) => (
    <Link
      href={href}
      className={`flex-1 py-4 text-center font-semibold ${
               chemin === href || chemin.startsWith(href + "/") ? "text-encre" : "text-doux"
      }`}
    >
      {texte}
    </Link>
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-bordure bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md items-center px-3 pb-3">
        {onglet("/accueil", "Commandes")}
        <Link
          href="/nouvelle-commande"
          className="-mt-5 rounded-full bg-or px-5 py-4 text-center text-sm font-bold text-encre shadow-lg"
        >
          + Nouvelle commande
        </Link>
        {onglet("/clients", "Clients")}
      </div>
    </nav>
  );
}