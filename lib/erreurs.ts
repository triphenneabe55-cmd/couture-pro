export function messageErreur(e: {message?: string } | null | undefined): string{
 const m = (e?.message ?? "").toLowerCase();
    if (
      m.includes("failed to fetch") ||
      m.includes("load failed") ||
      m.includes("networkerror") ||
      m.includes("network request failed")  
    ){
        return "connexion perdue. vérifier votre réseau et réessayez.";
    }
    return e?.message ?? "une erruer est survenue. Réessayer";
    
}