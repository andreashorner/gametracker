import { useEffect } from "react";
import type { ReactNode } from "react";
import { Dice5, X } from "lucide-react";
import type { Translation } from "./i18n";
type IconType = typeof Dice5;
import { Sparkles } from "lucide-react";
import type { GameKind } from "./games/types";
export const gameIcon = (kind: GameKind) =>
  kind === "wizard" ? Sparkles : Dice5;
export const emptyDraft = (count: number) => Array<string>(count).fill("");
export function Icon({
  icon: Component,
  size = 20,
}: {
  icon: IconType;
  size?: number;
}) {
  return <Component size={size} strokeWidth={1.8} aria-hidden="true" />;
}
export function Button({
  children,
  onClick,
  secondary = false,
  disabled = false,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`button ${secondary ? "secondary" : "primary"} ${className}`}
    >
      {children}
    </button>
  );
}
export function Avatar({ name, index }: { name: string; index: number }) {
  return (
    <span className={`avatar color-${index % 6}`}>
      {name.trim().slice(0, 1).toLocaleUpperCase() || index + 1}
    </span>
  );
}

export function Modal({
  title,
  children,
  onClose,
  t,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  t: Translation;
}) {
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const dialog = document.querySelector('[role="dialog"]');
        const items = dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,a[href]",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    const first = document.querySelector<HTMLElement>('[role="dialog"] button');
    first?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = prevOverflow;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="panel-heading">
          <h2 id="modal-title">{title}</h2>
          <button
            className="icon-button"
            aria-label={t.close}
            onClick={onClose}
          >
            <Icon icon={X} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
