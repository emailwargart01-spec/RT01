import { cn } from "../utils/cn";
import { DividerDots } from "./chrome";
import { useEffect, useState } from "react";
import { API_KEY, RANGE, SHEET_ID } from "../sheet";

const PARAGRAPH =
  "I'm a paragraph. Click here to add your own text and edit me. I\u2019m a great place for you to tell a story and let your users know a little more about you.";

type Project = {
  id: string;
  /** image on the left of the text, or the text on the left */
  imageSide: "left" | "right";
  image: string;
  imageAlt: string;
  imageSize: "600x400" | "600x601" | "600x869";
  /** optional big white word laid over the image */
  overlayTitle?: string;
  title: string;
  /** Duola keeps the original empty second heading line */
  titleTight?: boolean;
  titleSpacer?: boolean;
  category: string;
  paragraphWidth: number;
  href: string;
  /** exact margins from the original WIX grid */
  titleMarginBottom: number;
  categoryMarginBottom: number;
  paragraphMarginBottom: number;
  /** gap above this band, in px */
  gap: number;
  /** Wix mesh: text column starts this many px below the image top */
  textOffset: number;
};

const projects: Project[] = [
 
];

function ProjectBand({ project, index }: { project: Project; index: number }) {
  const image = (
    <a
      className={cn("band__image", `band__image--${project.imageSize}`)}
      href={project.href}
      target="_blank"
      rel="noreferrer"
    >
      <img src={project.image} alt={project.imageAlt} />
      {project.overlayTitle && <span className="band__overlay-title">{project.overlayTitle}</span>}
    </a>
  );

  const text = (
    <div
      className={cn(
        "band__text",
        project.imageSide === "left" ? "band__text--right" : "band__text--left",
      )}
      style={{ marginTop: project.textOffset }}
    >
      <h3
        className={cn("proj-title", project.titleTight && "proj-title--tight")}
        style={{ marginBottom: project.titleMarginBottom }}
      >
        {project.title}
        {project.titleSpacer && (
          <>
            {" "}
            <span className="proj-title-spacer">{"\u200b"}</span>
          </>
        )}
      </h3>
      <p className="proj-category" style={{ marginBottom: project.categoryMarginBottom }}>
        {project.category}
      </p>
      <p
        className="proj-paragraph"
        style={{ width: project.paragraphWidth, marginBottom: project.paragraphMarginBottom }}
      >
        {PARAGRAPH}
      </p>
      <a className="read-more" href={project.href} target="_blank" rel="noreferrer">
        + Read more
      </a>
    </div>
  );

  return (
    <div
      className={cn("band", index === 0 ? "band--first" : `band--${index + 1}`)}
      id={project.id}
    >
      {project.imageSide === "left" ? (
        <>
          {image}
          {text}
        </>
      ) : (
        <>
          {text}
          {image}
        </>
      )}
    </div>
  );
}

export default function KasSection() {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    if (SHEET_ID.startsWith("PASTE_YOUR") || API_KEY.startsWith("PASTE_YOUR")) {
      setStatus("error");
      return;
    }
    const url =
      `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/` +
      `${encodeURIComponent(RANGE)}?key=${API_KEY}`;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((data) => {
        const values: string[][] = data.values ?? [];
        setHeaders(values[0] ?? []);
        setRows(values.slice(1).filter((row) => row.some((c) => c.trim() !== "")));
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <section className="projects section" id="projects">
      <div className="container-980">
        <h2 className="projects-title">Kas RT</h2>
        <DividerDots />

        {status === "loading" && <p className="sheet-status">Loading data…</p>}
        {status === "error" && (
          <p className="sheet-status">
            Could not load the sheet — check src/sheet.ts and that the sheet is shared as “Anyone with the link”.
          </p>
        )}
        {status === "ok" && (
          <div className="sheet-wrap">
            <table className="sheet-table">
              <thead>
                <tr>{headers.map((h, c) => <th key={c}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={r}>
                    {headers.map((_, c) => <td key={c}>{row[c] ?? ""}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {projects.map((project, i) => (
          <ProjectBand key={project.id} project={project} index={i} />
        ))}
      </div>
    </section>
  );
}
