import { CircleHelp } from "lucide-react";
import type { Competition, SeasonReference } from "../types/data";

interface AppHeaderProps {
  competition?: Competition;
  season?: SeasonReference;
  aboutOpen: boolean;
  onAbout: () => void;
}

export function AppHeader({ competition, season, aboutOpen, onAbout }: AppHeaderProps) {
  return (
    <header className="app-header">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="Atlas Basquete, início">
        <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="16.5" />
          <path d="M20 3.5c-5.6 5.8-8.4 11.3-8.4 16.5s2.8 10.7 8.4 16.5M20 3.5c5.6 5.8 8.4 11.3 8.4 16.5S25.6 30.7 20 36.5M3.5 20h33" />
          <path d="M6.2 10.4c4 3.1 8.6 4.6 13.8 4.6s9.8-1.5 13.8-4.6M6.2 29.6C10.2 26.5 14.8 25 20 25s9.8 1.5 13.8 4.6" />
        </svg>
        <span className="brand-wordmark">ATLAS <span>BASQUETE</span></span>
      </a>

      <div className="header-context" aria-live="polite">
        <span className="header-context__competition">{competition?.name ?? "Scouting"}</span>
        {season && <span className="header-context__divider" aria-hidden="true" />}
        <span className="header-context__season">{season?.label ?? "Escolha um recorte"}</span>
      </div>

      <div className="header-actions">
        <span className="observed-pill"><span className="observed-dot" />Registros observados</span>
        <button className="icon-button help-button" type="button" onClick={onAbout} aria-label="Sobre os dados" aria-expanded={aboutOpen} aria-controls="methodology-panel">
          <CircleHelp size={18} strokeWidth={1.7} aria-hidden="true" />
          <span>Sobre</span>
        </button>
      </div>
    </header>
  );
}
