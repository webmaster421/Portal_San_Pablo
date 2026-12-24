interface Props {
  open?: boolean;
  onToggle?: () => void;
}

export default function HomeRightSidebar({ open = true, onToggle }: Props) {
  return (
    <aside
      className={[
        "hidden lg:flex flex-col border-l border-gray-200 bg-white z-10 shrink-0 overflow-hidden transition-all duration-300 ease-in-out",
        open ? "lg:w-80 opacity-100" : "lg:w-0 opacity-0 border-l-0 pointer-events-none",
      ].join(" ")}
    >
      <div className="w-80 flex flex-col h-full">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 shrink-0">
          <span className="text-sm font-medium text-gray-700 ">Carrito</span>
          <button
            type="button"
            onClick={onToggle}
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
            aria-label="Ocultar panel derecho"
            title="Ocultar panel derecho"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M3 4h2l1.1 10.2a1 1 0 0 0 1 .9h8.7a1 1 0 0 0 1-.8L18 8H7" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="9" cy="18.5" r="1.2" />
              <circle cx="15.5" cy="18.5" r="1.2" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-5 lg:space-y-6 lg:h-[100vh]">
          {/* Statistic */}
          <div className="skeleton-card p-5 shrink-0  text-white">
            
          </div>

          {/* Tu autor */}
          <div className="skeleton-card p-5 shrink-0">
            


          </div>
        </div>
      </div>
    </aside>
  );
}
