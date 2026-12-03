import type React from "react";
import { useEffect, useState } from "react";

type OpenAppEventDetail = { module?: string; household?: string };
function Link({
  to,
  search,
  className,
  onClick,
  children,
}: {
  to: string;
  search?: OpenAppEventDetail;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        if (onClick) onClick();
        window.dispatchEvent(new CustomEvent("epm:open-app", { detail: search || {} }));
      }}
    >
      {children}
    </a>
  );
}
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Droplets,
  Gauge as GaugeIcon,
  Menu,
  ShieldCheck,
  Sprout,
  Sun,
  X,
} from "lucide-react";

import {
  AUDIT_EXAMPLE,
  HOUSEHOLD_BY_ID,
  SCENARIOS,
  formatCop,
  formatNumber,
  simulateElNino,
} from "@/lib/epm/data";
import { ScrollScrub } from "@/components/scroll-scrub/scroll-scrub";
import { scrollScrubScenes, scrollScrubTheme } from "@/scroll-scrub-scenes";
import {
  ArrowLink,
  BandBadge,
  CheckLine,
  EpmModal,
  RiskBadge,
  SiteButton,
} from "@/components/epm/ui";
import { Gauge, MiniCurve } from "@/components/epm/charts";

const h15 = HOUSEHOLD_BY_ID.H15;
const h08 = HOUSEHOLD_BY_ID.H08;

const PILLARS = [
  {
    key: "perfil",
    icon: "/assets/pillars/analytics.webp",
    kicker: "01",
    title: "Perfiles de consumo",
    metric: "Silhouette 0,266",
    body: "KMeans k=4 ordena los hogares en cuatro formas reales de usar la energía, no en etiquetas comerciales.",
    tone: "wide",
  },
  {
    key: "nilm",
    icon: "/assets/pillars/home.webp",
    kicker: "02",
    title: "NILM no intrusivo",
    metric: "5 huellas al 100%",
    body: "Refrigeración, ducha, motores, noche y otros se separan sin intervenir un solo equipo.",
    tone: "standard",
  },
  {
    key: "mora",
    icon: "/assets/pillars/payment.webp",
    kicker: "03",
    title: "Salud de pago",
    metric: "0,724 ROC-AUC",
    body: "Random Forest estima mora con 296 facturas y sin data leakage contemporáneo.",
    tone: "standard",
  },
  {
    key: "ice",
    icon: "/assets/pillars/energy.webp",
    kicker: "04",
    title: "Índice ICE",
    metric: "Spearman 0,9904",
    body: "Cuatro subíndices, una nota de 0 a 100 y una banda operativa que se mantiene estable.",
    tone: "standard",
  },
  {
    key: "portafolio",
    icon: "/assets/pillars/nilm.webp",
    kicker: "05",
    title: "Portafolio EPM",
    metric: "2 nuevos negocios",
    body: "RENUEVA_EPM y RETO_PICO_AMI convierten el diagnóstico en una oferta concreta.",
    tone: "standard",
  },
  {
    key: "nino",
    icon: "/assets/pillars/water.webp",
    kicker: "06",
    title: "Estrategia El Niño",
    metric: "319,6 kWh/mes",
    body: "Cada decisión se traduce en energía, pesos y metros cúbicos de agua preservada.",
    tone: "dark",
  },
];

const ARCH_STEPS = [
  {
    title: "Lectura AMI",
    detail: "249.450 registros horarios, 22 hogares y tres estratos subsidiados.",
    tag: "Entrada",
  },
  {
    title: "Limpieza auditable",
    detail: "345 facturas deduplicadas y 296 casos usados sin leakage.",
    tag: "Contrato",
  },
  {
    title: "Huellas NILM",
    detail: "Cinco componentes coherentes al 100% sobre la curva del hogar.",
    tag: "Señal",
  },
  {
    title: "ICE explicable",
    detail: "30% eficiencia, 25% pico, 20% reactiva y 25% salud de pago.",
    tag: "Modelo",
  },
  {
    title: "Decisión EPM",
    detail: "Portafolio priorizado, plan El Niño y simulación de escala.",
    tag: "Acción",
  },
];

function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`ice-wordmark ${dark ? "ice-wordmark--dark" : ""}`}>
      <img
        src="/logo-epm-ice.png"
        alt="Logo EPM ICE Studio"
        style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover" }}
      />
      <span>
        EPM <b>ICE</b> Studio
      </span>
    </span>
  );
}

