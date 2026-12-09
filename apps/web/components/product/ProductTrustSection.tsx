import type { Product } from "@/types/product";

export default function ProductTrustSection() {
  const items = [
    {
      title: "Trayectoria editorial",
      text: "Una propuesta pensada para lectores, comunidades y procesos de formación.",
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v14H6.5A2.5 2.5 0 0 0 4 20.5V6.5Z" />
          <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />
        </svg>
      ),
    },
    {
      title: "Acompañamiento en la fe",
      text: "Contenido seleccionado para profundizar, reflexionar y crecer espiritualmente.",
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M12 3v18M7 8h10" strokeLinecap="round" />
          <path d="M7.5 8c0 4 2 7 4.5 10 2.5-3 4.5-6 4.5-10" />
        </svg>
      ),
    },
    {
      title: "Atención al lector",
      text: "Una experiencia clara y cercana para encontrar el libro que necesitas.",
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 12a8 8 0 1 0 16 0A8 8 0 0 0 4 12Z" />
          <path d="M9 10c.2-1.2 1.2-2 2.8-2 1.7 0 2.7 1 2.7 2.2 0 1.6-1.8 1.8-2.3 3.2" strokeLinecap="round" />
          <circle cx="12" cy="16.2" r=".7" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
  ];

  return (
    <section className="mt-12 sm:mt-16 border-y border-gray-200 bg-white/70">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {items.map((item) => (
            <div key={item.title} className="flex gap-4 items-start">
              <div className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-800">
                {item.icon}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-gray-600">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
