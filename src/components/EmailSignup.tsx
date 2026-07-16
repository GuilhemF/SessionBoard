import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Check, Mail } from "@/components/ui/icons";

/**
 * Champ unique a comportement toggle : email inconnu -> inscription,
 * email deja en base -> desinscription.
 */
export default function EmailSignup() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    kind: "ok" | "info" | "error";
    text: string;
  } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const { action } = await api.emailToggle(email.trim());
      if (action === "subscribed") {
        setMessage({ kind: "ok", text: "Inscription enregistrée. À bientôt !" });
      } else {
        setMessage({
          kind: "info",
          text: "Cette adresse était déjà inscrite : elle vient d'être retirée de la liste.",
        });
      }
      setEmail("");
    } catch (err) {
      setMessage({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Erreur, réessayez.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl2 border border-line bg-card p-6 sm:p-8 shadow-card">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pine-soft text-pine">
          <Mail />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold">
            Recevoir les infos par email
          </h2>
          <p className="text-sm text-ink-soft">
            Pour se désinscrire, saisissez à nouveau la même adresse.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 flex flex-col sm:flex-row gap-3">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="votre@email.fr"
          required
          maxLength={254}
          aria-label="Adresse email"
          className="sm:flex-1"
        /> 
        <Button type="submit" disabled={busy} className="sm:w-auto">
          {busy ? "Envoi…" : "S'inscrire sur la liste"}
        </Button>
      </form>

      {message && (
        <p
          role="status"
          className={
            "mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm animate-pop " +
            (message.kind === "ok"
              ? "bg-pine-soft text-pine-deep"
              : message.kind === "info"
                ? "bg-amber-soft text-amber"
                : "bg-clay-soft text-clay")
          }
        >
          {message.kind === "ok" && <Check width={16} height={16} />}
          {message.text}
        </p>
      )}
    </div>
  );
}
