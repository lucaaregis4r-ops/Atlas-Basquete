import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { Activity, Crosshair, Percent, Rows3, TrendingUp, Trophy, UsersRound } from "lucide-react";

export type Section = "resumo" | "equipes" | "eficiencia" | "arremessos" | "atletas" | "jogos" | "previsoes";

const sections: { id: Section; label: string; icon: typeof Trophy }[] = [
  { id: "resumo", label: "Resumo", icon: Trophy },
  { id: "equipes", label: "Equipes", icon: UsersRound },
  { id: "eficiencia", label: "Eficiência", icon: Percent },
  { id: "arremessos", label: "Arremessos", icon: Crosshair },
  { id: "atletas", label: "Atletas", icon: Activity },
  { id: "jogos", label: "Jogos", icon: Rows3 },
  { id: "previsoes", label: "Previsões", icon: TrendingUp },
];

interface SectionNavProps {
  active: Section;
  onChange: (section: Section) => void;
}

export function SectionNav({ active, onChange }: SectionNavProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight"
      ? (index + 1) % sections.length
      : event.key === "ArrowLeft"
        ? (index - 1 + sections.length) % sections.length
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? sections.length - 1
            : -1;
    if (next < 0) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    onChange(sections[next].id);
  }

  return (
    <nav className="section-nav" aria-label="Áreas do scouting">
      <div className="section-nav__scroll" role="tablist" aria-label="Análise da equipe">
        {sections.map(({ id, label, icon: Icon }, index) => (
          <button
            key={id}
            ref={(node) => { buttons.current[index] = node; }}
            id={`tab-${id}`}
            className={`section-tab${active === id ? " is-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={active === id}
            aria-controls={active === id ? "active-panel" : undefined}
            tabIndex={active === id ? 0 : -1}
            onClick={() => onChange(id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
