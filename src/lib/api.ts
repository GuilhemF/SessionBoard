export interface LastInscription {
  prenom: string;
  theme: string;
  created_at: string;
}

export interface SessionRow {
  id: number;
  date: string; // YYYY-MM-DD
  is_locked: boolean;
  locked: boolean; // verrouillee effectivement (admin ou date passee)
  last: LastInscription | null;
}

export interface HistoryEntry extends LastInscription {
  id: number;
}

export interface AdminSessionRow extends SessionRow {
  history: HistoryEntry[];
}

export interface EmailRow {
  id: number;
  email: string;
  added_at: string;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* reponse vide ou non-JSON */
  }
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Erreur ${res.status}`);
  }
  return data as T;
}

export const api = {
  // Public
  sessions: (month: string) =>
    request<{ month: string; sessions: SessionRow[] }>(`sessions.php?month=${month}`),

  inscrire: (session_id: number, prenom: string, theme: string) =>
    request<{ ok: true }>(`inscriptions.php`, {
      method: "POST",
      body: JSON.stringify({ session_id, prenom, theme }),
    }),

  emailToggle: (email: string) =>
    request<{ action: "subscribed" | "unsubscribed" }>(`emails.php`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  // Admin
  login: (password: string) =>
    request<{ ok: true }>(`admin/login.php`, {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  logout: () => request<{ ok: true }>(`admin/logout.php`, { method: "POST" }),

  me: () => request<{ authenticated: boolean }>(`admin/me.php`),

  adminSessions: (month: string) =>
    request<{ month: string; weekdays: number[]; sessions: AdminSessionRow[] }>(
      `admin/sessions.php?month=${month}`,
    ),

  lock: (session_id: number, locked: boolean) =>
    request<{ ok: true }>(`admin/lock.php`, {
      method: "POST",
      body: JSON.stringify({ session_id, locked }),
    }),

  // Edite le contenu d'une seance (prenom + theme), ou la vide si les deux sont
  // vides. Fonctionne aussi sur les dates passees/verrouillees (admin).
  adminSetSession: (session_id: number, prenom: string, theme: string) =>
    request<{ ok: true }>(`admin/set-session.php`, {
      method: "POST",
      body: JSON.stringify({ session_id, prenom, theme }),
    }),

  setWeekdays: (weekdays: number[]) =>
    request<{ ok: true }>(`admin/weekdays.php`, {
      method: "POST",
      body: JSON.stringify({ weekdays }),
    }),

  adminEmails: () => request<{ emails: EmailRow[] }>(`admin/emails.php`),

  deleteEmail: (id: number) =>
    request<{ ok: true }>(`admin/emails.php`, {
      method: "POST",
      body: JSON.stringify({ action: "delete", id }),
    }),
};
