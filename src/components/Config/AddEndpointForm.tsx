import React, { useId, useState } from "react";
import { Credentials, AuthType } from "../../context/EndpointContext";
import { addEndpointAction } from "../../utils/formUtils";
import type { FishType } from "../Visualization/fishSpecies";
import { FishTypeSelect } from "./FishTypeSelect";

interface AddEndpointFormProps {
  onAddEndpoint: (url: string, description: string, credentials: Credentials | null, fishType: FishType) => void;
}

const authLabels = {
  none: "No authentication",
  basic: "Basic auth",
  bearer: "Bearer token",
  apikey: "API key",
} satisfies Record<AuthType, string>;

const field = "grid min-w-0 gap-1.5 text-[13px] font-medium text-text-secondary";

export function AddEndpointForm({ onAddEndpoint }: AddEndpointFormProps): React.ReactElement {
  const [fishType, setFishType] = useState<FishType>("random");
  const [authType, setAuthType] = useState<AuthType>("none");
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [isPending, setPending] = useState(false);
  const errorId = useId();

  // Keep drafts intact on validation failures and during background status updates.
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setAdded(false);
    setPending(true);
    const result = await addEndpointAction({ error: null, success: false }, new FormData(form));
    setPending(false);
    setError(result.error);
    if (!result.data) {
      form.querySelector<HTMLInputElement>('[name="url"]')?.focus();
      return;
    }

    const { url, description, credentials } = result.data;
    onAddEndpoint(url, description, credentials, fishType);
    form.reset();
    form.querySelector("details")?.removeAttribute("open");
    setFishType("random");
    setAuthType("none");
    setAdded(true);
  }

  return (
    <form
      aria-label="New endpoint"
      noValidate
      onSubmit={submit}
      onChange={() => setAdded(false)}
      className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto]"
    >
      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[3fr_2fr_minmax(10rem,1.6fr)]">
        <label className={field}>
          Endpoint URL
          <input
            type="url"
            name="url"
            placeholder="https://api.example.com/health"
            required
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onChange={() => setError(null)}
            className="input-base min-w-0"
          />
        </label>
        <label className={field}>
          Name (optional)
          <input
            type="text"
            name="description"
            placeholder="Main API"
            className="input-base min-w-0"
          />
        </label>
        <FishTypeSelect value={fishType} onChange={setFishType} />
        {error && (
          <p role="alert" id={errorId} className="text-sm text-error-light col-span-full">
            {error}
          </p>
        )}
      </div>

      <details className="min-w-0 sm:open:col-span-2">
        <summary className="w-fit cursor-pointer text-sm font-medium leading-10 text-accent-primary hover:text-accent-hover">
          Authentication {authType === "none" ? "(optional)" : `· ${authLabels[authType]}`}
        </summary>
        <div className="grid gap-3 pt-1 sm:grid-cols-3">
          <label className={field}>
            Authentication type
            <select
              name="authType"
              value={authType}
              onChange={(e) => setAuthType(e.target.value as AuthType)}
              className="input-base min-w-0 cursor-pointer"
            >
              {Object.entries(authLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          {authType === "basic" && (
            <>
              <label className={field}>
                Username
                <input name="username" autoComplete="off" className="input-base min-w-0" />
              </label>
              <label className={field}>
                Password
                <input type="password" name="password" autoComplete="off" className="input-base min-w-0" />
              </label>
            </>
          )}
          {authType === "bearer" && (
            <label className={`${field} sm:col-span-2`}>
              Bearer token
              <input type="password" name="bearerToken" autoComplete="off" className="input-base min-w-0" />
            </label>
          )}
          {authType === "apikey" && (
            <>
              <label className={field}>
                Header name
                <input name="apiKeyName" placeholder="X-API-Key" className="input-base min-w-0" />
              </label>
              <label className={field}>
                API key value
                <input type="password" name="apiKeyValue" autoComplete="off" className="input-base min-w-0" />
              </label>
            </>
          )}
        </div>
        {authType !== "none" && (
          <p className="mt-2 text-xs text-text-secondary">
            Credentials are stored in this browser without encryption.
          </p>
        )}
      </details>

      <button type="submit" className="btn-primary sm:col-start-2" disabled={isPending}>
        {isPending ? "Saving…" : "Save endpoint"}
      </button>
      {added && (
        <p className="text-sm text-success sm:col-span-2" role="status">Endpoint added.</p>
      )}
    </form>
  );
}
