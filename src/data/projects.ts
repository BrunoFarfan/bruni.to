type Project = {
  title: string;
  externalUrl: string;
  summary: string;
  details?: string[];
};

type WorkProject = Project & {
  role: string;
  projectLink?: { href: string; label: string };
};

export type PreviewMedia = {
  gif: string;
  poster: string;
  width: number;
  height: number;
};

type Experiment = Project & {
  preview?: PreviewMedia & {
    alt: string;
    mobile?: PreviewMedia;
  };
};

export type PortfolioProject = WorkProject | Experiment;

export const workProjects: WorkProject[] = [
  {
    title: "Bip Bop Labs",
    externalUrl: "https://bipbop.cl/",
    role: "Product engineer",
    summary:
      "I work full-time on Revi, the Cámara Chilena de la Construcción’s AI platform for construction permits in Chile.",
    details: [
      "At Bip Bop Labs, we work alongside our clients’ teams from discovery through day-to-day operation.",
      "On Revi, Clara helps applicants check their paperwork before they submit it. Norman helps municipal building officials review applications and draft feedback.",
      "Celeste supports Chile’s Dirección General de Aguas. It helps analysts review permit applications, identify missing documents, and prepare technical reports.",
    ],
    projectLink: {
      href: "https://app.ia-revi.cl/",
      label: "Visit Revi",
    },
  },
  {
    title: "Becuadro",
    externalUrl: "https://becuadro.cl/",
    role: "Software engineer",
    summary:
      "Becuadro is a software factory. I take on projects and develop them end to end.",
  },
  {
    title: "Skip",
    externalUrl: "https://getskip.ai",
    role: "Software engineer",
    summary:
      "Connected WhatsApp intake with insurer portals to automate medical reimbursements.",
    details: [
      "Built scrapers that connect Skip to insurer portals, working through login barriers, MFA, and CAPTCHA to gather insurer context and submit reimbursement requests directly in external systems.",
      "Designed LangGraph-based WhatsApp workflows that turn conversations and attachments into structured reimbursement cases, let clients review submissions, and make chat a primary entry point to the product.",
      "Connected onboarding, multifactor authentication, payments, reimbursement automation, messaging, backoffice, and frontend surfaces into a single operating system for customers and internal teams.",
      "Built internal tools for queue monitoring, failure triage, reimbursement recovery, observability, gradual releases, and operational support.",
    ],
  },
  {
    title: "Unholster",
    externalUrl: "https://unholster.com",
    role: "Data scientist",
    summary: "Structured millions of pages of environmental documents.",
    details: [
      "Implemented an entity extraction system using GLiNER, embeddings, and KNN to structure millions of pages of environmental documents.",
      "Fine-tuned NLP models on EC2, improving precision and recall for problematic entity detection in noisy document collections.",
      "Designed and executed custom scrapers to catalog and structure large volumes of SEIA files, then used LangGraph pipelines to summarize environmental text at scale.",
      "Worked on brand and license plate detection pipelines with vision models for highway fraud detection, and prepared progress and status presentations for clients.",
    ],
  },
];

export const experiments: Experiment[] = [
  {
    title: "Mass Effect",
    externalUrl: "https://masseffect.bruni.to",
    summary:
      "A three-dimensional orbital sandbox for exploring gravity, planetary systems, and collisions directly in the browser.",
    details: [
      "Explore the Solar System in three dimensions, move between planets and moons, and follow rotating surfaces from a ground-level perspective.",
      "Add bodies or choose scenarios to explore binary stars, unstable orbits, and planetary impacts under Newtonian gravity.",
      "Pause, speed up time, or rewind recorded history to revisit how a system evolves and try a different starting point.",
      "Built with JavaScript and Canvas, with no runtime dependencies and numerical tests for orbital stability, momentum, and collisions.",
    ],
    preview: {
      gif: "/mass-effect.gif",
      poster: "/mass-effect-poster.webp",
      alt: "From the Mass Effect welcome screen, the camera flies around the Moon toward its south pole and tilts down over Shackleton crater.",
      width: 560,
      height: 315,
    },
  },
  {
    title: "Songuess",
    externalUrl: "https://songuess.bruni.to",
    summary:
      "A six-clue music guessing game built with Astro and Python around progressively longer song previews.",
    details: [
      "Each round begins with a one-second glimpse of a song. A wrong guess or skip reveals a little more, turning familiar music into a six-step test of memory and instinct.",
      "Players can jump into a broad mix or shape each session around the music they want to explore.",
      "Each round selects a song from a prebuilt catalog, applies the player's filters, and plays its preview link in six progressively longer segments.",
      "A growing catalog keeps the experience varied while recent rounds and personal statistics make it easy to follow progress over time.",
    ],
    preview: {
      gif: "/songuess.gif",
      poster: "/songuess-poster.webp",
      alt: "A Songuess player browses song choices in both directions and submits the correct answer.",
      width: 560,
      height: 315,
      mobile: {
        gif: "/songuess-mobile.gif",
        poster: "/songuess-mobile-poster.webp",
        width: 390,
        height: 844,
      },
    },
  },
  {
    title: "MIKE",
    externalUrl: "https://github.com/brunofarfan/tabletennis",
    summary: "A table-tennis robotics prototype built with Python and Arduino.",
  },
  {
    title: "OGAI",
    externalUrl: "https://github.com/brunofarfan/ogai",
    summary:
      "A football prediction experiment based on Premier League match statistics.",
  },
];
