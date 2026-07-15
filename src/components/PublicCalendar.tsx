import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type SessionRow } from "@/lib/api";
import { currentMonth, dayName, dayNumber, isToday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { w } from "@/lib/wording";
import { Button } from "@/components/ui/Button";
import { Input, Label, Select } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { MonthNav } from "@/components/MonthNav";
import PrintSheet from "@/components/PrintSheet";
import { Check, Lock, Pencil, Printer } from "@/components/ui/icons";

const THEMES = ["Pensée du jour", "Lecture d'un texte", "Discussion libre"];
const AUTRE = "__autre__";

function monthFromURL(): string {
  if (typeof window === "undefined") return currentMonth(); // prerendu SSR
  const m = new URLSearchParams(window.location.search).get("mois");
  return m && /^\d{4}-\d{2}$/.test(m) ? m : currentMonth();
}

/** Imprime la feuille. Le titre du document sert de nom de fichier PDF par
 *  defaut dans les navigateurs : on le force a "AAAA-MM-planning" le temps de
 *  l'impression, puis on le restaure. */
function printPlanning(month: string) {
  const previous = document.title;
  document.title = `${month}-planning`;
  const restore = () => {
    document.title = previous;
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
}

export default function PublicCalendar() {
  const [month, setMonth] = useState(monthFromURL);
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SessionRow | null>(null);

  const load = useCallback(async (m: string) => {
    setError(null);
    try {
      const data = await api.sessions(m);
      setSessions(data.sessions);
    } catch (e) {
      setSessions([]);
      setError(e instanceof Error ? e.message : "Erreur de chargement.");
    }
  }, []);

  useEffect(() => {
    setSessions(null);
    load(month);
    const url = new URL(window.location.href);
    url.searchParams.set("mois", month);
    history.replaceState(null, "", url);
  }, [month, load]);

  return (
    <>
    <section className="mx-auto w-full max-w-2xl px-4 no-print">
      <MonthNav month={month} onChange={setMonth} />

      <div key={month}>
        {sessions === null && <SkeletonList />}

        {sessions !== null && error && (
          <p className="mt-6 rounded-xl2 bg-clay-soft text-clay px-5 py-4 text-sm">
            {error}
          </p>
        )}

        {sessions !== null && !error && sessions.length === 0 && (
          <p className="mt-6 rounded-xl2 border border-dashed border-line bg-card/60 px-5 py-10 text-center text-ink-faint animate-rise">
            {w("Aucune séance planifiée ce mois-ci.")}
          </p>
        )}

        {sessions !== null && !error && sessions.length > 0 && (
          <div className="mt-6 overflow-hidden rounded-xl2 border border-line bg-card shadow-card">
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-20 sm:w-28" />
                <col />
                <col className="w-24 sm:w-36" />
              </colgroup>
              <thead>
                <tr className="border-b border-line bg-cream/60 text-left text-[0.65rem] uppercase tracking-wider text-ink-soft">
                  <th className="py-3 pl-4 pr-2 font-semibold sm:pl-5">
                    {w("Séance")}
                  </th>
                  <th className="py-3 px-2 font-semibold">{w("Thème")}</th>
                  <th className="py-3 pl-2 pr-4 font-semibold text-right sm:pr-5">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s, i) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    index={i}
                    onSelect={() => setSelected(s)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-8 flex justify-center">
        <Button onClick={() => printPlanning(month)} className="gap-2">
          <Printer width={16} height={16} /> Imprimer / Enregistrer en PDF
        </Button>
      </div>

      <InscriptionSheet
        session={selected}
        onClose={() => setSelected(null)}
        onDone={() => {
          setSelected(null);
          load(month);
        }}
      />
    </section>

    <PrintSheet month={month} sessions={sessions} />
    </>
  );
}

function SkeletonList() {
  return (
    <div className="mt-6 overflow-hidden rounded-xl2 border border-line bg-card shadow-card">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-14 border-b border-line bg-cream/40 last:border-b-0 animate-pulse"
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  );
}

function SessionRow({
  session: s,
  index,
  onSelect,
}: {
  session: SessionRow;
  index: number;
  onSelect: () => void;
}) {
  const taken = s.last !== null;
  const today = isToday(s.date);

  return (
    <tr
      className={cn(
        "stagger border-b border-line last:border-b-0 transition-colors duration-200",
        s.locked ? "opacity-60" : "hover:bg-cream/50",
        today && "bg-amber-soft/30",
      )}
      style={{ "--i": index } as React.CSSProperties}
    >
      {/* Jour / date */}
      <td className="py-2.5 pl-4 pr-2 sm:pl-5">
        <span className="inline-flex w-12 flex-col items-center rounded-lg bg-pine-soft/70 py-1 sm:w-14">
          <span className="text-[0.6rem] uppercase tracking-wider text-pine font-semibold">
            {dayName(s.date).slice(0, 3)}
          </span>
          <span className="font-display text-lg font-semibold text-pine-deep tnum leading-none sm:text-xl">
            {dayNumber(s.date)}
          </span>
        </span>
      </td>

      {/* Theme / animateur */}
      <td className="py-2.5 px-2 align-middle">
        {taken ? (
          <>
            <p className="truncate font-medium text-ink">{s.last!.theme}</p>
            <p className="truncate text-xs text-ink-soft">
              {s.last!.prenom}
              {today && (
                <span className="ml-2 rounded-full bg-amber-soft px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider text-amber">
                  Aujourd'hui
                </span>
              )}
            </p>
          </>
        ) : (
          <p className="truncate text-ink-faint italic">
            {s.locked ? "Aucune inscription" : "Créneau libre"}
            {today && !s.locked && (
              <span className="ml-2 rounded-full bg-amber-soft px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider text-amber not-italic">
                Aujourd'hui
              </span>
            )}
          </p>
        )}
      </td>

      {/* Action */}
      <td className="py-2.5 pl-2 pr-4 text-right sm:pr-5">
        {s.locked ? (
          <span
            className="inline-flex items-center gap-1.5 text-xs text-ink-faint"
            title="Date verrouillée"
          >
            <Lock width={13} height={13} />{" "}
            <span className="hidden sm:inline">Verrouillée</span>
          </span>
        ) : taken ? (
          <Button variant="ghost" size="sm" onClick={onSelect} className="gap-1.5">
            <Pencil width={13} height={13} />{" "}
            <span className="hidden sm:inline">Remplacer</span>
          </Button>
        ) : (
          <Button size="sm" onClick={onSelect}>
            S'inscrire
          </Button>
        )}
      </td>
    </tr>
  );
}

function InscriptionSheet({
  session,
  onClose,
  onDone,
}: {
  session: SessionRow | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [prenom, setPrenom] = useState("");
  const [theme, setTheme] = useState(THEMES[0]);
  const [themeLibre, setThemeLibre] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (session) {
      setPrenom("");
      setTheme(THEMES[0]);
      setThemeLibre("");
      setError(null);
      setSuccess(false);
      setBusy(false);
    }
  }, [session]);

  if (!session) return null;

  const finalTheme = theme === AUTRE ? themeLibre.trim() : theme;
  const replacing = session.last !== null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prenom.trim() || !finalTheme) return;
    setBusy(true);
    setError(null);
    try {
      await api.inscrire(session.id, prenom.trim(), finalTheme);
      setSuccess(true);
      setTimeout(onDone, 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur, réessayez.");
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={busy ? () => {} : onClose}>
      {success ? (
        <div className="flex flex-col items-center py-8 text-center animate-pop">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-pine text-paper">
            <Check width={30} height={30} />
          </span>
          <p className="mt-4 font-display text-2xl font-semibold">
            C'est noté !
          </p>
          <p className="mt-1 text-ink-soft">
            {prenom.trim()} — {finalTheme}
          </p>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p className="text-sm uppercase tracking-[0.14em] text-pine font-semibold">
            {dayName(session.date)} {dayNumber(session.date)}
          </p>
          <h3 className="mt-1 font-display text-2xl font-semibold">
            {replacing ? "Reprendre ce créneau" : w("S'inscrire pour animer")}
          </h3>
          {replacing && (
            <p className="mt-2 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">
              Ce créneau est déjà pris par{" "}
              <strong>{session.last!.prenom}</strong> ({session.last!.theme}).
              Votre inscription la remplacera.
            </p>
          )}

          <div className="mt-5 space-y-4">
            <div>
              <Label htmlFor="prenom">Votre prénom</Label>
              <Input
                id="prenom"
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                maxLength={60}
                required
                autoFocus
                placeholder="Prénom"
              />
            </div>
            <div>
              <Label htmlFor="theme">{w("Thème de la séance")}</Label>
              <Select
                id="theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
              >
                {THEMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value={AUTRE}>Autre thème…</option>
              </Select>
            </div>
            {theme === AUTRE && (
              <div className="animate-rise">
                <Label htmlFor="themeLibre">Précisez le thème</Label>
                <Input
                  id="themeLibre"
                  value={themeLibre}
                  onChange={(e) => setThemeLibre(e.target.value)}
                  maxLength={120}
                  required
                  placeholder="Votre thème"
                />
              </div>
            )}
          </div>

          {error && <p className="mt-4 text-sm text-clay">{error}</p>}

          <div className="mt-6 flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={onClose}
              disabled={busy}
            >
              Annuler
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Envoi…" : "Confirmer"}
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
