import { useState } from "react";
import { cn } from "../utils/cn";
import { DividerDots } from "./chrome";

/* ------------------------------------------------------------------ */
/*  Rencana Program — content                                          */
/*                                                                     */
/*  All text lives in GROUPS below. Image slots are resolved by slug:  */
/*                                                                     */
/*      public/images/projects/<slug>.webp   (or .jpg / .jpeg / .png)  */
/*                                                                     */
/*  Drop a picture with the right name into that folder, commit & push */
/*  — it appears in the matching card automatically. If the file does  */
/*  not exist yet, a dashed placeholder shows the expected filename.   */
/* ------------------------------------------------------------------ */

type PlanStep = { label: string; done?: boolean };

/** `true` → "Hasil vote" row with blank numbers; { yes, no } once counted. */
type PlanVote = true | { yes?: number; no?: number };

type Program = {
  letter: string;
  /** Image slot: public/images/projects/<slug>.(webp|jpg|jpeg|png) */
  slug: string;
  title: string;
  bullets: string[];
  vote?: PlanVote;
  note?: string;
  steps?: PlanStep[];
  latar?: string;
};

type Group = { number: number; title: string; programs: Program[] };

const GROUPS: Group[] = [
  {
    number: 1,
    title: "Pembangunan dan Infrastruktur Lingkungan",
    programs: [
      {
        letter: "A",
        slug: "drainase",
        title: "Pembangunan Drainase dan Penanggulangan Banjir",
        bullets: [
          "Mengupayakan pembangunan dan perbaikan saluran drainase di wilayah Blok E9–E13.",
          "Melakukan langkah-langkah penanggulangan banjir guna meminimalkan risiko genangan serta meningkatkan kenyamanan dan keamanan lingkungan warga.",
        ],
        steps: [{ label: "Sumber dana" }, { label: "Realisasi" }],
      },
      {
        letter: "B",
        slug: "jaring-saung",
        title: "Pemasangan Jaring Pengaman di Saung RT01",
        bullets: [
          "Membersihkan saung yang selama ini penuh dengan kotoran ayam",
          "Mencegah ayam masuk ke dalam saung",
          "Alih fungsi menjadi pos keamanan sekaligus ruang serba guna",
          "Pos keamanan dijadikan tempat penyimpanan sebagian barang inventaris RT.",
        ],
        vote: true,
        steps: [{ label: "Sumber dana" }, { label: "Pembelian" }, { label: "Realisasi" }],
      },
      {
        letter: "C",
        slug: "sumur-bor",
        title: "Pemanfaatan Sumber Air (Sumur Bor) untuk Usaha Steam Motor",
        bullets: [
          "Mengoptimalkan pemanfaatan sumber air melalui pembangunan atau pengadaan sumur bor.",
          "Mengembangkan peluang usaha jasa pencucian kendaraan bermotor (motor dan mobil) dengan memanfaatkan sumber air tersebut.",
          "Mengelola hasil usaha secara transparan dan mengalokasikan sebagian atau seluruh keuntungan untuk membantu operasional lingkungan, sehingga diharapkan dapat meringankan beban iuran warga.",
        ],
        vote: true,
        steps: [
          { label: "Proposal" },
          { label: "Pengajuan proposal" },
          { label: "Sumber dana" },
          { label: "Realisasi" },
        ],
      },
    ],
  },
  {
    number: 2,
    title: "Pengembangan Fasilitas Lapangan Badminton",
    programs: [
      {
        letter: "A",
        slug: "pagar-atap-badminton",
        title: "Pembangunan Pagar dan Atap",
        bullets: [
          "Mengupayakan pembangunan pagar pengaman dan pemasangan atap lapangan badminton guna meningkatkan kenyamanan, keamanan, serta optimalisasi fungsi fasilitas olahraga warga.",
        ],
        vote: true,
        steps: [
          { label: "Proposal" },
          { label: "Pengajuan proposal" },
          { label: "Sumber dana" },
          { label: "Realisasi" },
        ],
      },
      {
        letter: "B",
        slug: "kebersihan-lapangan",
        title: "Pengelolaan Kebersihan dan Keamanan Lapangan",
        bullets: [
          "Mengusulkan penerapan iuran kebersihan dan pemeliharaan bagi warga di luar RT 01 yang turut memanfaatkan fasilitas lapangan badminton.",
          "Mendorong sistem pengelolaan yang lebih adil dan proporsional, sehingga tanggung jawab biaya kebersihan, keamanan, dan perawatan tidak hanya dibebankan kepada warga RT 01.",
          "Mengoptimalkan pemanfaatan lapangan agar dapat memberikan manfaat yang lebih luas bagi masyarakat.",
        ],
        latar:
          "Selama ini, biaya kebersihan dan perawatan lapangan masih menjadi tanggungan warga RT 01, sementara pemanfaatan fasilitas tersebut juga dilakukan oleh warga di luar RT 01. Oleh karena itu, diperlukan sistem kontribusi bersama yang lebih adil dan berimbang.",
      },
    ],
  },
  {
    number: 3,
    title: "Pengembangan Kegiatan Kepemudaan dan Olahraga",
    programs: [
      {
        letter: "A",
        slug: "karang-taruna",
        title: "Pembentukan Karang Taruna Tingkat RW",
        bullets: [
          "Menginisiasi dan mengusulkan pembentukan organisasi Karang Taruna tingkat RW sebagai wadah bagi generasi muda untuk berorganisasi, berkolaborasi, serta mengembangkan potensi dan kreativitas.",
          "Pemanfaatan dana kepemudaan yang belum dialokasikan.",
          "Mendorong keterlibatan aktif pemuda dalam kegiatan sosial, kemasyarakatan, olahraga, dan pengembangan lingkungan.",
        ],
      },
      {
        letter: "B",
        slug: "turnamen-badminton",
        title: "Penyelenggaraan Turnamen Badminton",
        bullets: [
          "Jika infrastruktur pembangunan lapangan tercapai program ini adalah kelanjutan dari program tersebut.",
          "Mengadakan turnamen badminton sebagai sarana mempererat tali silaturahmi, meningkatkan kebersamaan, serta membangun semangat sportivitas antarwarga.",
          "Mendorong partisipasi aktif masyarakat, khususnya generasi muda, dalam kegiatan olahraga dan kegiatan positif di lingkungan.",
        ],
        note: "Vote dilakukan setelah program infrastruktur tercapai",
        steps: [
          { label: "Proposal" },
          { label: "Pengajuan proposal" },
          { label: "Sumber dana" },
          { label: "Realisasi" },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Image slot — filename = position                                    */
/*  Tries <slug>.webp → .jpg → .jpeg → .png, first one that loads wins. */
/* ------------------------------------------------------------------ */

const IMAGE_DIR = "/images/projects";
const IMAGE_EXTS = ["webp", "jpg", "jpeg", "png"] as const;

function ProgramImage({ slug, alt }: { slug: string; alt: string }) {
  const [attempt, setAttempt] = useState(0);

  if (attempt >= IMAGE_EXTS.length) {
    return (
      <div className="plan-ph" role="img" aria-label={`${alt} — foto belum tersedia`}>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m5 19 5-5 3 3 3-3 4 4" />
        </svg>
        <span className="plan-ph-title">Complete The Progress to Unclock</span>
        <code className="plan-ph-name">
          public/images/projects/{slug}.webp
        </code>
      </div>
    );
  }

  return (
    <img
      className="plan-img"
      src={`${IMAGE_DIR}/${slug}.${IMAGE_EXTS[attempt]}`}
      alt={alt}
      loading="lazy"
      onError={() => setAttempt((a) => a + 1)}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Small inline icons                                                 */
/* ------------------------------------------------------------------ */

function VoteIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M2 20h20" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Program card                                                       */
/* ------------------------------------------------------------------ */

function VoteRow({ vote }: { vote: PlanVote }) {
  const yes = vote === true ? "…" : vote.yes ?? "…";
  const no = vote === true ? "…" : vote.no ?? "…";
  return (
    <p className="plan-vote">
      <span className="plan-vote-label">
        <VoteIcon />
        Hasil vote
      </span>
      <span className="plan-vote-val">{yes} setuju</span>
      <span className="plan-vote-x" aria-hidden="true">
        ·
      </span>
      <span className="plan-vote-val">{no} tidak setuju</span>
    </p>
  );
}

function ProgramCard({ program, flip }: { program: Program; flip: boolean }) {
  const media = (
    <div className="plan-media">
      <ProgramImage slug={program.slug} alt={program.title} />
    </div>
  );

  const body = (
    <div className="plan-body">
      <div className="plan-head">
        <span className="plan-letter" aria-hidden="true">
          {program.letter}
        </span>
        <h4 className="plan-name">
          <span className="plan-sr">{program.letter}. </span>
          {program.title}
        </h4>
      </div>

      <ul className="plan-points">
        {program.bullets.map((bullet, i) => (
          <li key={i}>{bullet}</li>
        ))}
      </ul>

      {program.vote && <VoteRow vote={program.vote} />}

      {program.note && (
        <p className="plan-note">
          <InfoIcon />
          <span>{program.note}</span>
        </p>
      )}

      {program.steps && (
        <div className="plan-steps">
          <span className="plan-steps-label">Progress</span>
          {program.steps.map((step) => (
            <span key={step.label} className={cn("plan-step", step.done && "is-done")}>
              <span className="plan-step-dot" aria-hidden="true" />
              {step.label}
            </span>
          ))}
        </div>
      )}

      {program.latar && (
        <p className="plan-latar">
          <strong>Latar belakang:</strong> {program.latar}
        </p>
      )}
    </div>
  );

  return (
    <article className={cn("plan-card", flip && "plan-card--flip")} id={`program-${program.slug}`}>
      {flip ? (
        <>
          {body}
          {media}
        </>
      ) : (
        <>
          {media}
          {body}
        </>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  Section                                                            */
/* ------------------------------------------------------------------ */

export default function ProjectsSection() {
  // Running card index — alternates the image side for rhythm.
  let cardIndex = 0;

  return (
    <section className="projects section" id="projects">
      <div className="container-980">
        <h2 className="projects-title">Projects</h2>
        <DividerDots />

        {GROUPS.map((group) => (
          <section
            key={group.number}
            className="plan-group"
            aria-labelledby={`plan-group-${group.number}`}
          >
            <div className="plan-group-head">
              <span className="plan-group-num" aria-hidden="true">
                {group.number}
              </span>
              <h3 className="plan-group-title" id={`plan-group-${group.number}`}>
                <span className="plan-sr">{group.number}. </span>
                {group.title}
              </h3>
            </div>

            <div className="plan-list">
              {group.programs.map((program) => (
                <ProgramCard
                  key={program.slug}
                  program={program}
                  flip={cardIndex++ % 2 === 1}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
