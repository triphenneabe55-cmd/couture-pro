"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BarreNavigation from "@/components/BarreNavigation";

type Client = { id: string; nom: string; telephone: string | null };

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Clients() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [recherche, setRecherche] = useState("");
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      const { data: c } = await supabase
        .from("clients")
        .select("id, nom, telephone")
        .order("nom");
      setClients((c ?? []) as Client[]);
      setCharge(true);
    });
  }, [router]);

  if (!charge) return <main className="flex min-h-[60vh] animate-pulse items-center justify-center p-6 text-doux">Chargement...</main>;

  const visibles = clients.filter((c) =>
    norm(c.nom).includes(norm(recherche.trim()))
  );

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pb-28">
      <h1 className="text-2xl font-bold">Clients ({clients.length})</h1>

      <input
        className="w-full rounded-lg border border-doux bg-white p-3 text-lg text-encre"
        placeholder="Chercher un client..."
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
      />

      <ul className="flex flex-col gap-2">
        {visibles.map((c) => (
          <li key={c.id}>
            <Link
              href={`/clients/${c.id}`}
              className="block rounded-lg border border-bordure bg-white p-3"
            >
              <div className="text-lg font-semibold">{c.nom}</div>
              <div className="text-doux">{c.telephone ?? "Pas de téléphone"}</div>
            </Link>
          </li>
        ))}
        {visibles.length === 0 && (
          <li className="text-doux">
            {clients.length === 0
              ? "Aucun client. Les clients se créent avec « + Nouvelle commande »."
              : "Aucun client ne correspond à cette recherche."}
          </li>
        )}
      </ul>

      <BarreNavigation />
    </main>
  );
}