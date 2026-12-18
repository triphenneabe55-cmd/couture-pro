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
  client_prevenu_le: string | null;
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
                .select("id, client_id, type_vetement, date_livraison, statut, prix_total, reste_a_payer, created_at, client_prevenu_le")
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

  if (!charge) return <main className="flex min-h-[60vh] animate-pulse items-center justify-center p-6 text-doux">Chargement...</main>;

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
    `min-h-11 rounded-full border px-4 font-semibold ${
      actif ? "border-encre bg-encre text-ivoire" : "border-doux text-encre"
    }`;
  const chipTri = (actif: boolean) =>
    `min-h-9 rounded-full border px-3 font-semibold ${
      actif ? "border-encre bg-encre text-ivoire" : "border-doux text-encre"
    }`;

  function carte(c: Cmd) {
    const e = ecart(c);
    const livre = c.statut === "livre";
    const reste = Number(c.reste_a_payer);
    let texte = "";
    let couleur = "text-doux";
    if (livre) {
      texte = "Livrée";
      if (reste > 0) couleur = "text-brun";
    } else {
      texte = libelle(e);
      if (e < 0) couleur = "text-retard";
      else if (e <= 7) couleur = "text-brun";
    }
    return (
      <Link
        key={c.id}
        href={`/clients/${c.client_id}/commande/${c.id}`}
        className="block rounded-2xl border border-bordure bg-white px-3.5 py-3"
      >
        <div className="flex justify-between gap-2">
          <strong>
            {c.type_vetement} · {noms[c.client_id] ?? "Client"}
          </strong>
          <span className="text-sm text-doux">{STATUTS[c.statut] ?? c.statut}</span>
        </div>
               <div className="text-sm">
          Reste à payer : <strong>{argent(reste)}</strong>
        </div>
        {c.statut === "pret" && !c.client_prevenu_le && (
          <div className="mt-1 text-sm font-bold text-brun">Client à prévenir</div>
        )}
      </Link>
    );
  }

  return (
    <div className="pb-28">
      <header className="rounded-b-3xl bg-encre text-ivoire">
        <div className="mx-auto max-w-md px-5 pb-5 pt-6">
          <div className="flex items-center justify-between">
            <h1 className="text-[22px] font-bold">{atelier}</h1>
            <button className="py-2 text-sm underline" onClick={deconnexion}>
              Me déconnecter
            </button>
          </div>

          <div className="mt-3">
            <div className="text-6xl font-bold leading-none text-or">{nbSemaine}</div>
            <div className="mt-1 text-base">
              vêtement{nbSemaine > 1 ? "s" : ""} à rendre cette semaine
            </div>
          </div>

          <div className="mt-4 flex gap-2.5">
            <div className="flex-1 rounded-xl bg-nuit px-3 py-2.5">
              <div className={`text-[22px] font-bold ${nbRetard > 0 ? "text-corail" : ""}`}>
                {nbRetard}
              </div>
              <div className="text-[13px]">en retard</div>
            </div>
            <div className="flex-[1.5] rounded-xl bg-nuit px-3 py-2.5">
              <div className="text-xl font-bold">{argent(aEncaisser)}</div>
              <div className="text-[13px]">à encaisser</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col gap-3 px-5 pt-4">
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
            <span className="text-doux">Trier par :</span>
            <button className={chipTri(tri === "date")} onClick={() => setTri("date")}>
              Date de livraison
            </button>
            <button className={chipTri(tri === "creation")} onClick={() => setTri("creation")}>
              Création
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {liste.map((c) => carte(c))}
          {liste.length === 0 && (
            <p className="text-doux">
              {onglet === "afaire"
                ? "Aucune commande à faire. Touchez « + Nouvelle commande »."
                : "Aucune commande livrée pour l'instant."}
            </p>
          )}
        </div>
      </main>

      <BarreNavigation />
    </div>
  );
}