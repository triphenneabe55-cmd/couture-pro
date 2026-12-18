"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { messageErreur } from "@/lib/erreurs";

type ClientLigne = { id: string; nom: string; telephone: string | null };
type Ligne = { nom: string; valeur: string; perso: boolean };
type PhotoLocale = {
  id: number;
  type: "croquis" | "inspiration";
  blob: Blob;
  apercu: string;
};

const VETEMENTS = ["Chemise", "Pantalon", "Robe", "Boubou", "Autre"];

const MESURES: Record<string, string[]> = {
  Chemise: ["Épaules", "Tour de poitrine", "Tour de taille", "Longueur de manche", "Longueur de chemise", "Tour de cou"],
  Pantalon: ["Tour de taille", "Tour de hanches", "Entrejambe", "Longueur de pantalon", "Tour de cuisse", "Bas de jambe"],
  Robe: ["Épaules", "Tour de poitrine", "Tour de taille", "Tour de hanches", "Longueur de robe", "Longueur de manche"],
  Boubou: ["Épaules", "Tour de poitrine", "Longueur de boubou", "Longueur de manche", "Tour de cou"],
  Autre: ["Épaules", "Tour de poitrine", "Tour de taille", "Tour de hanches", "Longueur"],
};

const STYLES: Record<string, string[]> = {
  Chemise: ["Col", "Manches", "Poches"],
  Pantalon: ["Coupe", "Poches", "Ceinture"],
  Robe: ["Encolure", "Manches", "Longueur"],
  Boubou: ["Broderie", "Encolure", "Manches"],
  Autre: ["Détails du modèle"],
};

const MODES = [
  { id: "especes", nom: "Espèces" },
  { id: "orange_money", nom: "Orange Money" },
  { id: "wave", nom: "Wave" },
  { id: "mtn_money", nom: "MTN Money" },
];

const argent = (n: number) => n.toLocaleString("fr-FR") + " FCFA";
const nombre = (t: string) => parseInt(t.replace(/\s/g, ""), 10) || 0;
const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function normaliserTel(t: string): string | null {
  const c = t.replace(/\D/g, "");
  if (c.length === 10) return "+225" + c;
  if (c.length === 13 && c.startsWith("225")) return "+" + c;
  return null;
}

function lignesDepuis(suggerees: string[], derniere: Record<string, number> | null): Ligne[] {
  const lignes: Ligne[] = suggerees.map((nom) => ({
    nom,
    valeur: derniere && derniere[nom] !== undefined ? String(derniere[nom]) : "",
    perso: false,
  }));
  if (derniere) {
    Object.keys(derniere).forEach((nom) => {
      if (!suggerees.includes(nom)) {
        lignes.push({ nom, valeur: String(derniere[nom]), perso: true });
      }
    });
  }
  return lignes;
}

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

