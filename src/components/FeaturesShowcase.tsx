import React from 'react';
import { ListPlus, Search, Sparkles } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    icon: Search,
    title: 'Encuentra tu próxima historia',
    description:
      'Explora el catálogo destacado o busca cualquier película, serie o anime que quieras registrar.',
  },
  {
    number: '02',
    icon: ListPlus,
    title: 'Guarda y organiza',
    description:
      'Añádela a tu lista como Pendiente, En proceso o Terminada. Tu bitácora queda privada y sincronizada.',
  },
  {
    number: '03',
    icon: Sparkles,
    title: 'Puntúa y descubre',
    description:
      'Califica con criterio, escribe tu crítica y recibe recomendaciones de CineMatch según tus gustos.',
  },
];

export const FeaturesShowcase: React.FC = () => {
  return (
    <section id="features-showcase-section" className="scroll-mt-24 space-y-8">
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
          Así de simple
        </span>
        <h2 className="text-2xl sm:text-4xl font-display font-black text-white tracking-tight">
          Cómo funciona
        </h2>
        <p className="text-sm text-slate-400">
          Tres pasos para convertir cada película que ves en parte de tu historia cinéfila.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.number}
              className="relative p-6 rounded-3xl bg-[#111114] border border-white/10 space-y-4"
            >
              <span className="absolute top-5 right-6 text-3xl font-display font-black text-white/[0.06]">
                {step.number}
              </span>
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-display font-bold text-white pr-8">{step.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{step.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};
