import { useId, useRef, useState } from "react";
import { Endpoint, useEndpoints } from "../../context/EndpointContext";
import { useStatusBadge } from "../../hooks/useStatusBadge";
import { hexToHsl, hslToHex } from "../../utils/colorUtils";
import { isFishDown } from "../../utils/fishStatus";
import { FishPreview } from "../Visualization/FishPreview";
import { speciesFor, type FishType } from "../Visualization/fishSpecies";
import { FishTypeSelect } from "./FishTypeSelect";

interface EndpointCardProps {
  endpoint: Endpoint;
  isEditing: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
}

export function EndpointCard({ endpoint, isEditing, canEdit, onEdit, onClose }: EndpointCardProps) {
  const { endpointStatuses, updateEndpoint, pingEndpoint, removeEndpoint, hslToRgb } = useEndpoints();
  const { getStatusBadge } = useStatusBadge();
  const status = endpointStatuses[endpoint.id];
  const name = endpoint.description || endpoint.url;
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [fishType, setFishType] = useState<FishType>("random");
  const [color, setColor] = useState("");
  const [error, setError] = useState("");
  const errorId = useId();
  const urlInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  function startEditing() {
    setDescription(endpoint.description || "");
    setUrl(endpoint.url);
    setFishType(endpoint.fishType ?? "random");
    setColor(hslToHex(endpoint.color));
    setError("");
    onEdit();
  }

  function closeEditor() {
    editButton.current?.focus();
    onClose();
  }

  function save() {
    try {
      new URL(url);
    } catch {
      setError(url.trim() ? "Please enter a valid URL (including http:// or https://)" : "Please enter a URL");
      urlInput.current?.focus();
      return;
    }
    updateEndpoint(endpoint.id, { description, url, fishType, color: hexToHsl(color) });
    closeEditor();
  }

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4">
      <div className="h-12 w-16 overflow-hidden rounded-lg bg-surface-secondary sm:h-16 sm:w-24">
        <FishPreview
          id={endpoint.id}
          fishType={speciesFor(endpoint.id, isEditing ? fishType : endpoint.fishType, endpoint.randomSpecies)}
          color={hslToRgb(isEditing ? hexToHsl(color) : endpoint.color)}
          hasError={isFishDown(status)}
        />
      </div>
      <div className="[overflow-wrap:anywhere]">
        <p className="text-[15px] font-semibold text-text-primary">{name}</p>
        {endpoint.description && <p className="mt-0.5 text-[13px] text-text-secondary">{endpoint.url}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {getStatusBadge(endpoint.id)}
          {endpoint.credentials && endpoint.credentials.type !== "none" && (
            <span className="badge-auth">{endpoint.credentials.type}</span>
          )}
          {status?.lastChecked && (
            <span className="text-xs text-text-muted">
              Last checked: <time dateTime={status.lastChecked} title={new Date(status.lastChecked).toLocaleString()}>
                {new Date(status.lastChecked).toLocaleTimeString()}
              </time>
            </span>
          )}
        </div>
        {status?.error && <p className="mt-1 text-[13px] text-error-light">{status.error}</p>}
      </div>

      <div role="group" aria-label={`Actions for ${name}`} className="col-span-2 flex flex-wrap justify-end gap-2 sm:col-span-1">
        <button
          ref={editButton}
          type="button"
          className="btn-secondary disabled:opacity-50"
          onClick={isEditing ? closeEditor : startEditing}
          aria-expanded={isEditing}
          disabled={!canEdit && !isEditing}
          title="Edit endpoint"
        >
          Edit
        </button>
        <button type="button" onClick={() => pingEndpoint(endpoint)} className="btn-ping" title="Ping now">
          Ping
        </button>
        {!isEditing && (
          <button type="button" onClick={() => removeEndpoint(endpoint.id)} className="btn-remove" title="Remove endpoint">
            Remove
          </button>
        )}
      </div>
      {isEditing && (
        <form
          aria-label={`Edit ${name}`}
          className="col-span-full grid gap-3 sm:grid-cols-[3fr_2fr_minmax(10rem,1.6fr)]"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeEditor();
          }}
        >
          <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-text-secondary">
            Endpoint URL
            <input
              ref={urlInput}
              type="url"
              required
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setError("");
              }}
              placeholder="https://api.example.com/health"
              aria-label="Edit endpoint URL"
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              className="input-base min-w-0"
            />
          </label>
          <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-text-secondary">
            Name (optional)
            <input
              autoFocus
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Main API"
              aria-label="Edit endpoint name"
              className="input-base min-w-0"
            />
          </label>
          <FishTypeSelect editing value={fishType} onChange={setFishType} />
          {error && <span id={errorId} role="alert" className="col-span-full text-sm text-error-light">{error}</span>}
          <div className="col-span-full flex flex-wrap items-center gap-2">
            <label className="mr-auto flex items-center gap-2 text-sm text-text-secondary">
              Fish color
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                aria-label="Edit fish color"
                className="h-9 w-12 cursor-pointer rounded-md border border-border-secondary bg-transparent"
              />
            </label>
            <button type="button" onClick={closeEditor} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-ping">Save</button>
          </div>
        </form>
      )}
    </li>
  );
}
