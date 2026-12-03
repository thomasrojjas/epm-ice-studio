import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ButtonHTMLAttributes, ErrorInfo, ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";

type ToastTone = "success" | "warning" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
}

interface ToastContextValue {
  push: (tone: ToastTone, title: string, body?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_ICONS = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};

export function EpmToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const sequence = useRef(0);

  const push = useCallback((tone: ToastTone, title: string, body?: string) => {
    sequence.current += 1;
    const id = sequence.current;
    setItems((current) => [...current.slice(-3), { id, tone, title, body }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 5600);
  }, []);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="epm-toasts" aria-live="polite" aria-atomic="false">
        {items.map((item) => {
          const Icon = TONE_ICONS[item.tone];
          return (
            <div className={`epm-toast epm-toast--${item.tone}`} key={item.id} role="status">
              <Icon size={17} aria-hidden="true" />
              <div>
                <strong>{item.title}</strong>
                {item.body ? <p>{item.body}</p> : null}
              </div>
              <button type="button" onClick={() => dismiss(item.id)} aria-label="Cerrar notificación">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useEpmToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useEpmToast must be used inside EpmToastProvider");
  }
  return context;
}

export function EpmModal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  size = "md",
  tone = "light",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "light" | "dark";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
      );
      focusable?.focus();
    }, 30);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`epm-modal-backdrop epm-modal-backdrop--${tone}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        aria-labelledby={titleId}
        aria-modal="true"
        className={`epm-modal epm-modal--${size} epm-modal--${tone}`}
        ref={panelRef}
        role="dialog"
      >
        <div className="epm-modal__head">
          <div>
            {eyebrow ? <p className="epm-overline">{eyebrow}</p> : null}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button className="epm-icon-button" type="button" onClick={onClose} aria-label="Cerrar ventana">
            <X size={18} />
          </button>
        </div>
        <div className="epm-modal__body">{children}</div>
        {footer ? <div className="epm-modal__footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export function BandBadge({ band, label }: { band: string; label: string }) {
  return <span className={`epm-band epm-band--${band}`}>{label}</span>;
}

export function RiskBadge({ level }: { level: string }) {
  const tone =
    level === "Crítico" ? "critico" : level === "Alto" ? "alto" : level === "Moderado" ? "moderado" : "bajo";
  return <span className={`epm-risk epm-risk--${tone}`}>{level}</span>;
}

export function SiteButton({
  children,
  className = "",
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  return (
    <button className={`epm-button epm-button--${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function ArrowLink({
  children,
  onClick,
  href,
  className = "",
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
  ariaLabel?: string;
}) {
  if (href) {
    return (
      <a className={`epm-arrow-link ${className}`} href={href} aria-label={ariaLabel}>
        <span>{children}</span>
        <ArrowRight size={16} aria-hidden="true" />
      </a>
    );
  }
  return (
    <button className={`epm-arrow-link ${className}`} onClick={onClick} type="button" aria-label={ariaLabel}>
      <span>{children}</span>
      <ArrowRight size={16} aria-hidden="true" />
    </button>
  );
}

export function CheckLine({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "amber" | "red" }) {
  return (
    <span className={`epm-checkline epm-checkline--${tone}`}>
      <Check size={13} aria-hidden="true" />
      {children}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`epm-skeleton ${className}`} aria-hidden="true" />;
}

export function EmptyPanel({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="epm-empty">
      <div className="epm-empty__mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label className="epm-field-label" htmlFor={htmlFor}>
      {children}
    </label>
  );
}

export function ErrorSheet({
  title,
  code,
  body,
  onRetry,
  onDemo,
}: {
  title: string;
  code: string;
  body: ReactNode;
  onRetry: () => void;
  onDemo: () => void;
}) {
  return (
    <div className="epm-error-sheet">
      <span className="epm-error-code">{code}</span>
      <h3>{title}</h3>
      <div className="epm-error-body">{body}</div>
      <div className="epm-error-actions">
        <SiteButton variant="secondary" onClick={onRetry}>
          Reintentar
        </SiteButton>
        <SiteButton variant="primary" onClick={onDemo}>
          Continuar con datos locales
        </SiteButton>
      </div>
    </div>
  );
}

export class EpmErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("EPM ICE Studio render error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="epm-fatal">
        <div className="epm-fatal__card">
          <span className="epm-error-code">RENDER_RECOVERY</span>
          <h1>La vista necesita volver a cargarse.</h1>
          <p>Un componente inesperado interrumpió el render. El dataset y la navegación siguen intactos. Puedes reintentar o volver al panorama.</p>
          <div className="epm-error-actions">
            <SiteButton
              variant="secondary"
              onClick={() => {
                this.setState({ error: null });
                window.location.assign("/app");
              }}
            >
              Volver al panorama
            </SiteButton>
            <SiteButton onClick={() => window.location.reload()}>Reintentar</SiteButton>
          </div>
          <details>
            <summary>Detalle técnico</summary>
            <pre>{this.state.error.message}</pre>
          </details>
        </div>
      </div>
    );
  }
}