function NouvelleCommande() {
  const router = useRouter();
  const clientParam = useSearchParams().get("client");
  const [etape, setEtape] = useState<1 | 2>(1);
  const [clients, setClients] = useState<ClientLigne[]>([]);
  const [nomClient, setNomClient] = useState("");
  const [choisi, setChoisi] = useState<ClientLigne | null>(null);
  const [telephone, setTelephone] = useState("");
  const [vetement, setVetement] = useState("Chemise");
  const [autreNom, setAutreNom] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>(() => lignesDepuis(MESURES.Chemise, null));
  const [remarques, setRemarques] = useState("");
  const [style, setStyle] = useState<Record<string, string>>({});
  const [tissu, setTissu] = useState("");
  const [photos, setPhotos] = useState<PhotoLocale[]>([]);
  const [typePhoto, setTypePhoto] = useState<"croquis" | "inspiration">("croquis");
  const [prix, setPrix] = useState("");
  const [paiement, setPaiement] = useState<"avance" | "total" | "reception">("avance");
  const [avance, setAvance] = useState("");
  const [mode, setMode] = useState("especes");
  const [livraison, setLivraison] = useState("");
  const [msg, setMsg] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [sauvee, setSauvee] = useState<{ client_id: string; commande_id: string } | null>(null);

  const chargerMesures = useCallback(
    async (clientId: string | null, type: string, suggerees: string[]) => {
      let derniere: Record<string, number> | null = null;
      let rem = "";
      if (clientId && type) {
        const { data } = await supabase
          .from("mesures")
          .select("valeurs, remarques")
          .eq("client_id", clientId)
          .eq("type_vetement", type)
          .order("created_at", { ascending: false })
          .order("date_prise", { ascending: false })
          .limit(1);
        if (data && data[0]) {
          derniere = data[0].valeurs;
          rem = data[0].remarques ?? "";
        }
      }
      setLignes(lignesDepuis(suggerees, derniere));
      setRemarques(rem);
    },
    []
  );

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      const { data: c } = await supabase
        .from("clients")
        .select("id, nom, telephone")
        .order("nom");
      const liste = (c ?? []) as ClientLigne[];
      setClients(liste);
      const prechoisi = clientParam ? liste.find((x) => x.id === clientParam) : undefined;
      if (prechoisi) {
        setChoisi(prechoisi);
        setNomClient(prechoisi.nom);
        setTelephone(prechoisi.telephone ?? "");
        chargerMesures(prechoisi.id, "Chemise", MESURES.Chemise);
      }
    });
  }, [router, clientParam, chargerMesures]);

  const typeFinal = vetement === "Autre" ? autreNom.trim() : vetement;

  function choisirVetement(v: string) {
    setVetement(v);
    setStyle({});
    chargerMesures(choisi?.id ?? null, v === "Autre" ? autreNom.trim() : v, MESURES[v]);
  }

  function choisirClient(c: ClientLigne) {
    setChoisi(c);
    setNomClient(c.nom);
    setTelephone(c.telephone ?? "");
    chargerMesures(c.id, typeFinal, MESURES[vetement]);
  }

  function changerClient() {
    setChoisi(null);
    setNomClient("");
    setTelephone("");
    chargerMesures(null, typeFinal, MESURES[vetement]);
  }

  const majLigne = (i: number, p: Partial<Ligne>) =>
    setLignes(lignes.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const ajouterLigne = () => setLignes([...lignes, { nom: "", valeur: "", perso: true }]);
  const retirerLigne = (i: number) => setLignes(lignes.filter((_, j) => j !== i));

  async function ajouterPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setMsg("");
    try {
      const blob = await reduire(fichier);
      setPhotos((p) => [
        ...p,
        { id: Date.now() + Math.random(), type: typePhoto, blob, apercu: URL.createObjectURL(blob) },
      ]);
    } catch {
      setMsg("Impossible de lire cette photo.");
    } finally {
      e.target.value = "";
    }
  }

  function retirerPhoto(p: PhotoLocale) {
    URL.revokeObjectURL(p.apercu);
    setPhotos(photos.filter((x) => x.id !== p.id));
  }

  function mesuresNombres(): Record<string, number> | string {
    const res: Record<string, number> = {};
    for (const l of lignes) {
      const v = l.valeur.trim();
      if (!v) continue;
      const nom = l.nom.trim();
      if (!nom) return "Donnez un nom à chaque mesure ajoutée.";
      const n = parseFloat(v.replace(",", "."));
      if (isNaN(n) || n <= 0) return `La mesure « ${nom} » doit être un nombre positif.`;
      if (nom in res) return `Deux mesures portent le même nom : ${nom}.`;
      res[nom] = n;
    }
    if (Object.keys(res).length === 0) return "Entrez au moins une mesure.";
    return res;
  }

  function suivant() {
    setMsg("");
    if (!choisi && !nomClient.trim()) return setMsg("Entrez le nom du client.");
    if (!telephone.trim()) return setMsg("Le téléphone du client est obligatoire.");
    const tel = normaliserTel(telephone);
    if (!tel && telephone.trim() !== (choisi?.telephone ?? "")) {
      return setMsg("Numéro invalide : entrez les 10 chiffres (par exemple 01 41 62 79 58).");
    }
    if (!typeFinal) return setMsg("Entrez le nom du vêtement.");
    const m = mesuresNombres();
    if (typeof m === "string") return setMsg(m);
    setEtape(2);
    window.scrollTo({ top: 0 });
  }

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
    const m = mesuresNombres();
    if (typeof m === "string") {
      setEtape(1);
      return setMsg(m);
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return setMsg("Pas de connexion. Vos saisies sont conservées : réessayez dès que le réseau revient.");
    }
    setEnvoi(true);
    const { data, error } = await supabase.rpc("creer_commande_complete", {
      p_client_id: choisi?.id ?? null,
      p_client_nom: choisi ? choisi.nom : nomClient.trim(),
      p_client_telephone: normaliserTel(telephone),
      p_type_vetement: typeFinal,
      p_mesures: m,
      p_remarques: remarques.trim() || null,
      p_style: style,
      p_tissu: tissu.trim() || null,
      p_prix_total: prixNum,
      p_date_livraison: livraison,
      p_montant_paye: montantPaye,
      p_mode: mode,
    });
    if (error || !data) {
      setEnvoi(false);
      return setMsg(error ? messageErreur(error) : "Erreur inconnue.");
    }
    const ids = data as { client_id: string; commande_id: string };

    const { data: s } = await supabase.auth.getSession();
    const atelierId = s.session?.user.id ?? "";
    let echec = false;
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      const chemin = `${atelierId}/${ids.commande_id}/${Date.now()}-${i}.jpg`;
      const { error: e1 } = await supabase.storage
        .from("croquis")
        .upload(chemin, p.blob, { contentType: "image/jpeg" });
      if (e1) {
        echec = true;
        continue;
      }
      const { error: e2 } = await supabase.from("photos").insert({
        atelier_id: atelierId,
        commande_id: ids.commande_id,
        type: p.type,
        url: chemin,
      });
      if (e2) echec = true;
    }
    photos.forEach((p) => URL.revokeObjectURL(p.apercu));
    setEnvoi(false);
    if (echec) return setSauvee(ids);
    router.push("/accueil");
  }

  const suggestions =
    !choisi && nomClient.trim()
      ? clients.filter((c) => norm(c.nom).includes(norm(nomClient.trim()))).slice(0, 5)
      : [];

  const champ = "w-full rounded-lg border border-doux bg-white p-3 text-lg text-encre";
  const chip = (actif: boolean) =>
    `min-h-11 rounded-full border px-4 font-semibold ${
      actif ? "border-encre bg-encre text-ivoire" : "border-doux text-encre"
    }`;
  const bouton = (actif: boolean) =>
    `min-h-12 rounded-lg border-2 p-3 text-left font-semibold ${
      actif ? "border-encre" : "border-bordure"
    }`;
  const barre = "fixed inset-x-0 bottom-0 z-40 border-t border-bordure bg-white";
  const barreContenu =
    "mx-auto flex max-w-md gap-3 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]";

  if (sauvee) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
        <h1 className="text-2xl font-bold">Commande enregistrée</h1>
        <p className="font-semibold text-retard">
          Une photo n&apos;a pas pu être envoyée. Vous pourrez l&apos;ajouter depuis la commande.
        </p>
        <Link href={`/clients/${sauvee.client_id}/commande/${sauvee.commande_id}`}
          className="rounded-lg bg-encre p-3 text-center text-lg font-semibold text-ivoire">
          Ouvrir la commande
        </Link>
        <Link href="/accueil" className="py-2 text-center underline">Retour à l&apos;accueil</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6 pb-28">
      <Link href="/accueil" className="py-1 underline">← Accueil</Link>
      <div>
        <div className="text-sm font-semibold text-doux">
          ÉTAPE {etape} SUR 2 · {etape === 1 ? "CLIENT, MESURES ET MODÈLE" : "PRIX ET LIVRAISON"}
        </div>
        <h1 className="text-2xl font-bold">Nouvelle commande</h1>
      </div>

      {etape === 1 && (
        <>
          <section className="flex flex-col gap-2">
            <label htmlFor="nomc" className="text-sm text-doux">Nom du client</label>
            {choisi ? (
              <div className="flex items-center justify-between rounded-lg border-2 border-encre bg-white p-3">
                <strong className="text-lg">{choisi.nom}</strong>
                <button type="button" className="px-2 py-2 underline" onClick={changerClient}>
                  Changer
                </button>
              </div>
            ) : (
              <>
                <input id="nomc" className={champ} placeholder="Par exemple Awa Koné"
                  value={nomClient} onChange={(e) => setNomClient(e.target.value)} />
                {suggestions.map((c) => (
                  <button key={c.id} type="button"
                    className="min-h-12 rounded-lg border border-bordure bg-white p-3 text-left"
                    onClick={() => choisirClient(c)}>
                    <strong>{c.nom}</strong>{" "}
                    <span className="text-doux">{c.telephone ?? ""}</span>
                  </button>
                ))}
                {nomClient.trim() && suggestions.length === 0 && (
                  <p className="text-sm text-doux">Nouveau client.</p>
                )}
              </>
            )}
            <label htmlFor="tel" className="mt-2 text-sm text-doux">Téléphone (WhatsApp)</label>
            <input id="tel" type="tel" inputMode="tel" className={champ}
              placeholder="01 41 62 79 58" value={telephone}
              onChange={(e) => setTelephone(e.target.value)} />
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Vêtement</h2>
            <div className="flex flex-wrap gap-2">
              {VETEMENTS.map((v) => (
                <button key={v} type="button" className={chip(v === vetement)}
                  onClick={() => choisirVetement(v)}>
                  {v}
                </button>
              ))}
            </div>
            {vetement === "Autre" && (
              <input className={champ} placeholder="Nom du vêtement (par exemple Voile)"
                value={autreNom} onChange={(e) => setAutreNom(e.target.value)}
                onBlur={() => chargerMesures(choisi?.id ?? null, autreNom.trim(), MESURES.Autre)} />
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Mesures (en cm)</h2>
            {lignes.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                {l.perso ? (
                  <>
                    <input aria-label="Nom de la mesure" placeholder="Nom de la mesure"
                      className="w-1/2 rounded-lg border border-doux bg-white p-3 text-base text-encre"
                      value={l.nom} onChange={(e) => majLigne(i, { nom: e.target.value })} />
                    <input aria-label="Valeur de la mesure" inputMode="decimal" placeholder="cm"
                      className="w-1/3 rounded-lg border border-doux bg-white p-3 text-lg font-semibold text-encre"
                      value={l.valeur} onChange={(e) => majLigne(i, { valeur: e.target.value })} />
                    <button type="button" aria-label="Retirer cette mesure"
                      className="px-3 py-2 text-xl text-retard" onClick={() => retirerLigne(i)}>
                      ✕
                    </button>
                  </>
                ) : (
                  <label className="flex w-full items-center gap-2">
                    <span className="w-1/2">{l.nom}</span>
                    <input inputMode="decimal" placeholder="cm"
                      className="w-1/3 rounded-lg border border-doux bg-white p-3 text-lg font-semibold text-encre"
                      value={l.valeur} onChange={(e) => majLigne(i, { valeur: e.target.value })} />
                  </label>
                )}
              </div>
            ))}
            <button type="button"
              className="min-h-12 rounded-lg border-2 border-dashed border-doux p-3 font-semibold"
              onClick={ajouterLigne}>
              + Ajouter une mesure
            </button>
            <label className="mt-2 flex flex-col gap-1 text-sm text-doux">
              Remarques
              <textarea className="rounded-lg border border-doux bg-white p-3 text-base text-encre"
                rows={2} value={remarques} onChange={(e) => setRemarques(e.target.value)} />
            </label>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Modèle</h2>
            <div className="grid grid-cols-2 gap-3">
              {STYLES[vetement].map((nom) => (
                <label key={nom} className="flex flex-col gap-1 text-sm text-doux">
                  {nom}
                  <input className="rounded-lg border border-doux bg-white p-3 text-lg text-encre"
                    value={style[nom] ?? ""}
                    onChange={(e) => setStyle({ ...style, [nom]: e.target.value })} />
                </label>
              ))}
            </div>
            <label className="flex flex-col gap-1 text-sm text-doux">
              Tissu
              <input className={champ} placeholder="Par exemple bazin bleu" value={tissu}
                onChange={(e) => setTissu(e.target.value)} />
            </label>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Photos</h2>
            <div className="flex gap-2">
              <button type="button" className={chip(typePhoto === "croquis")}
                onClick={() => setTypePhoto("croquis")}>
                Croquis
              </button>
              <button type="button" className={chip(typePhoto === "inspiration")}
                onClick={() => setTypePhoto("inspiration")}>
                Modèle d&apos;inspiration
              </button>
            </div>
            <div className="flex gap-2">
              <label className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg bg-encre p-3 text-center font-semibold text-ivoire">
                Prendre une photo
                <input type="file" accept="image/*" capture="environment" className="hidden"
                  onChange={ajouterPhoto} />
              </label>
              <label className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border-2 border-encre p-3 text-center font-semibold">
                Choisir dans la galerie
                <input type="file" accept="image/*" className="hidden" onChange={ajouterPhoto} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {photos.map((p) => (
                <div key={p.id} className="flex flex-col gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.apercu} alt={p.type}
                    className="aspect-square w-full rounded-lg border border-bordure object-cover" />
                  <div className="flex items-center justify-between text-sm">
                    <span>{p.type === "croquis" ? "Croquis" : "Inspiration"}</span>
                    <button type="button" className="px-1 py-2 text-retard underline"
                      onClick={() => retirerPhoto(p)}>
                      Retirer
                    </button>
                  </div>
                </div>
              ))}
              {photos.length === 0 && <p className="col-span-2 text-doux">Aucune photo.</p>}
            </div>
          </section>

          {msg && <p className="font-semibold text-retard">{msg}</p>}

          <div className={barre}>
            <div className={barreContenu}>
              <button type="button" onClick={suivant}
                className="min-h-12 flex-1 rounded-lg bg-encre p-3 text-lg font-semibold text-ivoire">
                Suivant
              </button>
            </div>
          </div>
        </>
      )}

      {etape === 2 && (
        <form onSubmit={enregistrer} className="flex flex-col gap-4">
          <div className="rounded-xl border border-bordure bg-white p-3">
            <strong>{choisi ? choisi.nom : nomClient.trim()}</strong> · {typeFinal}
            {tissu.trim() && <span className="text-doux"> · {tissu.trim()}</span>}
            {photos.length > 0 && (
              <span className="text-doux"> · {photos.length} photo(s)</span>
            )}
          </div>

          <label className="flex flex-col gap-1 text-sm text-doux">
            Prix total (FCFA)
            <input className={champ + " font-semibold"} inputMode="numeric" placeholder="15000"
              value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ""))} required />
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
            <label className="flex flex-col gap-1 text-sm text-doux">
              Montant de l&apos;avance (FCFA)
              <input className={champ} inputMode="numeric" placeholder="5000" value={avance}
                onChange={(e) => setAvance(e.target.value.replace(/\D/g, ""))} />
            </label>
          )}

          {montantPaye > 0 && (
            <label className="flex flex-col gap-1 text-sm text-doux">
              Mode de paiement
              <select className={champ} value={mode} onChange={(e) => setMode(e.target.value)}>
                {MODES.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
              </select>
            </label>
          )}

          <div className="flex items-center justify-between rounded-xl border border-bordure bg-white p-4 text-lg">
            <span>Reste à payer</span>
            <strong className="text-xl text-brun">{argent(reste)}</strong>
          </div>

          <label className="flex flex-col gap-1 text-sm text-doux">
            Date de livraison
            <input type="date" className={champ} value={livraison}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setLivraison(e.target.value)} required />
          </label>

          {msg && <p className="font-semibold text-retard">{msg}</p>}

          <div className={barre}>
            <div className={barreContenu}>
              <button type="button" onClick={() => { setMsg(""); setEtape(1); }}
                className="min-h-12 rounded-lg border-2 border-doux px-5 text-lg font-semibold">
                Retour
              </button>
              <button disabled={envoi}
                className="min-h-12 flex-1 rounded-lg bg-encre p-3 text-lg font-semibold text-ivoire disabled:opacity-50">
                {envoi ? "Enregistrement..." : "Enregistrer la commande"}
              </button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] animate-pulse items-center justify-center p-6 text-doux">
          Chargement...
        </main>
      }
    >
      <NouvelleCommande />
    </Suspense>
  );
}