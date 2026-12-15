"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    if (mode === "inscription") {
      const { data, error } = await supabase.auth.signUp({ email, password: mdp });
      if (error) return setMsg(error.message);
      if (!data.session || !data.user) {
        return setMsg("Confirmez votre email, puis connectez-vous.");
      }
      const { error: e2 } = await supabase
        .from("ateliers")
        .insert({ id: data.user.id, nom });
      if (e2) return setMsg(e2.message);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: mdp });
      if (error) return setMsg(error.message);
    }
    router.push("/clients");
  }

  const champ = "w-full rounded-lg border border-gray-300 p-3 text-lg";

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">
        {mode === "connexion" ? "Connexion" : "Créer mon atelier"}
      </h1>

      <form onSubmit={envoyer} className="flex flex-col gap-3">
        {mode === "inscription" && (
          <input className={champ} placeholder="Nom de l'atelier" value={nom}
            onChange={(e) => setNom(e.target.value)} required />
        )}
        <input className={champ} type="email" placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} required />
        <input className={champ} type="password" placeholder="Mot de passe (6 caractères minimum)"
          value={mdp} onChange={(e) => setMdp(e.target.value)} minLength={6} required />
        <button className="rounded-lg bg-orange-700 p-3 text-lg font-semibold text-white">
          {mode === "connexion" ? "Me connecter" : "Créer mon compte"}
        </button>
      </form>

      {msg && <p className="text-red-700">{msg}</p>}

      <button className="text-left underline"
        onClick={() => setMode(mode === "connexion" ? "inscription" : "connexion")}>
        {mode === "connexion" ? "Pas de compte ? Créer mon atelier" : "J'ai déjà un compte"}
      </button>
    </main>
  );
}