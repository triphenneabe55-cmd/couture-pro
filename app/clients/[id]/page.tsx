"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const MESURES: Record<string, string[]> = {
  Chemise: ["Épaules", "Tour de poitrine", "Tour de taille", "Longueur de manche", "Longueur de chemise", "Tour de cou"],
  Pantalon: ["Tour de taille", "Tour de hanches", "Entrejambe", "Longueur de pantalon", "Tour de cuisse", "Bas de jambe"],
  Robe: ["Épaules", "Tour de poitrine", "Tour de taille", "Tour de hanches", "Longueur de robe", "Longueur de manche"],
  Boubou: ["Épaules", "Tour de poitrine", "Longueur de boubou", "Longueur de manche", "Tour de cou"],
};

type Mesure = {
  id: string;
  type_vetement: string;
  date_prise: string;
  valeurs: Record<string, number>;
  remarques: string | null;
};
type Commande = {
  id: string;
  type_vetement: string;
  date_livraison: string;
  statut: string;
  prix_total: number;
  reste_a_payer: number;
};

const STATUTS: Record<string, string> = {
  a_couper: "À couper",
  en_couture: "En couture",
  essayage: "Essayage",
  pret: "Prêt",
  livre: "Livré",
};

 function FicheClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [atelierId, setAtelierId] = useState("");
  const [client, setClient] = useState<{ nom: string; telephone: string | null } | null>(null);
  const [historique, setHistorique] = useState<Mesure[]>([]);
  const [type, setType] = useState("Chemise");
  const [valeurs, setValeurs] = useState<Record<string, string>>({});
  const [remarques, setRemarques] = useState("");
  const [msg, setMsg] = useState("");
  const [commandes, setCommandes] = useState<Commande[]>([]);

  const choisirType = useCallback((t: string, hist: Mesure[]) => {
    setType(t);
    const derniere = hist.find((m) => m.type_vetement === t);
    const v: Record<string, string> = {};
    MESURES[t].forEach((nom) => {
      v[nom] = derniere?.valeurs[nom]?.toString() ?? "";
    });
    setValeurs(v);
    setRemarques(derniere?.remarques ?? "");
  }, []);

  const charger = useCallback(async () => {
    const { data } = await supabase
      .from("mesures")
      .select("id, type_vetement, date_prise, valeurs, remarques")
      .eq("client_id", id)
      .order("date_prise", { ascending: false });
    const hist = (data ?? []) as Mesure[];
    setHistorique(hist);
    return hist;
  }, [id]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      setAtelierId(data.session.user.id);
      const { data: c } = await supabase
        .from("clients")
        .select("nom, telephone")
        .eq("id", id)
        .single();
      setClient(c);
      const hist = await charger();
      choisirType("Chemise", hist);
    });
  }, [id, router, charger, choisirType]);
    useEffect(() => {
    supabase
      .from("commandes_solde")
      .select("id, type_vetement, date_livraison, statut, prix_total, reste_a_payer")
      .eq("client_id", id)
      .order("date_livraison")
      .then(({ data }) => setCommandes((data ?? []) as Commande[]));
  }, [id]);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const nombres: Record<string, number> = {};
    for (const [nom, val] of Object.entries(valeurs)) {
      const n = parseFloat(val.replace(",", "."));
      if (!isNaN(n)) nombres[nom] = n;
    }
    if (Object.keys(nombres).length === 0) return setMsg("Entrez au moins une mesure.");
    const { error } = await supabase.from("mesures").insert({
      atelier_id: atelierId,
      client_id: id,
      type_vetement: type,
      valeurs: nombres,
      remarques: remarques || null,
    });
    if (error) return setMsg(error.message);
    await charger();
    setMsg("Mesures enregistrées.");
  }

  if (!client) return <main className="p-6">Chargement...</main>;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <Link href="/clients" className="underline">← Mes clients</Link>
      <div>
        <h1 className="text-2xl font-bold">{client.nom}</h1>
        <p className="text-gray-600">{client.telephone ?? "Pas de téléphone"}</p>
      </div>
      
      <Link href={`/clients/${id}/commande`}
        className="rounded-lg bg-orange-700 p-3 text-center text-lg font-semibold text-white">
        Nouvelle commande
      </Link>

      <h2 className="text-lg font-semibold">Commandes</h2>
            <ul className="flex flex-col gap-2">
        {commandes.map((c) => (
          <li key={c.id}>
            <Link href={`/clients/${id}/commande/${c.id}`}
              className="block rounded-lg border border-gray-200 p-3">
              <div className="flex justify-between">
                <strong>{c.type_vetement}</strong>
                <span>{STATUTS[c.statut] ?? c.statut}</span>
              </div>
              <div className="text-sm text-gray-600">
                Livraison : {c.date_livraison.split("-").reverse().join("/")}
              </div>
              <div className="text-sm">
                Prix : {Number(c.prix_total).toLocaleString("fr-FR")} FCFA · Reste à payer :{" "}
                <strong>{Number(c.reste_a_payer).toLocaleString("fr-FR")} FCFA</strong>
              </div>
            </Link>
          </li>
        ))}
        {commandes.length === 0 && <li className="text-gray-600">Aucune commande.</li>}
      </ul>

      <div className="flex flex-wrap gap-2">
        {Object.keys(MESURES).map((t) => (
          <button key={t} type="button" onClick={() => choisirType(t, historique)}
            className={`rounded-full border px-4 py-2 font-semibold ${
              t === type ? "border-orange-700 bg-orange-700 text-white" : "border-gray-300"
            }`}>
            {t}
          </button>
        ))}
      </div>

      <form onSubmit={enregistrer} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Mesures : {type} (en cm)</h2>
        <div className="grid grid-cols-2 gap-3">
          {MESURES[type].map((nom) => (
            <label key={nom} className="flex flex-col gap-1 text-sm text-gray-600">
              {nom}
              <input inputMode="decimal"
                className="rounded-lg border border-gray-300 p-3 text-lg font-semibold text-black"
                value={valeurs[nom] ?? ""}
                onChange={(e) => setValeurs({ ...valeurs, [nom]: e.target.value })} />
            </label>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm text-gray-600">
          Remarques
          <textarea className="rounded-lg border border-gray-300 p-3 text-base text-black"
            rows={2} value={remarques} onChange={(e) => setRemarques(e.target.value)} />
        </label>
        <button className="rounded-lg bg-orange-700 p-3 text-lg font-semibold text-white">
          Enregistrer les mesures
        </button>
        {msg && <p className="font-semibold text-gray-800">{msg}</p>}
      </form>

      <h2 className="text-lg font-semibold">Historique</h2>
      <ul className="flex flex-col gap-2">
        {historique.map((m) => (
          <li key={m.id} className="rounded-lg border border-gray-200 p-3">
            <div className="font-semibold">
              {m.type_vetement} · {m.date_prise.split("-").reverse().join("/")}
            </div>
            <div className="text-sm text-gray-600">
              {Object.entries(m.valeurs).map(([k, v]) => `${k} ${v}`).join(" · ")}
            </div>
            {m.remarques && <div className="text-sm italic">{m.remarques}</div>}
          </li>
        ))}
        {historique.length === 0 && <li className="text-gray-600">Aucune mesure enregistrée.</li>}
      </ul>
    </main>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<main className="p-6">Chargement...</main>}>
      <FicheClient />
    </Suspense>
  );
}