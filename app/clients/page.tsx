"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import BarreNavigation from "@/components/BarreNavigation";

type Client = { id: string; nom: string; telephone: string | null };

export default function Clients() {
  const router = useRouter();
  const [atelier, setAtelier] = useState("");
  const [atelierId, setAtelierId] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [nom, setNom] = useState("");
  const [tel, setTel] = useState("");
  const [recherche, setRecherche] = useState("");
  const [msg, setMsg] = useState("");

  const charger = useCallback(async () => {
    const { data } = await supabase
      .from("clients")
      .select("id, nom, telephone")
      .order("nom");
    setClients(data ?? []);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      setAtelierId(data.session.user.id);
      const { data: a } = await supabase.from("ateliers").select("nom").single();
      setAtelier(a?.nom ?? "");
      charger();
    });
  }, [router, charger]);

  async function ajouter(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const { error } = await supabase
      .from("clients")
      .insert({ atelier_id: atelierId, nom, telephone: tel || null });
    if (error) return setMsg(error.message);
    setNom("");
    setTel("");
    charger();
  }

  async function deconnexion() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const visibles = clients.filter((c) =>
    c.nom.toLowerCase().includes(recherche.toLowerCase())
  );
  const champ = "w-full rounded-lg border border-gray-300 p-3 text-lg";

  return (
        <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{atelier}</h1>
        <button className="underline" onClick={deconnexion}>Me déconnecter</button>
      </div>

      <form onSubmit={ajouter} className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4">
        <h2 className="text-lg font-semibold">Nouveau client</h2>
        <input className={champ} placeholder="Nom du client" value={nom}
          onChange={(e) => setNom(e.target.value)} required />
        <input className={champ} type="tel" placeholder="Téléphone (WhatsApp)" value={tel}
          onChange={(e) => setTel(e.target.value)} />
        <button className="rounded-lg bg-orange-700 p-3 text-lg font-semibold text-white">
          Ajouter le client
        </button>
        {msg && <p className="text-red-700">{msg}</p>}
      </form>

      <input className={champ} placeholder="Chercher un client..." value={recherche}
        onChange={(e) => setRecherche(e.target.value)} />

      <h2 className="text-lg font-semibold">Mes clients ({visibles.length})</h2>
      <ul className="flex flex-col gap-2">
        {visibles.map((c) => (
                    <li key={c.id}>
            <Link href={`/clients/${c.id}`} className="block rounded-lg border border-gray-200 p-3">
              <div className="text-lg font-semibold">{c.nom}</div>
              <div className="text-gray-600">{c.telephone ?? "Pas de téléphone"}</div>
            </Link>
          </li>
        ))}
        {visibles.length === 0 && <li className="text-gray-600">Aucun client pour l'instant.</li>}
      </ul>
            <BarreNavigation />
    </main>
  );
}