function Nav({ onAudit }: { onAudit: () => void }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "#pilares", label: "Pilares" },
    { href: "#elnino", label: "El Niño" },
    { href: "#caso", label: "Caso H15" },
    { href: "#arquitectura", label: "Arquitectura" },
  ];

  return (
    <header className={`ice-nav ${scrolled ? "is-scrolled" : ""}`}>
      <a className="ice-nav__brand" href="#inicio" aria-label="EPM ICE Studio, inicio">
        <Wordmark />
      </a>
      <div className="ice-nav__middle">
        {links.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
        <button type="button" onClick={onAudit} className="ice-nav__audit">
          Auditoría
        </button>
      </div>
      <div className="ice-nav__actions">
        <button type="button" onClick={onAudit} className="ice-nav__link">
          Ver auditoría <ArrowUpRight size={14} />
        </button>
        <Link to="/app" className="ice-nav__cta">
          Abrir MVP <ArrowRight size={15} />
        </Link>
        <button
          className="ice-nav__mobile"
          type="button"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>
      {open ? (
        <div className="ice-nav__drawer">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <button type="button" onClick={() => { setOpen(false); onAudit(); }}>
            Auditoría de datos
          </button>
          <Link to="/app" onClick={() => setOpen(false)}>
            Abrir MVP <ArrowRight size={16} />
          </Link>
        </div>
      ) : null}
    </header>
  );
}

function LiveH15Card() {
  return (
    <aside className="ice-live-card" aria-label="Caso crítico H15 en vivo">
      <div className="ice-live-card__top">
        <div>
          <span className="ice-live-card__signal">
            <i />
            Caso crítico
          </span>
          <strong>H15</strong>
          <p>Prosumidor Solar · Monofásico 220 V</p>
        </div>
        <div className="ice-live-card__score">
          <span>ICE</span>
          <strong>32,6</strong>
          <small>Crítico</small>
        </div>
      </div>
      <div className="ice-live-card__curve">
        <div className="ice-live-card__curve-head">
          <span>Curva de hoy</span>
          <span className="ice-live-card__solar"><Sun size={12} /> Solar activo</span>
        </div>
        <MiniCurve laboral={h15.hourlyLaboral} finde={h15.hourlyWeekend} solar={h15.solarGeneration} />
        <div className="ice-live-card__axis">
          <span>00h</span><span>06h</span><span>12h</span><span>18h</span><span>24h</span>
        </div>
      </div>
      <div className="ice-live-card__facts">
        <div><span>Reactiva en exceso</span><strong>85,4%</strong></div>
        <div><span>Facturas en mora</span><strong>14</strong></div>
        <div><span>Probabilidad de mora</span><strong>81,4%</strong></div>
      </div>
      <a className="ice-live-card__link" href="#caso">
        Leer la ficha completa <ArrowRight size={14} />
      </a>
    </aside>
  );
}

function HeroActions({ onAudit }: { onAudit: () => void }) {
  return (
    <div className="ice-hero-actions">
      <div className="ice-hero-actions__row">
        <Link to="/app" className="ice-hero-primary">
          <span>Abrir MVP</span>
          <svg aria-hidden="true" viewBox="0 0 34 18">
            <path d="M2 12h23" />
            <path d="m20 5 7 7-7 7" />
            <circle cx="28" cy="12" r="2.4" />
          </svg>
        </Link>
        <button type="button" className="ice-hero-audit" onClick={onAudit} data-number="345/345">
          Ver auditoría
        </button>
      </div>
      <LiveH15Card />
    </div>
  );
}

