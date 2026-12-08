"use client";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { setLang, tr, useLang } from "@/i18n";
import { isSafeAvatar } from "@/lib/avatar";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Icon({ name, className, fill }: { name: string; className?: string; fill?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx("material-symbols-outlined select-none", className)}
      style={fill ? { fontVariationSettings: '"FILL" 1, "wght" 400, "GRAD" 0, "opsz" 24' } : undefined}
    >
      {name}
    </span>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-lime text-on-lime hover:bg-lime-dim active:scale-[0.98]",
  secondary: "bg-surface-high text-on-surface hover:bg-surface-highest active:scale-[0.98]",
  ghost: "bg-transparent text-lime hover:bg-surface-high",
  danger: "bg-surface-high text-danger hover:bg-surface-highest",
};

export function Button({
  variant = "secondary",
  size = "lg",
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "lg" | "md" | "sm"; icon?: string }) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-40 disabled:pointer-events-none",
        size === "lg" && "h-[50px] px-5 text-[17px]",
        size === "md" && "h-11 px-4 text-[15px]",
        size === "sm" && "h-9 px-3 text-[14px]",
        variants[variant],
        className,
      )}
    >
      {icon && <Icon name={icon} className="text-[20px]" />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "secondary",
  icon,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  icon?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex h-[50px] items-center justify-center gap-2 rounded-xl px-5 text-[17px] font-semibold transition active:scale-[0.98]",
        variants[variant],
        className,
      )}
    >
      {icon && <Icon name={icon} className="text-[20px]" />}
      {children}
    </Link>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  className,
  size = 36,
}: {
  icon: string;
  label: string;
  onClick?: () => void;
  className?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full bg-surface-high text-on-surface hover:bg-surface-highest", className)}
    >
      <Icon name={icon} className="text-[20px]" />
    </button>
  );
}

export function Avatar({
  name,
  color,
  src,
  size = 36,
  ring,
  dim,
}: {
  name: string;
  color: string;
  src?: string | null;
  size?: number;
  ring?: string;
  dim?: boolean;
}) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-on-lime"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: Math.round(size * 0.42),
        boxShadow: `0 0 0 2px ${ring ?? "var(--color-bg)"}`,
        opacity: dim ? 0.45 : 1,
      }}
    >
      {isSafeAvatar(src) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        letter
      )}
    </span>
  );
}

export function SectionHeader({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 pb-2 text-[13px] uppercase tracking-wide text-2nd">
      <span>{children}</span>
      {right}
    </div>
  );
}

export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("overflow-hidden rounded-xl bg-surface-container", className)}>{children}</div>;
}

export function Row({
  icon,
  label,
  value,
  chevron,
  onClick,
  divider = true,
  iconClass = "text-lime",
}: {
  icon?: string;
  label: ReactNode;
  value?: ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  divider?: boolean;
  iconClass?: string;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className="relative flex min-h-11 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-high/50"
    >
      {icon && <Icon name={icon} className={cx("text-[22px]", iconClass)} />}
      <span className="flex-1 text-[17px]">{label}</span>
      {value != null && <span className="text-[17px] text-2nd">{value}</span>}
      {chevron && <Icon name="chevron_right" className="text-[20px] text-3rd" />}
      {divider && <span className="absolute bottom-0 left-4 right-0 h-px bg-white/[0.08]" />}
    </Comp>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-lg bg-surface-container p-0.5">
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 flex-1 rounded-md text-[13px] transition",
            o.value === value ? "bg-surface-highest font-semibold text-on-surface" : "text-2nd",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NavBar({ left, title, right }: { left?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="grid h-11 grid-cols-[72px_1fr_72px] items-center">
      <div className="flex items-center">{left}</div>
      <div className="truncate text-center text-[17px] font-semibold">{title}</div>
      <div className="flex items-center justify-end">{right}</div>
    </div>
  );
}

export function BackLink({ href, label = tr("Quay lại") }: { href: string; label?: string }) {
  return (
    <Link href={href} aria-label={label} className="-ml-2 inline-flex h-11 w-11 items-center justify-center text-lime">
      <Icon name="chevron_left" className="text-[28px]" />
    </Link>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-[28%] bg-surface-high text-lime"
      style={{ width: size, height: size }}
    >
      <Icon name="conversion_path" className="" />
    </span>
  );
}

export function Spinner() {
  return <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-lime" />;
}

export function FullScreenMessage({ icon, title, body, action }: { icon: string; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container text-lime">
        <Icon name={icon} className="text-[30px]" />
      </span>
      <h1 className="text-[22px] font-semibold">{title}</h1>
      {body && <p className="max-w-sm text-[15px] text-2nd">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </main>
  );
}

/** VI / EN switch. The whole app re-renders in the new language. */
export function LangToggle({ className }: { className?: string }) {
  const lang = useLang();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "vi" ? "en" : "vi")}
      aria-label={tr("Chuyển sang tiếng Anh")}
      className={cx("flex h-9 items-center gap-1 rounded-full bg-surface-high px-3 text-[13px] font-semibold", className)}
    >
      <Icon name="translate" className="text-[18px]" />
      {lang === "vi" ? "EN" : "VI"}
    </button>
  );
}
