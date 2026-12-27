import React from "react";
import { useCSVParser } from "../../hooks/useCSVParser";
import { Credentials } from "../../context/EndpointContext";

interface CSVImportSectionProps {
  onAddEndpoint: (url: string, description: string, credentials: Credentials | null) => void;
}

export function CSVImportSection({ onAddEndpoint }: CSVImportSectionProps): React.ReactElement {
  const { handleImportCSV, importResult } = useCSVParser();

  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="btn-primary relative cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-primary">
          Choose CSV file
          <input
            type="file"
            accept=".csv"
            onChange={(e) => handleImportCSV(e, onAddEndpoint)}
            className="sr-only"
          />
        </label>
        <a
          href={import.meta.env.BASE_URL + "TEMPLATE_ENDPOINT_IMPORT.csv"}
          download
          className="font-medium text-accent-primary underline underline-offset-4 hover:text-accent-hover"
        >
          Download template
        </a>
      </div>

      <details className="mt-3 text-text-secondary">
        <summary className="w-fit cursor-pointer py-1 hover:text-accent-primary">
          CSV format
        </summary>
        <div className="mt-2 space-y-2 text-[13px] leading-relaxed">
          <p>Include a <code>url</code> column. Use <code>description</code> for the optional fish name.</p>
          <p>
            For authenticated endpoints, set <code>authType</code> to <code>basic</code> with
            {" "}<code>username</code> and <code>password</code>, <code>bearer</code> with
            {" "}<code>token</code>, or <code>apikey</code> with <code>headerName</code> and
            {" "}<code>headerValue</code>. Credentials are stored in this browser without encryption.
          </p>
          <pre className="overflow-x-auto rounded-md bg-surface-secondary p-3 text-xs leading-relaxed" tabIndex={0}>
            {`url,description,authType,username,password,token,headerName,headerValue
https://api.example.com/health,Main API,none,,,,,
https://api.example.com/status,Secure API,basic,admin,secret,,,
https://api.example.com/ping,Token API,bearer,,,my-token,,
https://api.example.com/check,Key API,apikey,,,,X-API-Key,my-key`}
          </pre>
        </div>
      </details>

      {importResult && (
        <div
          role={importResult.success ? "status" : "alert"}
          className={`mt-3 break-words rounded-md p-3 ${
            importResult.success ? "bg-success-bg text-success" : "bg-error-bg text-error-light"
          }`}
        >
          <p>{importResult.message}</p>
          {importResult.errors && importResult.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-4 text-xs text-error-light">
              {importResult.errors.slice(0, 5).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
              {importResult.errors.length > 5 && (
                <li>...and {importResult.errors.length - 5} more</li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
