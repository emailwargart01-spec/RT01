import { cn } from "../utils/cn";
import { DividerDots } from "./chrome";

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

export default function ProjectsSection() {
  return (
    <section className="projects section" id="projects">
      <div className="container-980">
        <h2 className="projects-title">Projects</h2>
        <DividerDots />
        {projects.map((project, i) => (
          <ProjectBand key={project.id} project={project} index={i} />
        ))}
      </div>
    </section>
  );
}
