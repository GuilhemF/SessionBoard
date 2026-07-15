import { useEffect, useState } from "react";
import { marked } from "marked";
import type { SessionRow } from "@/lib/api";
import { dayName, dayNumber, monthLabel } from "@/lib/dates";
import { w } from "@/lib/wording";

/** Vrai une fois l'image chargee. Les assets (banner, QR) sont optionnels :
 *  deposes au racine du site facon WordPress, ils s'affichent s'ils existent. */
function useImageOk(src: string): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setOk(true);
    img.onerror = () => setOk(false);
    img.src = src;
  }, [src]);
  return ok;
}

/** Contenu d'un .md editable depose au racine du site. Vide si absent. */
function useMarkdown(src: string): string {
  const [html, setHtml] = useState("");
  useEffect(() => {
    let alive = true;
    fetch(src)
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => alive && setHtml(text.trim() ? (marked.parse(text) as string) : ""))
      .catch(() => alive && setHtml(""));
    return () => {
      alive = false;
    };
  }, [src]);
  return html;
}

/**
 * Feuille imprimable (masquee a l'ecran, mise en page pour l'impression sur un
 * seul A4). Ordre : banner > texte haut > tableau > QR + phrase > coordonnees.
 */
export default function PrintSheet({
  month,
  sessions,
}: {
  month: string;
  sessions: SessionRow[] | null;
}) {
  const bannerOk = useImageOk("/banner.png");
  const qrOk = useImageOk("/qrcode.png");
  const header = useMarkdown("/header.md");
  const footer = useMarkdown("/footer.md");

  return (
    <div className="print-only print-sheet">
      {bannerOk && <img src="/banner.png" alt="" className="print-banner" />}

      <p className="print-eyebrow">{w("Planning des seances")}</p>
      <h1 className="print-title">{monthLabel(month)}</h1>

      {header && (
        <div
          className="print-md print-md-center"
          dangerouslySetInnerHTML={{ __html: header }}
        />
      )}

      <table className="print-table">
        <thead>
          <tr>
            <th>Jour</th>
            <th>Date</th>
            <th>Theme</th>
            <th>{w("Animateur")}</th>
          </tr>
        </thead>
        <tbody>
          {sessions?.map((s) => (
            <tr key={s.id}>
              <td className="print-cap">{dayName(s.date)}</td>
              <td className="print-num">{dayNumber(s.date)}</td>
              <td>{s.last?.theme ?? ""}</td>
              <td>{s.last?.prenom ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="print-qr">
        <div>
          <p className="print-qr-lead">
            Inscrivez-vous en ligne en scannant ce QR code
          </p>
          <p>ou rendez-vous sur le site du groupe.</p>
        </div>
        {qrOk && (
          <img
            src="/qrcode.png"
            alt="QR code d'acces au planning en ligne"
            className="print-qr-img"
          />
        )}
      </div>

      {footer && (
        <div
          className="print-md print-md-center"
          dangerouslySetInnerHTML={{ __html: footer }}
        />
      )}
    </div>
  );
}
