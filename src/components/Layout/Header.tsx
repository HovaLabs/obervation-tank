import { Link } from "react-router-dom";
import { Icon } from "./Icon";

export function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-border-primary bg-bg-secondary">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-4">
        <div className="flex items-center gap-3">
          <img src={import.meta.env.BASE_URL + "logo.svg"} alt="" className="h-7 w-auto sm:h-8"
            style={{ filter: "var(--logo-filter)" }} />
          <span className="whitespace-nowrap font-title text-base tracking-wider text-accent-primary max-[371px]:hidden sm:text-2xl">
            Observation Tank
          </span>
        </div>
        <Link to="/" className="btn-secondary shrink-0"><Icon name="back" /> Back to tank</Link>
      </div>
    </header>
  );
}
