import { useDeferredValue, useRef, useState } from "react";
import { useEndpoints } from "../../context/EndpointContext";
import { isFishDown } from "../../utils/fishStatus";
import { EndpointCard } from "./EndpointCard";

interface EndpointListProps {
  failingOnly?: boolean;
  onFailingChange?: (failing: boolean) => void;
}

export function EndpointList(props: EndpointListProps) {
  const { endpoints } = useEndpoints();
  if (!endpoints.length) {
    return (
      <p role="status" className="rounded-lg bg-surface-primary px-4 py-6 text-center text-sm text-text-secondary">
        No endpoints configured yet. Add an endpoint or import a CSV to see your first fish.
      </p>
    );
  }

  return <EndpointRows {...props} />;
}

function EndpointRows({ failingOnly = false, onFailingChange }: EndpointListProps) {
  const { endpoints, endpointStatuses } = useEndpoints();
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(searchQuery).trim().toLowerCase();

  const failing = endpoints.filter(({ id }) => isFishDown(endpointStatuses[id]));
  const visible = endpoints.filter(({ id, description, url }) => {
    // Keep the draft mounted even if its endpoint recovers while editing.
    if (id === editingId) return true;
    if (failingOnly && !isFishDown(endpointStatuses[id])) return false;
    return url.toLowerCase().includes(query) || description?.toLowerCase().includes(query);
  });

  function emptyMessage() {
    if (failingOnly && !failing.length) {
      const checking = endpoints.some(({ id }) =>
        !endpointStatuses[id] || endpointStatuses[id].status === "pending"
      );
      return checking ? "Checking endpoints for failures…" : "No endpoints are failing.";
    }
    return "No endpoints match your search.";
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Endpoint status" className="flex gap-1 text-sm">
          {[false, true].map((down) => (
            <button
              key={String(down)}
              type="button"
              aria-pressed={down === failingOnly}
              onClick={() => onFailingChange?.(down)}
              className="flex min-h-9 items-center gap-2 rounded-md px-3 font-medium text-text-secondary hover:bg-surface-secondary aria-pressed:bg-accent-bg aria-pressed:text-accent-primary forced-colors:aria-pressed:underline"
            >
              {down ? "Failing" : "All"}
              <span className={`text-xs tabular-nums ${down && failing.length ? "text-error-light" : ""}`}>
                {down ? failing.length : endpoints.length}
              </span>
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-60">
          <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="7.5" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            ref={search}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search endpoints..."
            aria-label="Search endpoints by URL or description"
            className="input-base w-full py-2 pl-9"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p role="status" className="border-y border-border-primary py-6 text-center text-sm text-text-secondary">
          {emptyMessage()}
        </p>
      ) : (
        <ul className="divide-y divide-border-primary border-y border-border-primary">
          {visible.map((endpoint) => (
            <EndpointCard
              key={endpoint.id}
              endpoint={endpoint}
              isEditing={editingId === endpoint.id}
              canEdit={editingId === null}
              onEdit={() => setEditingId(endpoint.id)}
              onClose={() => {
                setEditingId(null);
                if (failingOnly && !isFishDown(endpointStatuses[endpoint.id])) search.current?.focus();
              }}
            />
          ))}
        </ul>
      )}

      {/* Close a pending confirmation if endpoints are added or removed. */}
      <DeleteAll key={endpoints.length} count={endpoints.length} />
    </div>
  );
}

function DeleteAll({ count }: { count: number }) {
  const { removeAllEndpoints } = useEndpoints();
  const [confirming, setConfirming] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="mt-2 flex flex-wrap items-center justify-end gap-2"
      onKeyDown={(event) => {
        if (event.key === "Escape" && confirming) {
          setConfirming(false);
          deleteButton.current?.focus();
        }
      }}
    >
      {confirming && (
        <p role="alert" id="delete-all-warning" className="mr-auto text-sm text-text-primary">
          Delete all {count} {count === 1 ? "endpoint" : "endpoints"}? This cannot be undone.
        </p>
      )}
      <button
        ref={deleteButton}
        type="button"
        onClick={() => setConfirming(!confirming)}
        className={confirming ? "btn-secondary" : "min-h-9 text-[13px] text-text-secondary hover:text-error-light hover:underline"}
      >
        {confirming ? "Cancel" : "Delete all endpoints"}
      </button>
      {confirming && (
        <button
          type="button"
          className="btn-remove"
          aria-describedby="delete-all-warning"
          onClick={removeAllEndpoints}
        >
          Delete all
        </button>
      )}
    </div>
  );
}
