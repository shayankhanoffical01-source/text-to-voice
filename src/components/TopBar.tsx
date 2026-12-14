interface TopBarProps {
  onRestoreOriginal: () => void;
  isDefaultScript: boolean;
}

export function TopBar({onRestoreOriginal, isDefaultScript}: TopBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
        <a
          href="#studio-top"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
        >
          Sada Voice Studio
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#script-workspace"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Script Editor
          </a>
          <a
            href="#voice-direction"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Male Voices
          </a>
          <a
            href="#studio-output"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Audio Output
          </a>
          <a
            href="#beat-breakdown"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Ad Structure
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRestoreOriginal}
            disabled={isDefaultScript}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Restore Original Script
          </button>
        </div>
      </div>
    </header>
  );
}
