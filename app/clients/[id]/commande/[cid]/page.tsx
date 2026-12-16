"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Cmd = {
  id: string;
  type_vetement: string;
  tissu: string | null;
  style: Record<string, string> | null;
  date_livraison: string;
  statut: string;
  prix_total: number;
  total_paye: number;
  reste_a_payer: number;
};
type Photo = { id: string; type: string; url: string; lien?: string };
type Paiement = { id: string; montant: number; mode: string; paye_le: string };

const STATUTS: Record<string, string> = {
  a_couper: "À couper",
  en_couture: "En couture",
  essayage: "Essayage",
  pret: "Prêt",
  livre: "Livré",
};

const MODES: Record<string, string> = {
  especes: "Espèces",
  orange_money: "Orange Money",
  wave: "Wave",
  mtn_money: "MTN Money",
  autre: "Autre",
};

const argent = (n: number) => Number(n).toLocaleString("fr-FR") + " FCFA";

async function reduire(fichier: File): Promise<Blob> {
  const img = await createImageBitmap(fichier);
  const echelle = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * echelle);
  canvas.height = Math.round(img.height * echelle);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Photo illisible"))),
      "image/jpeg",
      0.8
    )
  );
}

 function DetailCommande() {
  const { id, cid } = useParams<{ id: string; cid: string }>();
  const router = useRouter();
  const [atelierId, setAtelierId] = useState("");
  const [cmd, setCmd] = useState<Cmd | null>(null);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [typePhoto, setTypePhoto] = useState("croquis");
  const [montant, setMontant] = useState("");
  const [mode, setMode] = useState("especes");
  const [msg, setMsg] = useState("");
  const [msgCmd, setMsgCmd] = useState("");

  const chargerCmd = useCallback(async () => {
    const { data: c } = await supabase
      .from("commandes_solde")
      .select("id, type_vetement, tissu, style, date_livraison, statut, prix_total, total_paye, reste_a_payer")
      .eq("id", cid)
      .single();
    setCmd(c as Cmd | null);
    const { data: p } = await supabase
      .from("paiements")
      .select("id, montant, mode, paye_le")
      .eq("commande_id", cid)
      .order("paye_le");
    setPaiements((p ?? []) as Paiement[]);
  }, [cid]);

  const chargerPhotos = useCallback(async () => {
    const { data } = await supabase
      .from("photos")
      .select("id, type, url")
      .eq("commande_id", cid)
      .order("created_at");
    const liste = (data ?? []) as Photo[];
    if (liste.length > 0) {
      const { data: liens } = await supabase.storage
        .from("croquis")
        .createSignedUrls(liste.map((p) => p.url), 3600);
      liste.forEach((p, i) => {
                p.lien = liens?.[i]?.signedUrl ?? undefined;
      });
    }
    setPhotos(liste);
  }, [cid]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      setAtelierId(data.session.user.id);
      chargerCmd();
      chargerPhotos();
    });
  }, [router, chargerCmd, chargerPhotos]);

  async function changerStatut(s: string) {
    if (!cmd || s === cmd.statut) return;
    setMsgCmd("");
    const reste = Number(cmd.reste_a_payer);
    if (
      s === "livre" &&
      reste > 0 &&
      !window.confirm(`Il reste ${argent(reste)} à payer. Marquer comme livré quand même ?`)
    ) {
      return;
    }
    const { error } = await supabase.from("commandes").update({ statut: s }).eq("id", cid);
    if (error) return setMsgCmd(error.message);
    await chargerCmd();
  }

  async function enregistrerPaiement(e: React.FormEvent) {
    e.preventDefault();
    if (!cmd) return;
    setMsgCmd("");
    const reste = Number(cmd.reste_a_payer);
    const n = parseInt(montant, 10) || 0;
    if (n <= 0 || n > reste) {
      return setMsgCmd(`Le montant doit être compris entre 1 et ${reste} FCFA.`);
    }
    const { error } = await supabase
      .from("paiements")
      .insert({ atelier_id: atelierId, commande_id: cid, montant: n, mode });
    if (error) return setMsgCmd(error.message);
    setMontant("");
    setMsgCmd("Paiement enregistré.");
    await chargerCmd();
  }

  async function ajouterPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setMsg("Envoi en cours...");
    try {
      const blob = await reduire(fichier);
      const chemin = `${atelierId}/${cid}/${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from("croquis")
        .upload(chemin, blob, { contentType: "image/jpeg" });
      if (error) return setMsg(error.message);
      const { error: e2 } = await supabase
        .from("photos")
        .insert({ atelier_id: atelierId, commande_id: cid, type: typePhoto, url: chemin });
      if (e2) return setMsg(e2.message);
      setMsg("Photo ajoutée.");
      await chargerPhotos();
    } catch {
      setMsg("Impossible de lire cette photo.");
    } finally {
      e.target.value = "";
    }
  }

  async function supprimer(p: Photo) {
    if (!window.confirm("Supprimer cette photo ?")) return;
    await supabase.storage.from("croquis").remove([p.url]);
    await supabase.from("photos").delete().eq("id", p.id);
    await chargerPhotos();
  }

  const bouton = (actif: boolean) =>
    `rounded-full border px-4 py-2 font-semibold ${
      actif ? "border-orange-700 bg-orange-700 text-white" : "border-gray-300"
    }`;
  const champ = "w-full rounded-lg border border-gray-300 p-3 text-lg text-black";

  if (!cmd) return <main className="p-6">Chargement...</main>;

  const reste = Number(cmd.reste_a_payer);
  const details = Object.entries(cmd.style ?? {})
    .filter(([, v]) => v)
    .map(([k, v]) => `${k} : ${v}`)
    .join(" · ");

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <Link href={`/clients/${id}`} className="underline">← Retour au client</Link>

      <h1 className="text-2xl font-bold">{cmd.type_vetement}</h1>

      <div className="rounded-xl border border-gray-200 p-4">
        <div>Livraison : <strong>{cmd.date_livraison.split("-").reverse().join("/")}</strong></div>
        {cmd.tissu && <div>Tissu : {cmd.tissu}</div>}
        {details && <div className="text-gray-600">{details}</div>}
        <div className="mt-2">Prix : {argent(cmd.prix_total)}</div>
        <div>Déjà payé : {argent(cmd.total_paye)}</div>
        <div>Reste à payer : <strong className="text-orange-700">{argent(reste)}</strong></div>
      </div>

      <h2 className="text-lg font-semibold">Statut</h2>
      <div className="flex flex-wrap gap-2">
        {Object.entries(STATUTS).map(([cle, nom]) => (
          <button key={cle} type="button" className={bouton(cle === cmd.statut)}
            onClick={() => changerStatut(cle)}>
            {nom}
          </button>
        ))}
      </div>

      <h2 className="text-lg font-semibold">Paiements</h2>
      <ul className="flex flex-col gap-2">
        {paiements.map((p) => (
          <li key={p.id} className="flex justify-between rounded-lg border border-gray-200 p-3">
            <span>
              {p.paye_le.split("-").reverse().join("/")} · {MODES[p.mode] ?? p.mode}
            </span>
            <strong>{argent(p.montant)}</strong>
          </li>
        ))}
        {paiements.length === 0 && <li className="text-gray-600">Aucun paiement enregistré.</li>}
      </ul>

      {reste > 0 ? (
        <form onSubmit={enregistrerPaiement} className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4">
          <h3 className="font-semibold">Enregistrer un paiement</h3>
          <input className={champ} inputMode="numeric" placeholder="Montant (FCFA)" value={montant}
            onChange={(e) => setMontant(e.target.value.replace(/\D/g, ""))} />
          <button type="button" className="text-left underline"
            onClick={() => setMontant(String(reste))}>
            Solde complet : {argent(reste)}
          </button>
          <select className={champ} value={mode} onChange={(e) => setMode(e.target.value)}>
            {["especes", "orange_money", "wave", "mtn_money"].map((m) => (
              <option key={m} value={m}>{MODES[m]}</option>
            ))}
          </select>
          <button className="rounded-lg bg-orange-700 p-3 text-lg font-semibold text-white">
            Enregistrer le paiement
          </button>
        </form>
      ) : (
        <p className="font-semibold text-green-800">Commande entièrement payée.</p>
      )}
      {msgCmd && <p className="font-semibold text-gray-800">{msgCmd}</p>}

      <h2 className="text-lg font-semibold">Photos</h2>
      <div className="flex gap-2">
        <button type="button" className={bouton(typePhoto === "croquis")} onClick={() => setTypePhoto("croquis")}>
          Croquis
        </button>
        <button type="button" className={bouton(typePhoto === "inspiration")} onClick={() => setTypePhoto("inspiration")}>
          Modèle d'inspiration
        </button>
      </div>

      <label className="cursor-pointer rounded-lg bg-orange-700 p-3 text-center text-lg font-semibold text-white">
        Ajouter une photo
        <input type="file" accept="image/*" className="hidden" onChange={ajouterPhoto} />
      </label>
      {msg && <p className="font-semibold text-gray-800">{msg}</p>}

      <div className="grid grid-cols-2 gap-3">
        {photos.map((p) => (
          <div key={p.id} className="flex flex-col gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.lien} alt={p.type} className="aspect-square w-full rounded-lg border border-gray-200 object-cover" />
            <div className="flex justify-between text-sm">
              <span>{p.type === "croquis" ? "Croquis" : "Inspiration"}</span>
              <button className="text-red-700 underline" onClick={() => supprimer(p)}>Supprimer</button>
            </div>
          </div>
        ))}
        {photos.length === 0 && <p className="col-span-2 text-gray-600">Aucune photo.</p>}
      </div>
    </main>
  );
}
export default function Page() {
  return (
    <Suspense fallback={<main className="p-6">Chargement...</main>}>
      <DetailCommande />
    </Suspense>
  );
}