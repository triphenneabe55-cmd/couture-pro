"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Clients() {
  const router = useRouter();
  const [atelier, setAtelier] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return router.replace("/login");
      const { data: a } = await supabase.from("ateliers").select("nom").single();
      setAtelier(a?.nom ?? "");
    });
  }, [router]);

  async function deconnexion() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="text-2xl font-bold">Bienvenue, {atelier}</h1>
      <p className="mt-2 text-gray-600">Ici s'affichera la liste de vos clients.</p>
      <button className="mt-6 underline" onClick={deconnexion}>Me déconnecter</button>
    </main>
  );
}