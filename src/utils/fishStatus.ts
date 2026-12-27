import type { EndpointStatus } from "../context/EndpointContext";

// An optimistic retry keeps the last error until the endpoint recovers.
export function isFishDown(status?: EndpointStatus) {
  return status?.status === "error" || (status?.status === "pending" && !!status.error);
}
