"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const STYLES: Record<string, string[]> = {
  Chemise: ["Col", "Manches", "Poches"],
  Pantalon: ["Coupe", "Poches", "Ceinture"],
  Robe: ["Encolure", "Manches", "Longueur"],
  Boubou: ["Broderie", "Encolure", "Manches"],
};

const MODES = [
  { id: "especes", nom: "Espèces" },
  { id: "orange_money", nom: "Orange Money" },
  { id: "wave", nom: "Wave" },
  { id: "mtn_money", nom: "MTN Money" },
];

const argent = (n: number) => n.toLocaleString("fr-FR") + " FCFA";
const nombre = (t: string) => parseInt(t.replace(/\s/g, ""), 10) || 0;

function NouvelleCommande() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [atelierId, setAtelierId] = useState("");
  const [clientNom, setClientNom] = useState("");
  const [type, setType] = useState("Chemise");
  const [style, setStyle] = useState<Record<string, string>>({});
  const [tissu, setTissu] = useState("");
  const [prix, setPrix] = useState("");
  const [paiement, setPaiement] = useState<"avance" | "total" | "reception">("avance");
  const [avance, setAvance] = useState("");
  const [mode, setMode] = useState("especes");
  const [livraison, setLivraison] = useState("");
  const [mesure, setMesure] = useState<{ id: string; date_prise: string } | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      setAtelierId(data.session.user.id);
      const { data: c } = await supabase.from("clients").select("nom").eq("id", id).single();
      setClientNom(c?.nom ?? "");
    });
  }, [id, router]);

  useEffect(() => {
    supabase
      .from("mesures")
      .select("id, date_prise")
      .eq("client_id", id)
      .eq("type_vetement", type)
      .order("date_prise", { ascending: false })
      .limit(1)
      .then(({ data }) => setMesure(data?.[0] ?? null));
  }, [id, type]);

  const prixNum = nombre(prix);
  const avanceNum = nombre(avance);
  const montantPaye = paiement === "total" ? prixNum : paiement === "avance" ? avanceNum : 0;
  const reste = prixNum - montantPaye;

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (prixNum <= 0) return setMsg("Entrez le prix total.");
    if (paiement === "avance" && (avanceNum <= 0 || avanceNum > prixNum)) {
      return setMsg("L'avance doit être comprise entre 1 FCFA et le prix total.");
    }
    const { data: cmd, error } = await supabase
      .from("commandes")
      .insert({
        atelier_id: atelierId,
        client_id: id,
        mesure_id: mesure?.id ?? null,
        type_vetement: type,
        style,
        tissu: tissu || null,
        prix_total: prixNum,
        date_livraison: livraison,
      })
      .select("id")
      .single();
    if (error || !cmd) return setMsg(error?.message ?? "Erreur inconnue.");

    if (montantPaye > 0) {
      const { error: e2 } = await supabase
        .from("paiements")
        .insert({ atelier_id: atelierId, commande_id: cmd.id, montant: montantPaye, mode });
      if (e2) return setMsg("Commande enregistrée, mais le paiement a échoué : " + e2.message);
    }
    router.push(`/clients/${id}/commande/${cmd.id}`);
  }

  const champ = "w-full rounded-lg border border-gray-300 p-3 text-lg";
  const bouton = (actif: boolean) =>
    `rounded-lg border-2 p-3 text-left font-semibold ${
      actif ? "border-orange-700" : "border-gray-200"
    }`;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <Link href={`/clients/${id}`} className="underline">← {clientNom || "Client"}</Link>
      <h1 className="text-2xl font-bold">Nouvelle commande</h1>

      <form onSubmit={enregistrer} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {Object.keys(STYLES).map((t) => (
            <button key={t} type="button"
              onClick={() => { setType(t); setStyle({}); }}
              className={`rounded-full border px-4 py-2 font-semibold ${
                t === type ? "border-orange-700 bg-orange-700 text-white" : "border-gray-300"
              }`}>
              {t}
            </button>
          ))}
        </div>

        {mesure ? (
          <p className="text-sm text-gray-600">
            Mesures utilisées : prises le {mesure.date_prise.split("-").reverse().join("/")}.
          </p>
        ) : (
          <p className="text-sm text-red-700">
            Aucune mesure enregistrée pour ce vêtement.{" "}
            <Link href={`/clients/${id}`} className="underline">Ajouter les mesures</Link>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {STYLES[type].map((nom) => (
            <label key={nom} className="flex flex-col gap-1 text-sm text-gray-600">
              {nom}
              <input className="rounded-lg border border-gray-300 p-3 text-lg text-black"
                value={style[nom] ?? ""}
                onChange={(e) => setStyle({ ...style, [nom]: e.target.value })} />
            </label>
          ))}
        </div>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          Tissu
          <input className={champ + " text-black"} placeholder="Ex. bazin bleu" value={tissu}
            onChange={(e) => setTissu(e.target.value)} />
        </label>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          Prix total (FCFA)
          <input className={champ + " font-semibold text-black"} inputMode="numeric"
            placeholder="15000" value={prix}
            onChange={(e) => setPrix(e.target.value.replace(/\D/g, ""))} required />
        </label>

        <div className="flex flex-col gap-2">
          <button type="button" className={bouton(paiement === "avance")} onClick={() => setPaiement("avance")}>
            Avance
          </button>
          <button type="button" className={bouton(paiement === "total")} onClick={() => setPaiement("total")}>
            Paiement total
          </button>
          <button type="button" className={bouton(paiement === "reception")} onClick={() => setPaiement("reception")}>
            À la réception
          </button>
        </div>

        {paiement === "avance" && (
          <label className="flex flex-col gap-1 text-sm text-gray-600">
            Montant de l'avance (FCFA)
            <input className={champ + " text-black"} inputMode="numeric" placeholder="5000"
              value={avance}
              onChange={(e) => setAvance(e.target.value.replace(/\D/g, ""))} />
          </label>
        )}

        {montantPaye > 0 && (
          <label className="flex flex-col gap-1 text-sm text-gray-600">
            Mode de paiement
            <select className={champ + " text-black"} value={mode} onChange={(e) => setMode(e.target.value)}>
              {MODES.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
          </label>
        )}

        <div className="flex items-center justify-between rounded-xl border border-gray-200 p-4 text-lg">
          <span>Reste à payer</span>
          <strong className="text-xl text-orange-700">{argent(reste)}</strong>
        </div>

        <label className="flex flex-col gap-1 text-sm text-gray-600">
          Date de livraison
          <input type="date" className={champ + " text-black"} value={livraison}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setLivraison(e.target.value)} required />
        </label>

        <button className="rounded-lg bg-orange-700 p-3 text-lg font-semibold text-white">
          Enregistrer la commande
        </button>
        {msg && <p className="font-semibold text-red-700">{msg}</p>}
      </form>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="p-6">Chargement...</main>}>
      <NouvelleCommande />
    </Suspense>
  );
}