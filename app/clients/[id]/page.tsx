"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BarreNavigation from "@/components/BarreNavigation";

type Client = { nom: string; telephone: string | null };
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
  reste_a_payer: number;
};

const STATUTS: Record<string, string> = {
  a_couper: "À couper",
  en_couture: "En couture",
  pret: "Prêt",
  livre: "Livré",
};

const argent = (n: number) => Number(n).toLocaleString("fr-FR") + " FCFA";
const dateFr = (d: string) => d.split("-").reverse().join("/");

function chiffresTel(t: string | null): string | null {
  if (!t) return null;
  const c = t.replace(/\D/g, "");
  if (c.length === 10) return "225" + c;
  if (c.length === 13 && c.startsWith("225")) return c;
  return null;
}

function FicheClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [client, setClient] = useState<Client | null>(null);
  const [mesures, setMesures] = useState<Mesure[]>([]);
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [edition, setEdition] = useState(false);
  const [nom, setNom] = useState("");
  const [tel, setTel] = useState("");
  const [msg, setMsg] = useState("");

  const charger = useCallback(async () => {
    const { data: c } = await supabase
      .from("clients")
      .select("nom, telephone")
      .eq("id", id)
      .single();
    setClient(c as Client | null);

    const { data: m } = await supabase
      .from("mesures")
      .select("id, type_vetement, date_prise, valeurs, remarques")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .order("date_prise", { ascending: false });
    const vus = new Set<string>();
    const dernieres: Mesure[] = [];
    ((m ?? []) as Mesure[]).forEach((x) => {
      if (!vus.has(x.type_vetement)) {
        vus.add(x.type_vetement);
        dernieres.push(x);
      }
    });
    setMesures(dernieres);

    const { data: k } = await supabase
      .from("commandes_solde")
      .select("id, type_vetement, date_livraison, statut, reste_a_payer")
      .eq("client_id", id);
    const liste = (k ?? []) as Commande[];
    const enCours = liste
      .filter((x) => x.statut !== "livre")
      .sort((a, b) => a.date_livraison.localeCompare(b.date_livraison));
    const livrees = liste
      .filter((x) => x.statut === "livre")
      .sort((a, b) => b.date_livraison.localeCompare(a.date_livraison));
    setCommandes([...enCours, ...livrees]);
  }, [id]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      charger();
    });
  }, [router, charger]);

  function commencerEdition() {
    setNom(client?.nom ?? "");
    setTel(client?.telephone ?? "");
    setMsg("");
    setEdition(true);
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!nom.trim()) return setMsg("Le nom est obligatoire.");
    const c = chiffresTel(tel);
    if (!c) return setMsg("Numéro invalide : entrez les 10 chiffres (par exemple 01 41 62 79 58).");
    const { error } = await supabase
      .from("clients")
      .update({ nom: nom.trim(), telephone: "+" + c })
      .eq("id", id);
    if (error) return setMsg(error.message);
    setEdition(false);
    await charger();
  }

  if (!client) return <main className="flex min-h-[60vh] animate-pulse items-center justify-center p-6 text-doux">Chargement...</main>;

  const num = chiffresTel(client.telephone);
  const champ = "w-full rounded-lg border border-doux p-3 text-lg text-encre";
  const bouton =
    "flex-1 rounded-lg border-2 border-encre p-3 text-center font-semibold";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pb-28">
      <Link href="/clients" className="underline">← Clients</Link>

      {edition ? (
        <form onSubmit={enregistrer} className="flex flex-col gap-3 rounded-xl border border-bordure bg-white p-4">
          <h1 className="text-xl font-bold">Modifier le client</h1>
          <label className="flex flex-col gap-1 text-sm text-doux">
            Nom
            <input className={champ} value={nom} onChange={(e) => setNom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-doux">
            Téléphone
            <input className={champ} type="tel" inputMode="tel" value={tel}
              onChange={(e) => setTel(e.target.value)} />
          </label>
          {msg && <p className="font-semibold text-retard">{msg}</p>}
          <div className="flex gap-2">
            <button type="button" className={bouton} onClick={() => setEdition(false)}>
              Annuler
            </button>
            <button className="flex-1 rounded-lg bg-encre p-3 font-semibold text-ivoire">
              Enregistrer
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold">{client.nom}</h1>
              <p className="text-doux">{client.telephone ?? "Pas de téléphone"}</p>
            </div>
            <button className="py-2 underline" onClick={commencerEdition}>Modifier</button>
          </div>
          {num && (
            <div className="flex gap-2">
              <a href={`tel:+${num}`} className={bouton}>Appeler</a>
              <a href={`https://wa.me/${num}`} target="_blank" rel="noopener noreferrer"
                className={bouton}>
                WhatsApp
              </a>
            </div>
          )}
        </div>
      )}

      <Link href={`/nouvelle-commande?client=${id}`}
        className="rounded-lg bg-encre p-3 text-center text-lg font-semibold text-ivoire">
        Nouvelle commande pour ce client
      </Link>

      <h2 className="text-lg font-semibold">Dernières mesures</h2>
      <div className="flex flex-col gap-2">
        {mesures.map((m) => (
          <div key={m.id} className="rounded-lg border border-bordure bg-white p-3">
            <div className="font-semibold">
              {m.type_vetement} · {dateFr(m.date_prise)}
            </div>
            <div className="text-sm text-doux">
              {Object.entries(m.valeurs).map(([k, v]) => `${k} ${v}`).join(" · ")}
            </div>
            {m.remarques && <div className="text-sm italic">{m.remarques}</div>}
          </div>
        ))}
        {mesures.length === 0 && <p className="text-doux">Aucune mesure enregistrée.</p>}
      </div>

      <h2 className="text-lg font-semibold">Commandes ({commandes.length})</h2>
      <div className="flex flex-col gap-2">
        {commandes.map((c) => (
          <Link key={c.id} href={`/clients/${id}/commande/${c.id}`}
            className="block rounded-lg border border-bordure bg-white p-3">
            <div className="flex justify-between gap-2">
              <strong>{c.type_vetement}</strong>
              <span className="text-sm text-doux">{STATUTS[c.statut] ?? c.statut}</span>
            </div>
            <div className="text-sm">Livraison : {dateFr(c.date_livraison)}</div>
            <div className="text-sm">
              Reste à payer : <strong>{argent(Number(c.reste_a_payer))}</strong>
            </div>
          </Link>
        ))}
        {commandes.length === 0 && <p className="text-doux">Aucune commande.</p>}
      </div>

      <BarreNavigation />
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="flex min-h-[60vh] animate-pulse items-center justify-center p-6 text-doux">Chargement...</main>}>
      <FicheClient />
    </Suspense>
  );
}