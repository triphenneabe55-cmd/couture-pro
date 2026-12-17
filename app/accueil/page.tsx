"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import BarreNavigation from "@/components/BarreNavigation";

type Cmd = {
  id: string;
  client_id: string;
  type_vetement: string;
  date_livraison: string;
  statut: string;
  prix_total: number;
  reste_a_payer: number;
  created_at: string;
};

const STATUTS: Record<string, string> = {
  a_couper: "À couper",
  en_couture: "En couture",
  pret: "Prêt",
  livre: "Livré",
};

const argent = (n: number) => Number(n).toLocaleString("fr-FR") + " FCFA";
const dateFr = (d: string) => d.split("-").reverse().join("/");
const jourNum = (d: string) => Math.round(new Date(d + "T00:00:00Z").getTime() / 86400000);

function libelle(ecart: number) {
  if (ecart < 0) return `En retard de ${-ecart} jour${ecart < -1 ? "s" : ""}`;
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === 1) return "Demain";
  return `Dans ${ecart} jours`;
}

export default function Accueil() {
  const router = useRouter();
  const [atelier, setAtelier] = useState("");
  const [cmds, setCmds] = useState<Cmd[]>([]);
  const [noms, setNoms] = useState<Record<string, string>>({});
  const [charge, setCharge] = useState(false);
  const [onglet, setOnglet] = useState<"afaire" | "livrees">("afaire");
  const [tri, setTri] = useState<"date" | "creation">("date");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      const { data: a } = await supabase.from("ateliers").select("nom").single();
      setAtelier(a?.nom ?? "");
      const { data: c } = await supabase
        .from("commandes_solde")
        .select("id, client_id, type_vetement, date_livraison, statut, prix_total, reste_a_payer, created_at")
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

  const aujourdhui = jourNum(new Date().toISOString().slice(0, 10));
  const ecart = (c: Cmd) => jourNum(c.date_livraison) - aujourdhui;

  const enCours = cmds.filter((c) => c.statut !== "livre");
  const livrees = cmds.filter((c) => c.statut === "livre");
  const nbRetard = enCours.filter((c) => ecart(c) < 0).length;
  const nbSemaine = enCours.filter((c) => ecart(c) >= 0 && ecart(c) <= 7).length;
  const aEncaisser = cmds.reduce((s, c) => s + Number(c.reste_a_payer), 0);

  const afaireTriees = [...enCours].sort((a, b) =>
    tri === "date"
      ? a.date_livraison.localeCompare(b.date_livraison) || a.created_at.localeCompare(b.created_at)
      : b.created_at.localeCompare(a.created_at)
  );
  const livreesTriees = [...livrees].sort((a, b) =>
    b.date_livraison.localeCompare(a.date_livraison)
  );
  const liste = onglet === "afaire" ? afaireTriees : livreesTriees;

  const chip = (actif: boolean) =>
    `rounded-full border px-4 py-2 font-semibold ${
      actif ? "border-orange-700 bg-orange-700 text-white" : "border-gray-300"
    }`;

  function carte(c: Cmd) {
    const e = ecart(c);
    const livre = c.statut === "livre";
    const reste = Number(c.reste_a_payer);
    let texte = "";
    let couleur = "text-gray-600";
    if (livre) {
      texte = "Livrée";
      if (reste > 0) couleur = "text-orange-700";
    } else {
      texte = libelle(e);
      if (e < 0) couleur = "text-red-700";
      else if (e <= 7) couleur = "text-orange-700";
    }
    return (
      <Link
        key={c.id}
        href={`/clients/${c.client_id}/commande/${c.id}`}
        className="block rounded-lg border border-gray-200 bg-white p-3"
      >
        <div className="flex justify-between gap-2">
          <strong>
            {c.type_vetement} · {noms[c.client_id] ?? "Client"}
          </strong>
          <span className="text-sm">{STATUTS[c.statut] ?? c.statut}</span>
        </div>
        <div className="text-sm">
          <span className={`font-semibold ${couleur}`}>{texte}</span> · {dateFr(c.date_livraison)}
        </div>
        <div className="text-sm">
          Reste à payer : <strong>{argent(reste)}</strong>
        </div>
      </Link>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{atelier}</h1>
        <button className="underline" onClick={deconnexion}>Me déconnecter</button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="text-4xl font-bold">{nbSemaine}</div>
        <div className="text-gray-600">
          vêtement{nbSemaine > 1 ? "s" : ""} à rendre cette semaine
        </div>
      </div>
      <div className="flex gap-2">
        <div className="flex-1 rounded-xl border border-gray-200 bg-white p-3">
          <div className={`text-2xl font-bold ${nbRetard > 0 ? "text-red-700" : ""}`}>{nbRetard}</div>
          <div className="text-sm text-gray-600">en retard</div>
        </div>
        <div className="flex-1 rounded-xl border border-gray-200 bg-white p-3">
          <div className="text-xl font-bold text-orange-700">{argent(aEncaisser)}</div>
          <div className="text-sm text-gray-600">à encaisser</div>
        </div>
      </div>

      <div className="flex gap-2">
        <button className={chip(onglet === "afaire")} onClick={() => setOnglet("afaire")}>
          À faire ({enCours.length})
        </button>
        <button className={chip(onglet === "livrees")} onClick={() => setOnglet("livrees")}>
          Livrées ({livrees.length})
        </button>
      </div>

      {onglet === "afaire" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-gray-600">Trier par :</span>
          <button
            className={`rounded-full border px-3 py-1 font-semibold ${
              tri === "date" ? "border-orange-700 text-orange-700" : "border-gray-300"
            }`}
            onClick={() => setTri("date")}
          >
            Date de livraison
          </button>
          <button
            className={`rounded-full border px-3 py-1 font-semibold ${
              tri === "creation" ? "border-orange-700 text-orange-700" : "border-gray-300"
            }`}
            onClick={() => setTri("creation")}
          >
            Ordre de création
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {liste.map((c) => carte(c))}
        {liste.length === 0 && (
          <p className="text-gray-600">
            {onglet === "afaire"
              ? "Aucune commande à faire. Touchez « + Nouvelle commande »."
              : "Aucune commande livrée pour l'instant."}
          </p>
        )}
      </div>

      <BarreNavigation />
    </main>
  );
}