import { useState } from "react";
import type { TeamRecord } from "../types/data";
import { getNbbTeamBrand } from "../lib/nbbTeamLogos";

interface TeamCrestProps {
  team: TeamRecord;
  size?: "small" | "large" | "chart";
}

export function TeamCrest({ team, size = "small" }: TeamCrestProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { logoUrl, abbreviation } = getNbbTeamBrand(team);

  return (
    <span className={`team-crest team-crest--${size}`} aria-hidden="true">
      {logoUrl && !imageFailed
        ? <img src={logoUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} />
        : <span>{abbreviation}</span>}
    </span>
  );
}
