import { useCallback, useEffect, useState } from "react";
import {
  api,
  ApiError,
  type AdminSessionRow,
  type EmailRow,
} from "@/lib/api";
import {
  currentMonth,
  dayName,
  dayNumber,
  formatDateTime,
  isPast,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Field";
import { MonthNav } from "@/components/MonthNav";
import {
  Calendar,
  Check,
  ChevronDown,
  Download,
  Lock,
  Pencil,
  Trash,
  Unlock,
  X,
} from "@/components/ui/icons";

const WEEKDAYS = [
  { n: 1, label: "Lun" },
  { n: 2, label: "Mar" },
  { n: 3, label: "Mer" },
  { n: 4, label: "Jeu" },
  { n: 5, label: "Ven" },
  { n: 6, label: "Sam" },
  { n: 7, label: "Dim" },
];

export default function AdminApp() {
  const [auth, setAuth] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .me()
      .then((d) => setAuth(d.authenticated))
      .catch(() => setAuth(false));
  }, []);

  if (auth === null) {
    return (
      <p className="py-20 text-center text-ink-faint animate-pulse">
        Chargement…
      </p>
    );
  }
  return auth ? (
    <Dashboard onLogout={() => setAuth(false)} />
  ) : (
    <LoginForm onSuccess={() => setAuth(true)} />
  );
}

/* ---------- Login ---------- */

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur, réessayez.");
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto mt-16 w-full max-w-sm rounded-xl2 border border-line bg-card p-8 shadow-card animate-rise"
    >
      <h1 className="font-display text-2xl font-semibold">Espace admin</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Accès réservé à la gestion du planning.
      </p>
      <div className="mt-6">
        <Label htmlFor="password">Mot de passe</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
        />
      </div>
      {error && <p className="mt-3 text-sm text-clay">{error}</p>}
      <Button type="submit" className="mt-5 w-full" disabled={busy}>
        {busy ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}

/* ---------- Dashboard ---------- */

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<"planning" | "emails">("planning");

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      onLogout();
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-20">
      <div className="mb-8 flex items-center justify-between">
        <nav className="flex rounded-full border border-line bg-card p-1 shadow-card">
          {(["planning", "emails"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-medium transition-all duration-200 cursor-pointer",
                tab === t
                  ? "bg-pine text-paper shadow-card"
                  : "text-ink-soft hover:text-ink",
              )}
            >
              {t === "planning" ? "Planning" : "Emails"}
            </button>
          ))}
        </nav>
        <Button variant="ghost" size="sm" onClick={logout}>
          Déconnexion
        </Button>
      </div>

      {tab === "planning" ? <PlanningTab /> : <EmailsTab />}
    </div>
  );
}

/* ---------- Onglet planning ---------- */

