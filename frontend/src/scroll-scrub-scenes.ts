import type {
  ScrollScrubScene,
  ScrollScrubTheme,
} from "@/components/scroll-scrub/scroll-scrub";

export const scrollScrubTheme: ScrollScrubTheme = {
  accent: "#0EA5A4",
  background: "#0B3B24",
  ink: "#F4F7F5",
  muted: "#B7C9BF",
};

export const scrollScrubScenes: ScrollScrubScene[] = [
  {
    body: "249.450 lecturas AMI y 345 facturas cruzadas para convertir cada hogar en una decisión de energía, mora y agua.",
    clip: "/assets/world/scene-01.mp4",
    id: "cuenca",
    kicker: "Hackatón Innóvate Grupo EPM 2026 · Inteligencia Energética",
    label: "El hogar",
    mobileClip: "/assets/world/scene-01-mobile.mp4",
    mobilePoster: "/assets/world/scene-01-mobile-poster.png",
    poster: "/assets/world/scene-01-poster.png",
    scroll: 2.7,
    tags: ["22 hogares subsidiados", "ICE 0 a 100", "El Niño medible"],
    title: "Ahorro inteligente en casa, respaldo hídrico para el país.",
  },
];
