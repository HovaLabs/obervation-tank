const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  add: "M12 5v14M5 12h14",
  upload: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
  down: "m6 9 6 6 6-6",
  settings: "M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  shrink: "M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5",
  tag: "M3 4h9l9 9-8 8-10-10Zm5 4v.5",
  endpoints: "M2 12 2 6l5 4q7-9 15 2-8 11-15 2l-5 4v-6Zm5-2v4m10-3v.5",
  display: "M2 6q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 18q2.5-3 5 0t5 0 5 0 5 0",
  appearance: "M12 3a9 9 0 1 0 0 18c3 0 1-3 2-4s7 1 7-5a9 9 0 0 0-9-9ZM7 12v.5M9 8v.5M14 7v.5M17 11v.5",
  about: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 8v.5M11 12h1v4h1",
};

export function Icon({ name, className = "size-[18px]" }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
