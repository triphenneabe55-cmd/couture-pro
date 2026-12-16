"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Cmd = {
  id: string;
  client_id: string;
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

const argent = (n: number) => Number(n).toLocaleString("fr-FR") + " FCFA";
const dateFr = (d: string) => d.split("-").reverse().join("/");

function ajouterJours(d: string, n: number) {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

function Section({
  titre,
  items,
  noms,
  couleur,
}: {
  titre: string;
  items: Cmd[];
  noms: Record<string, string>;
  couleur: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className={`text-lg font-semibold ${couleur}`}>
        {titre} ({items.length})
      </h2>
      {items.map((c) => (
        <Link
          key={c.id}
          href={`/clients/${c.client_id}/commande/${c.id}`}
          className="block rounded-lg border border-gray-200 p-3"
        >
          <div className="flex justify-between gap-2">
            <strong>
              {c.type_vetement} · {noms[c.client_id] ?? "Client"}
            </strong>
            <span className="text-sm">{STATUTS[c.statut] ?? c.statut}</span>
          </div>
          <div className="text-sm text-gray-600">Livraison : {dateFr(c.date_livraison)}</div>
          <div className="text-sm">
            Reste à payer : <strong>{argent(c.reste_a_payer)}</strong>
          </div>
        </Link>
      ))}
    </section>
  );
}

export default function Accueil() {
  const router = useRouter();
  const [atelier, setAtelier] = useState("");
  const [cmds, setCmds] = useState<Cmd[]>([]);
  const [noms, setNoms] = useState<Record<string, string>>({});
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      const { data: a } = await supabase.from("ateliers").select("nom").single();
      setAtelier(a?.nom ?? "");
      const { data: c } = await supabase
        .from("commandes_solde")
        .select("id, client_id, type_vetement, date_livraison, statut, prix_total, reste_a_payer")
        .order("date_livraison")
        .limit(500);
      const { data: cl } = await supabase.from("clients").select("id, nom");
      const n: Record<string, string> = {};
      (cl ?? []).forEach((x: { id: string; nom: string }) => {
        n[x.id] = x.nom;
      });
      setNoms(n);
      setCmds((c ?? []) as Cmd[]);
      setCharge(true);
    });
  }, [router]);

  async function deconnexion() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (!charge) return <main className="p-6">Chargement...</main>;

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const dans7 = ajouterJours(aujourdhui, 7);
  const enCours = cmds.filter((c) => c.statut !== "livre");
  const retard = enCours.filter((c) => c.date_livraison < aujourdhui);
  const semaine = enCours.filter(
    (c) => c.date_livraison >= aujourdhui && c.date_livraison <= dans7
  );
  const plusTard = enCours.filter((c) => c.date_livraison > dans7);
  const solde = cmds.filter((c) => c.statut === "livre" && Number(c.reste_a_payer) > 0);
  const aEncaisser = cmds.reduce((s, c) => s + Number(c.reste_a_payer), 0);

  const carte = "flex-1 rounded-xl border border-gray-200 bg-white p-3";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{atelier}</h1>
        <button className="underline" onClick={deconnexion}>Me déconnecter</button>
      </div>

      <div className="flex gap-2">
        <div className={carte}>
          <div className="text-2xl font-bold text-red-700">{retard.length}</div>
          <div className="text-sm text-gray-600">en retard</div>
        </div>
        <div className={carte}>
          <div className="text-2xl font-bold">{semaine.length}</div>
          <div className="text-sm text-gray-600">à livrer cette semaine</div>
        </div>
      </div>
      <div className={carte}>
        <div className="text-2xl font-bold text-orange-700">{argent(aEncaisser)}</div>
        <div className="text-sm text-gray-600">à encaisser (restes à payer)</div>
      </div>

      <Link href="/clients"
        className="rounded-lg bg-orange-700 p-3 text-center text-lg font-semibold text-white">
        Nouvelle commande (choisir un client)
      </Link>
      <Link href="/clients" className="text-center underline">Mes clients</Link>

      <Section titre="En retard" items={retard} noms={noms} couleur="text-red-700" />
      <Section titre="Cette semaine" items={semaine} noms={noms} couleur="" />
      <Section titre="Plus tard" items={plusTard} noms={noms} couleur="" />
      <Section titre="Livrées, solde à encaisser" items={solde} noms={noms} couleur="text-orange-700" />

      {cmds.length === 0 && <p className="text-gray-600">Aucune commande pour l'instant.</p>}
    </main>
  );
}