function PlanningTab() {
  const [month, setMonth] = useState(currentMonth());
  const [sessions, setSessions] = useState<AdminSessionRow[] | null>(null);
  const [weekdays, setWeekdays] = useState<number[]>([1, 4]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (m: string) => {
    setError(null);
    try {
      const data = await api.adminSessions(m);
      setSessions(data.sessions);
      setWeekdays(data.weekdays);
    } catch (e) {
      setSessions([]);
      setError(e instanceof Error ? e.message : "Erreur de chargement.");
    }
  }, []);

  useEffect(() => {
    setSessions(null);
    load(month);
  }, [month, load]);

  const toggleWeekday = async (n: number) => {
    const next = weekdays.includes(n)
      ? weekdays.filter((x) => x !== n)
      : [...weekdays, n].sort((a, b) => a - b);
    if (next.length === 0) return; // au moins un jour requis

    setWeekdays(next);
    setSaving(true);
    setError(null);
    try {
      await api.setWeekdays(next);
      // Les dates du mois affiche se (re)generent automatiquement a la lecture.
      load(month);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur.");
    } finally {
      setSaving(false);
    }
  };

  const setLock = async (s: AdminSessionRow, locked: boolean) => {
    try {
      await api.lock(s.id, locked);
      load(month);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur.");
    }
  };

  // Enregistre le contenu d'une seance (ou la vide si prenom+theme vides).
  // Relance l'erreur pour que la carte garde son formulaire ouvert en cas d'echec.
  const saveSession = async (s: AdminSessionRow, prenom: string, theme: string) => {
    setError(null);
    await api.adminSetSession(s.id, prenom, theme);
    await load(month);
  };

  return (
    <div>
      <MonthNav month={month} onChange={setMonth} />

      {/* Configuration des jours recurrents (generation automatique) */}
      <div className="mt-6 rounded-xl2 border border-line bg-card p-5 shadow-card">
        <p className="text-sm font-medium text-ink-soft">
          Jours récurrents du groupe
        </p>
        <p className="mt-1 text-xs text-ink-faint">
          Les dates sont générées automatiquement chaque mois (passé et
          futur) selon ces jours.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {WEEKDAYS.map((wd) => (
            <button
              key={wd.n}
              onClick={() => toggleWeekday(wd.n)}
              disabled={saving}
              className={cn(
                "h-10 w-12 rounded-xl border text-sm font-medium transition-all duration-150 cursor-pointer disabled:opacity-60",
                weekdays.includes(wd.n)
                  ? "border-pine bg-pine text-paper"
                  : "border-line bg-card text-ink-soft hover:border-pine hover:text-pine",
              )}
              aria-pressed={weekdays.includes(wd.n)}
            >
              {wd.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-clay-soft px-4 py-3 text-sm text-clay">
          {error}
        </p>
      )}

      <div className="mt-4 space-y-3">
        {sessions === null && (
          <p className="py-10 text-center text-ink-faint animate-pulse">
            Chargement…
          </p>
        )}
        {sessions !== null && sessions.length === 0 && !error && (
          <p className="rounded-xl2 border border-dashed border-line px-5 py-10 text-center text-ink-faint">
            Aucune date ce mois-ci pour les jours récurrents configurés.
          </p>
        )}
        {sessions?.map((s, i) => (
          <AdminSessionCard
            key={s.id}
            session={s}
            index={i}
            onLock={setLock}
            onSave={saveSession}
          />
        ))}
      </div>
    </div>
  );
}

function AdminSessionCard({
  session: s,
  index,
  onLock,
  onSave,
}: {
  session: AdminSessionRow;
  index: number;
  onLock: (s: AdminSessionRow, locked: boolean) => void;
  onSave: (s: AdminSessionRow, prenom: string, theme: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [prenom, setPrenom] = useState("");
  const [theme, setTheme] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const past = isPast(s.date);
  const overwritten = s.history.length > 1;

  const startEdit = () => {
    setPrenom(s.last?.prenom ?? "");
    setTheme(s.last?.theme ?? "");
    setFormError(null);
    setEditing(true);
  };

  // clear=true vide la seance (les deux champs vides cote API).
  const submit = async (clear: boolean) => {
    setSaving(true);
    setFormError(null);
    try {
      await onSave(s, clear ? "" : prenom, clear ? "" : theme);
      setEditing(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Erreur.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="stagger rounded-xl2 border border-line bg-card shadow-card"
      style={{ "--i": index } as React.CSSProperties}
    >
      <div className="flex items-center gap-4 p-4">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-pine-soft/70 py-1.5">
          <span className="text-[0.65rem] uppercase tracking-wider text-pine font-semibold">
            {dayName(s.date).slice(0, 3)}
          </span>
          <span className="font-display text-2xl font-semibold text-pine-deep tnum leading-none">
            {dayNumber(s.date)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          {s.last ? (
            <>
              <p className="truncate text-sm font-medium">{s.last.theme}</p>
              <p className="text-sm text-ink-soft">
                {s.last.prenom}
                {overwritten && (
                  <span className="ml-2 rounded-full bg-amber-soft px-2 py-0.5 text-[0.65rem] font-semibold text-amber">
                    {s.history.length} inscriptions
                  </span>
                )}
              </p>
            </>
          ) : (
            <p className="text-sm italic text-ink-faint">Libre</p>
          )}
        </div>

        <div className="flex items-center gap-1">
          {past ? (
            <span className="inline-flex items-center gap-1 text-xs text-ink-faint">
              <Lock width={13} height={13} /> Passée
            </span>
          ) : (
            <Button
              variant={s.is_locked ? "outline" : "ghost"}
              size="sm"
              onClick={() => onLock(s, !s.is_locked)}
              className={cn("gap-1.5", s.is_locked && "border-clay text-clay")}
              title={s.is_locked ? "Déverrouiller" : "Verrouiller"}
            >
              {s.is_locked ? (
                <>
                  <Lock width={14} height={14} /> Verrouillée
                </>
              ) : (
                <>
                  <Unlock width={14} height={14} /> Ouverte
                </>
              )}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (editing ? setEditing(false) : startEdit())}
            className="gap-1.5"
            aria-expanded={editing}
            title="Modifier le prénom et le thème"
          >
            {editing ? (
              <>
                <X width={14} height={14} /> Fermer
              </>
            ) : (
              <>
                <Pencil width={14} height={14} /> Modifier
              </>
            )}
          </Button>
          {s.history.length > 0 && (
            <button
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label="Historique des inscriptions"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-cream transition-colors cursor-pointer"
            >
              <ChevronDown
                className={cn(
                  "transition-transform duration-200",
                  open && "rotate-180",
                )}
              />
            </button>
          )}
        </div>
      </div>

      {editing && (
        <div className="border-t border-line px-4 py-4 animate-rise">
          <div className="space-y-3">
            <div>
              <Label htmlFor={`prenom-${s.id}`}>Prénom</Label>
              <Input
                id={`prenom-${s.id}`}
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                maxLength={60}
                placeholder="Prénom"
              />
            </div>
            <div>
              <Label htmlFor={`theme-${s.id}`}>Thème</Label>
              <Input
                id={`theme-${s.id}`}
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                maxLength={120}
                placeholder="Thème"
              />
            </div>
            {formError && (
              <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-clay">
                {formError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => submit(false)}
                disabled={saving}
                className="gap-1.5"
              >
                <Check width={14} height={14} /> Enregistrer
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Annuler
              </Button>
              {s.last && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => submit(true)}
                  disabled={saving}
                  className="ml-auto gap-1.5 text-clay"
                  title="Vider cette date"
                >
                  <Trash width={14} height={14} /> Vider
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {open && s.history.length > 0 && (
        <div className="border-t border-line px-4 py-3 animate-rise">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-faint">
            Historique complet
          </p>
          <ol className="space-y-2">
            {s.history.map((h, i) => (
              <li key={h.id} className="flex items-baseline gap-3 text-sm">
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold",
                    i === 0
                      ? "bg-pine-soft text-pine"
                      : "bg-cream text-ink-faint line-through",
                  )}
                >
                  {i === 0 ? "Actuelle" : "Écrasée"}
                </span>
                <span className="font-medium">{h.prenom}</span>
                <span className="min-w-0 flex-1 truncate text-ink-soft">
                  {h.theme}
                </span>
                <span className="shrink-0 text-xs text-ink-faint">
                  {formatDateTime(h.created_at)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/* ---------- Onglet emails ---------- */

function EmailsTab() {
  const [emails, setEmails] = useState<EmailRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.adminEmails();
      setEmails(data.emails);
    } catch (e) {
      setEmails([]);
      setError(e instanceof Error ? e.message : "Erreur de chargement.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id: number) => {
    try {
      await api.deleteEmail(id);
      setEmails((list) => list?.filter((e) => e.id !== id) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur.");
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">
          Liste de diffusion
          {emails && (
            <span className="ml-2 text-sm font-normal text-ink-faint">
              {emails.length} adresse{emails.length > 1 ? "s" : ""}
            </span>
          )}
        </h2>
        <a href="/api/admin/export.php" download>
          <Button size="sm" className="gap-2">
            <Download width={15} height={15} /> Exporter (CSV)
          </Button>
        </a>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-clay-soft px-4 py-3 text-sm text-clay">
          {error}
        </p>
      )}

      <ul className="mt-5 divide-y divide-line rounded-xl2 border border-line bg-card shadow-card">
        {emails === null && (
          <li className="px-5 py-10 text-center text-ink-faint animate-pulse">
            Chargement…
          </li>
        )}
        {emails !== null && emails.length === 0 && !error && (
          <li className="px-5 py-10 text-center text-ink-faint">
            Aucune adresse pour le moment.
          </li>
        )}
        {emails?.map((e, i) => (
          <li
            key={e.id}
            className="stagger flex items-center gap-3 px-5 py-3"
            style={{ "--i": i } as React.CSSProperties}
          >
            <div className="min-w-0 flex-1">
              <span className="block truncate text-ink">{e.email}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs font-normal tracking-wide text-ink-faint">
                <Calendar width={12} height={12} className="shrink-0 opacity-70" />
                <span className="truncate">
                  Inscrit le {formatDateTime(e.added_at)}
                </span>
              </span>
            </div>
            <Button
              variant="danger"
              size="icon"
              onClick={() => remove(e.id)}
              aria-label={`Supprimer ${e.email}`}
            >
              <Trash width={15} height={15} />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
