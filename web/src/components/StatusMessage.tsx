import { AlertCircle, Info, RotateCw } from "lucide-react";

interface StatusMessageProps {
  kind: "loading" | "error" | "empty";
  title: string;
  detail?: string;
  onRetry?: () => void;
}

export function StatusMessage({ kind, title, detail, onRetry }: StatusMessageProps) {
  return (
    <div className={`status-message status-message--${kind}`} role={kind === "error" ? "alert" : "status"}>
      {kind === "loading"
        ? <span className="status-message__skeleton" aria-hidden="true" />
        : kind === "error"
          ? <AlertCircle size={20} aria-hidden="true" />
          : <Info size={20} aria-hidden="true" />}
      <div className="status-message__copy">
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </div>
      {onRetry && (
        <button className="text-button" type="button" onClick={onRetry}>
          <RotateCw size={15} aria-hidden="true" /> Tentar novamente
        </button>
      )}
    </div>
  );
}