function MetricsBand() {
  const metrics = [
    { value: "22", label: "Hogares subsidiados", note: "E1 a E3" },
    { value: "249.450", label: "Lecturas AMI", note: "Horarias" },
    { value: "345", label: "Facturas deduplicadas", note: "345 de 345" },
    { value: "0,724", label: "ROC-AUC de mora", note: "Random Forest" },
    { value: "125,5M", label: "m³ de agua preservada", note: "Escenario 25% EPM" },
  ];
  return (
    <section className="ice-metrics" aria-label="Métricas reales del MVP">
      <div className="ice-metrics__lead">
        <p>Una muestra pequeña. Una señal que escala a 2,4 millones de clientes.</p>
      </div>
      <div className="ice-metrics__grid">
        {metrics.map((metric) => (
          <div className="ice-metric" key={metric.label}>
            <strong>{metric.value}</strong>
            <span>{metric.label}</span>
            <small>{metric.note}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pillars() {
  return (
    <section className="ice-section ice-pillars" id="pilares">
      <div className="ice-section__head">
        <div>
          <h2>Del medidor a una decisión que se puede explicar.</h2>
        </div>
        <p>
          Cinco pilares analíticos y una capa NILM que los une. Cada componente tiene una métrica de control y un uso concreto en la operación de EPM.
        </p>
      </div>
      <div className="ice-pillar-grid">
        {PILLARS.map((pillar) => (
          <article className={`ice-pillar ice-pillar--${pillar.tone}`} key={pillar.key}>
            <div className="ice-pillar__top">
              <img src={pillar.icon} alt="" width="48" height="48" loading="lazy" />
              <span>{pillar.kicker}</span>
            </div>
            <h3>{pillar.title}</h3>
            <p>{pillar.body}</p>
            <div className="ice-pillar__metric">
              <span>Control</span>
              <strong>{pillar.metric}</strong>
            </div>
          </article>
        ))}
      </div>
      <div className="ice-pillars__foot">
        <div className="ice-pillars__note">
          <Droplets size={18} aria-hidden="true" />
          <p>
            El ICE no reemplaza la factura. La vuelve legible: une consumo, hora pico, calidad y pago en una sola conversación.
          </p>
        </div>
        <ArrowLink href="#arquitectura">Ver metodología</ArrowLink>
      </div>
    </section>
  );
}

function ElNino() {
  const [adoption, setAdoption] = useState(25);
  const [intensity, setIntensity] = useState(100);
  const result = simulateElNino(adoption, intensity / 100);
  const scenarioRows = SCENARIOS.map((scenario) => {
    const scenarioResult = simulateElNino(scenario.adoption * 100, intensity / 100);
    return {
      label: scenario.label,
      gwh: scenarioResult.gwhYear,
      water: scenarioResult.waterM3,
      active: Math.round(scenario.adoption * 100) === adoption,
    };
  });

  return (
    <section className="ice-section ice-elnino" id="elnino">
      <div className="ice-elnino__copy">
        <h2>El clima entra a la factura. La plataforma lo vuelve presupuesto.</h2>
        <p className="ice-elnino__body">
          Ajusta adopción e intensidad. El modelo traduce el portafolio a energía evitada, agua preservada y presión de caja para las familias.
        </p>
        <div className="ice-control">
          <div className="ice-control__head">
            <label htmlFor="landing-adoption">Adopción en clientes EPM</label>
            <strong>{adoption}%</strong>
          </div>
          <input
            id="landing-adoption"
            type="range"
            min="5"
            max="75"
            step="1"
            value={adoption}
            onChange={(event) => setAdoption(Number(event.target.value))}
          />
          <div className="ice-control__scale"><span>5%</span><span>2,4M clientes</span><span>75%</span></div>
        </div>
        <div className="ice-control">
          <div className="ice-control__head">
            <label htmlFor="landing-intensity">Intensidad del plan</label>
            <strong>{intensity}%</strong>
          </div>
          <input
            id="landing-intensity"
            type="range"
            min="70"
            max="140"
            step="5"
            value={intensity}
            onChange={(event) => setIntensity(Number(event.target.value))}
          />
          <div className="ice-control__scale"><span>0,7x</span><span>Base 1,0x</span><span>1,4x</span></div>
        </div>
        <div className="ice-elnino__actions">
          <Link to="/app" search={{ module: "simulador" }} className="ice-bracket-cta">
            <span>Simular escenario</span>
            <ArrowRight size={16} />
          </Link>
          <small>2,4M clientes · 209,2 m³ de agua por hogar al año</small>
        </div>
      </div>
      <div className="ice-elnino__visual">
        <div className="ice-elnino__water">
          <div>
            <span>Agua preservada</span>
            <strong>{formatNumber(result.waterMillionsM3, 1)}M <small>m³/año</small></strong>
            <p>{formatNumber(result.pools)} piscinas olímpicas equivalentes.</p>
          </div>
          <Droplets size={44} strokeWidth={1.1} aria-hidden="true" />
        </div>
        <div className="ice-elnino__stats">
          <div><span>Hogares alcanzados</span><strong>{formatNumber(result.households)}</strong></div>
          <div><span>Energía evitada</span><strong>{result.gwhYear.toFixed(1)} <small>GWh/año</small></strong></div>
          <div><span>Ahorro familiar</span><strong>{formatNumber(result.copBillions, 1)} <small>mil M COP/año</small></strong></div>
          <div><span>CO₂ evitado</span><strong>{result.co2Kt.toFixed(1)} <small>kt</small></strong></div>
        </div>
        <div className="ice-scenario">
          <div className="ice-scenario__head"><span>Energía evitada por escenario</span><small>GWh/año</small></div>
          <div className="ice-scenario__rows">
            {scenarioRows.map((row) => (
              <div className={`ice-scenario__row ${row.active ? "is-active" : ""}`} key={row.label}>
                <span>{row.label}</span>
                <div><i style={{ width: `${(row.gwh / Math.max(...scenarioRows.map((item) => item.gwh), 1)) * 100}%` }} /></div>
                <strong>{row.gwh.toFixed(0)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CaseStudy({ onH15 }: { onH15: () => void }) {
  return (
    <section className="ice-section ice-case" id="caso">
      <div className="ice-section__head ice-section__head--compact">
        <div>
          <h2>Por qué cruzar AMI con facturación lo cambia todo.</h2>
        </div>
        <p>
          Dos hogares con consumos parecidos. Dos historias operativas distintas. La diferencia no está en cuánta energía usan, sino en cómo, cuándo y con qué calidad.
        </p>
      </div>
      <figure className="ice-case__image">
        <img src="/assets/world/neighbourhood.webp" alt="Viviendas de ladera en Antioquia al anochecer, con una cocina encendida" loading="lazy" />
        <figcaption>
          <span>Territorio del reto</span>
          <p>22 hogares subsidiados (H01 a H22) analizados hora a hora para transformar datos AMI en ahorro y agua protegida.</p>
        </figcaption>
      </figure>
      <div className="ice-case__board">
        <article className="ice-dossier ice-dossier--good">
          <div className="ice-dossier__top">
            <div><span>H08</span><strong>Jardín del Este</strong></div>
            <BandBadge band="excelente" label="Excelente" />
          </div>
          <div className="ice-dossier__score">
            <strong>75,8</strong>
            <span>ICE / 100</span>
          </div>
          <div className="ice-dossier__rows">
            <div><span>Topología</span><b>220 V monofásico</b></div>
            <div><span>Reactiva en exceso</span><b>11,2%</b></div>
            <div><span>Facturas en mora</span><b>0</b></div>
            <div><span>Riesgo de mora</span><b>8,2%</b></div>
            <div><span>Solar</span><b>No</b></div>
          </div>
          <div className="ice-dossier__note">
            <CheckLine tone="green">Paga a tiempo y mantiene una curva previsible.</CheckLine>
            <p>La recomendación es proteger el desempeño y mover una carga menor al valle.</p>
          </div>
        </article>
        <div className="ice-case__seam">
          <span>Misma lectura</span>
          <i />
          <strong>Otra decisión</strong>
          <small>El ICE separa señales que la factura esconde.</small>
        </div>
        <article className="ice-dossier ice-dossier--bad">
          <div className="ice-dossier__top">
            <div><span>H15</span><strong>Alto de Palma</strong></div>
            <BandBadge band="critico" label="Crítico" />
          </div>
          <div className="ice-dossier__score">
            <strong>32,6</strong>
            <span>ICE / 100</span>
          </div>
          <div className="ice-dossier__rows">
            <div><span>Topología</span><b>120 V bifásico</b></div>
            <div><span>Reactiva en exceso</span><b className="is-critical">85,4%</b></div>
            <div><span>Facturas en mora</span><b className="is-critical">14</b></div>
            <div><span>Riesgo de mora</span><b className="is-critical">81,4%</b></div>
            <div><span>Solar</span><b className="is-solar">Sí, activo</b></div>
          </div>
          <div className="ice-dossier__note">
            <CheckLine tone="red">Reactiva CREG 015 más salud de pago frágil.</CheckLine>
            <p>La energía solar no corrige el pico nocturno. La intervención empieza por el tablero y el plan de pago.</p>
          </div>
          <button className="ice-case__tab" type="button" onClick={onH15}>
            Abrir ficha H15 <ArrowRight size={14} />
          </button>
        </article>
      </div>
      <div className="ice-case__auditline">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>
          <strong>Hallazgo de auditoría:</strong> el campo <code>concepts</code> está triplicado en 345 de 345 facturas. Sin deduplicar, una factura de {formatCop(AUDIT_EXAMPLE.afterCop)} se lee como {formatCop(AUDIT_EXAMPLE.beforeCop)}.
        </p>
        <ArrowLink onClick={onH15}>Ver la ficha H15</ArrowLink>
      </div>
    </section>
  );
}

function Architecture() {
  return (
    <section className="ice-section ice-arch" id="arquitectura">
      <div className="ice-arch__head">
        <div>
          <p className="ice-overline">Arquitectura del MVP</p>
          <h2>Un pipeline trazable, de la lectura horaria al portafolio.</h2>
        </div>
        <p>
          Cada etapa deja un contrato de datos y una prueba. El frontend puede caer a Modo Demo Local sin perder la historia.
        </p>
      </div>
      <figure className="ice-arch__detail">
        <img src="/assets/world/meter-detail.webp" alt="Detalle macro de un medidor inteligente con pulsos de energía y agua" loading="lazy" />
        <figcaption>
          <span>Punto de verdad</span>
          <p>La lectura AMI es el contrato común entre la casa, la factura y el modelo.</p>
        </figcaption>
      </figure>
      <div className="ice-arch__rail">
        {ARCH_STEPS.map((step, index) => (
          <article className="ice-arch__step" key={step.title}>
            <div className="ice-arch__number">{String(index + 1).padStart(2, "0")}</div>
            <div className="ice-arch__tag">{step.tag}</div>
            <h3>{step.title}</h3>
            <p>{step.detail}</p>
          </article>
        ))}
      </div>
      <div className="ice-arch__footer">
        <div>
          <Building2 size={18} />
          <span>D1 / KV / R2 disponibles, sin depender de ellos para demostrar el valor.</span>
        </div>
        <div>
          <GaugeIcon size={18} />
          <span>SSR seguro, CSP con <code>blob:</code> y respeto a <code>prefers-reduced-motion</code>.</span>
        </div>
        <div>
          <Sprout size={18} />
          <span>Sin data leakage: la mora contemporánea nunca entra como variable del modelo.</span>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="ice-closing">
      <div className="ice-closing__plate">
        <img src="/assets/world/reservoir.webp" alt="" loading="lazy" />
        <div className="ice-closing__scrim" />
        <div className="ice-closing__inner">
          <div className="ice-closing__meta">
            <span>Hackatón Innóvate Grupo EPM 2026</span>
            <span>Medellín, Colombia</span>
          </div>
          <h2>La energía del hogar, medida como infraestructura.</h2>
          <p>Un MVP para priorizar hogares, proteger el bolsillo y cuidar el agua que aún no se ha gastado.</p>
          <div className="ice-closing__actions">
            <Link to="/app" className="ice-closing__cta">
              <span>Abrir MVP</span>
              <svg aria-hidden="true" viewBox="0 0 160 16"><path d="M2 8h150" /><path d="m146 2 6 6-6 6" /></svg>
            </Link>
            <span className="ice-closing__note">22 hogares · 345 facturas · 249.450 lecturas</span>
          </div>
        </div>
      </div>
      <footer className="ice-footer">
        <Wordmark dark />
        <div className="ice-footer__middle">
          <span>EPM ICE Studio</span>
          <span>Inteligencia Energética del Hogar</span>
          <span>Hackatón Innóvate Grupo EPM 2026</span>
        </div>
        <Link to="/app" className="ice-footer__link">
          Entrar al sistema <ArrowRight size={14} />
        </Link>
      </footer>
    </section>
  );
}

function AuditModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <EpmModal
      open={open}
      onClose={onClose}
      eyebrow="Auditoría de datos"
      title="345 de 345 facturas, deduplicadas."
      size="lg"
      footer={
        <>
          <span className="ice-modal-note">Validación reproducible · sin data leakage</span>
          <SiteButton onClick={onClose}>Entendido</SiteButton>
        </>
      }
    >
      <div className="ice-audit">
        <div className="ice-audit__finding">
          <span className="epm-error-code">CONCEPTS_DUPLICADOS</span>
          <h3>El problema no era la tarifa. Era el mismo concepto tres veces.</h3>
          <p>
            En las 345 facturas del dataset, el campo <code>concepts</code> aparece triplicado. Si se suma sin verificar, la factura de {AUDIT_EXAMPLE.period} de la factura {AUDIT_EXAMPLE.billNumber} pasa de {formatCop(AUDIT_EXAMPLE.afterCop)} a {formatCop(AUDIT_EXAMPLE.beforeCop)}.
          </p>
        </div>
        <div className="ice-audit__compare">
          <div>
            <span>Antes de deduplicar</span>
            <strong>{formatCop(AUDIT_EXAMPLE.beforeCop)}</strong>
            <small>{AUDIT_EXAMPLE.concepts.join(" · ")}</small>
          </div>
          <ArrowRight size={24} />
          <div className="is-fixed">
            <span>Después de deduplicar</span>
            <strong>{formatCop(AUDIT_EXAMPLE.afterCop)}</strong>
            <small>Una ocurrencia por concepto</small>
          </div>
        </div>
        <div className="ice-audit__checks">
          <div><CheckLine tone="green">345/345 facturas deduplicadas</CheckLine><span>Un registro por factura, sin pérdida de periodos.</span></div>
          <div><CheckLine tone="green">296 facturas para el modelo</CheckLine><span>Mora contemporánea excluida para evitar leakage.</span></div>
          <div><CheckLine tone="green">Spearman 0,9904</CheckLine><span>El ICE mantiene el orden a través de 9 configuraciones.</span></div>
        </div>
      </div>
    </EpmModal>
  );
}

function H15Modal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <EpmModal
      open={open}
      onClose={onClose}
      eyebrow="Vista rápida del hogar"
      title="H15 · Casa Alto de Palma"
      size="xl"
      footer={
        <>
          <span className="ice-modal-note">Hogar H15 · Monofásico 220 V · Estrato subsidiado (E1–E3)</span>
          <Link to="/app" search={{ household: "H15", module: "ficha" }} className="epm-button epm-button--primary">
            Abrir Ficha 360°
          </Link>
        </>
      }
    >
      <div className="ice-quick">
        <div className="ice-quick__hero">
          <div>
            <span className="epm-overline">Estado actual</span>
            <Gauge ice={h15.ice} size={280} />
          </div>
          <div className="ice-quick__facts">
            <RiskBadge level={h15.payment.level} />
            <div><span>Reactiva en exceso</span><strong>85,4%</strong></div>
            <div><span>Facturas en mora</span><strong>14</strong></div>
            <div><span>Probabilidad de mora</span><strong>81,4%</strong></div>
            <div><span>Solar</span><strong>Activo</strong></div>
          </div>
        </div>
        <div className="ice-quick__curve">
          <div className="ice-quick__curve-head"><span>Curva del día</span><span>Inyección solar incluida</span></div>
          <MiniCurve laboral={h15.hourlyLaboral} finde={h15.hourlyWeekend} solar={h15.solarGeneration} />
        </div>
        <div className="ice-quick__recs">
          {h15.portfolio.map((rec) => (
            <div key={rec.priority}>
              <span>{String(rec.priority).padStart(2, "0")}</span>
              <strong>{rec.title}</strong>
              <p>{rec.justification}</p>
              <small>{formatNumber(rec.savingsKwh, 1)} kWh/mes · {formatCop(rec.savingsCop)}</small>
            </div>
          ))}
        </div>
        <div className="ice-quick__new">
          <div>
            <span>Nuevo negocio propuesto</span>
            <strong>{h15.newBusiness.code}</strong>
            <p>{h15.newBusiness.pitch}</p>
          </div>
          <div>
            <span>Plan Personal El Niño</span>
            <strong>{h15.plan[1].title}</strong>
            <p>{h15.plan[1].detail}</p>
          </div>
        </div>
      </div>
    </EpmModal>
  );
}

export function EpmLanding() {
  const [auditOpen, setAuditOpen] = useState(false);
  const [h15Open, setH15Open] = useState(false);

  return (
    <div className="ice-site" id="inicio">
      <Nav onAudit={() => setAuditOpen(true)} />
      <main>
        <div className="ice-hero" id="journey">
          <ScrollScrub
            scenes={scrollScrubScenes}
            theme={scrollScrubTheme}
            className="epm-landing-scrub"
          />
          <div className="ice-hero__overlay-actions">
            <HeroActions onAudit={() => setAuditOpen(true)} />
          </div>
          <div className="ice-hero__rail">
            <span>Energía</span><i /><span>Agua</span><i /><span>Decisión</span>
          </div>
          <a className="ice-hero__scroll" href="#pilares" aria-label="Bajar a pilares">
            <span>Bajar</span><ArrowDown size={15} />
          </a>
        </div>
        <MetricsBand />
        <Pillars />
        <ElNino />
        <CaseStudy onH15={() => setH15Open(true)} />
        <Architecture />
        <Closing />
      </main>
      <AuditModal open={auditOpen} onClose={() => setAuditOpen(false)} />
      <H15Modal open={h15Open} onClose={() => setH15Open(false)} />
    </div>
  );
}
