import React, { memo, useMemo, useRef, useState, useEffect, Suspense } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, Cell, PieChart, Pie, Sector, LabelList
} from 'recharts';
import {
  Sparkles, Film, Star, Award, TrendingUp, Target,
  BarChart3, PieChart as PieChartIcon, Users
} from 'lucide-react';
import type { MediaItem, UserReview } from '../types';
import { computeCinephileStats } from '../lib/cinephileRanks';

// ============================================================
// PRE-CONFIGURED CHART COMPONENTS (Memoized)
// ============================================================

interface GenreBarChartProps {
  myListEntries: { media: MediaItem; review: UserReview }[];
  height?: number;
}

export const GenreBarChart = memo(function GenreBarChart({ myListEntries, height = 300 }: GenreBarChartProps) {
  const data = useMemo(() => {
    const genreCounts: Record<string, number> = {};
    myListEntries.forEach(({ review }) => {
      if (review.status === 'terminada') {
        (review.genres || []).forEach((g) => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
      }
    });
    return Object.entries(genreCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 12)
      .map(([genre, count]) => ({ genre, count }));
  }, [myListEntries]);

  if (data.length === 0) return null;

  const COLORS = ['#f43f5e', '#fb7185', '#f97316', '#fbbf24', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#ec4899'];

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <YAxis type="category" dataKey="genre" width={120} axisLine={false} tickLine={false} tick={{ fill: '#e2e8f0', fontSize: 11 }} />
        <Tooltip
          contentStyle={{ background: '#1e1e24', border: '1px solid #334155', borderRadius: '8px' }}
          labelStyle={{ color: '#f43f5e', fontWeight: 600 }}
          formatter={(value: number) => [`${value} películas`, 'Películas']}
        />
        <Legend />
        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
          {data.map((_, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
});

interface GenrePieChartProps {
  myListEntries: { media: MediaItem; review: UserReview }[];
  height?: number;
}

export const GenrePieChart = memo(function GenrePieChart({ myListEntries, height = 300 }: GenrePieChartProps) {
  const data = useMemo(() => {
    const genreCounts: Record<string, number> = {};
    myListEntries.forEach(({ review }) => {
      if (review.status === 'terminada') {
        (review.genres || []).forEach((g) => {
          genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
      }
    });
    return Object.entries(genreCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([name, value], i) => ({ name, value, fill: ['#f43f5e', '#fb7185', '#f97316', '#fbbf24', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4'][i % 8] }));
  }, [myListEntries]);

  if (data.length === 0) return null;

  const COLORS = data.map(d => d.fill);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          dataKey="value"
          nameKey="name"
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          labelLine={false}
        >
          {data.map((_, i) => (
            <Cell key={`cell-${i}`} fill={COLORS[i]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ background: '#1e1e24', border: '1px solid #334155', borderRadius: '8px' }}
          formatter={(value: number) => [`${value} películas`, 'Películas']}
        />
      </PieChart>
    </ResponsiveContainer>
  );
});

interface StatsAreaChartProps {
  myListEntries: { media: MediaItem; review: UserReview }[];
  height?: number;
}

export const StatsAreaChart = memo(function StatsAreaChart({ myListEntries, height = 200 }: StatsAreaChartProps) {
  const data = useMemo(() => {
    const yearCounts: Record<number, number> = {};
    myListEntries.forEach(({ review }) => {
      if (review.status === 'terminada' && review.watchedDate) {
        const year = new Date(review.watchedDate).getFullYear();
        if (year >= 2010 && year <= new Date().getFullYear()) {
          yearCounts[year] = (yearCounts[year] || 0) + 1;
        }
      }
    });
    return Object.entries(yearCounts)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([year, count]) => ({ year: String(year), count }));
  }, [myListEntries]);

  if (data.length === 0) return null;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <Tooltip
          contentStyle={{ background: '#1e1e24', border: '1px solid #334155', borderRadius: '8px' }}
          formatter={(value: number) => [`${value} películas`, 'Películas']}
        />
        <Bar dataKey="count" fill="#f43f5e" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
});

// ============================================================
// ENHANCED USER STATS PANEL (uses lazy-loaded charts)
// ============================================================

interface UserStatsPanelProps {
  standalone?: boolean;
  myListEntries?: { media: MediaItem; review: UserReview }[];
  mediaList?: MediaItem[];
}

export const EnhancedUserStatsPanel = memo(function EnhancedUserStatsPanel({ 
  standalone = false, 
  myListEntries = [], 
  mediaList = [] 
}: UserStatsPanelProps) {
  const [chartsLoaded, setChartsLoaded] = useState(false);
  const [chartError, setChartError] = useState<Error | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setChartsLoaded(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => setChartsLoaded(true), 3000);
    return () => clearTimeout(timeout);
  }, []);

  const stats = computeCinephileStats(myListEntries, mediaList);

  if (!standalone && !chartsLoaded) {
    return (
      <div ref={containerRef} className="space-y-6">
        <div className="h-64 w-full animate-pulse bg-[#111114] rounded-2xl" />
      </div>
    );
  }

  if (chartError) {
    return (
      <div ref={containerRef} className="space-y-4 text-center">
        <div className="text-rose-400">Error al cargar gráficos</div>
        <button 
          onClick={() => { setChartsLoaded(false); setChartError(null); }}
          className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600/30 rounded-lg text-sm text-rose-300"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-6">
      {/* Level & XP */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-500/10 via-rose-600/5 to-amber-500/10 border border-rose-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${stats.level.gradient} ${stats.level.border}`}>
              <span className="text-2xl">{stats.level.icon}</span>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Nivel {stats.level.level}</p>
              <h2 className={`${stats.level.textColor} font-display font-bold text-2xl sm:text-3xl`}>
                {stats.level.title}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-4 text-right sm:ml-auto">
            <div className="w-48 sm:w-64">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">XP</span>
                <span className="font-bold text-white">{stats.xp.toLocaleString()} / {stats.level.nextXp?.toLocaleString() || '∞'}</span>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full transition-all duration-500" 
                  style={{ width: `${stats.levelProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Key Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Film, label: 'En lista', value: stats.badges.find(b => b.id === 'primera_funcion')?.progress || 0, color: 'from-rose-500 to-rose-600' },
          { icon: Star, label: 'Terminadas', value: stats.statusCounts.terminada, color: 'from-emerald-500 to-teal-600' },
          { icon: Award, label: '5★', value: stats.badges.find(b => b.id === 'cinco_estrellas')?.progress || 0, color: 'from-amber-500 to-yellow-600' },
          { icon: Users, label: 'Géneros', value: stats.badges.find(b => b.id === 'explorador_generos')?.progress || 0, color: 'from-sky-500 to-indigo-600' },
        ].map((stat, i) => (
          <div key={i} className="p-4 rounded-2xl bg-[#111114] border border-white/10">
            <div className="flex items-center gap-2 mb-1">
              <div className={`p-2 rounded-xl ${stat.color} text-white/90`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{stat.label}</span>
            </div>
            <p className="font-display font-bold text-2xl text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      {chartsLoaded && (
        <Suspense fallback={<div className="h-64 w-full animate-pulse bg-[#111114] rounded-2xl" />}>
          <LazyGenreCharts myListEntries={myListEntries} />
        </Suspense>
      )}

      {/* Badges */}
      <div>
        <h3 className="text-lg font-display font-bold text-white mb-3 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          Logros ({stats.unlockedCount} / {stats.badges.length})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {stats.badges.map((badge) => (
            <div 
              key={badge.id} 
              className={`p-4 rounded-2xl border-2 transition-all ${badge.unlocked 
                ? `${badge.accent} border-opacity-40` 
                : 'bg-[#0A0A0B] border-white/5 opacity-50'}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xl">{badge.icon}</span>
                <span className={`font-bold ${badge.unlocked ? 'text-white' : 'text-slate-500'}`}>
                  {badge.title}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className={badge.unlocked ? 'text-emerald-400' : 'text-slate-500'}>
                  {badge.unlocked ? 'Desbloqueado' : `${badge.progress} / ${badge.target}`}
                </span>
                <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all ${badge.unlocked 
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400' 
                      : 'bg-gradient-to-r from-slate-600 to-slate-700'}`}
                    style={{ width: `${(badge.progress / badge.target) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

const LazyGenreCharts = memo(function LazyGenreCharts({ myListEntries }: { myListEntries: { media: MediaItem; review: UserReview }[] }) {
  const [charts, setCharts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;
    import('./recharts-components')
      .then(({ GenreBarChart, GenrePieChart, StatsAreaChart }) => {
        if (mounted) setCharts({ GenreBarChart, GenrePieChart, StatsAreaChart });
      })
      .catch((err) => { if (mounted) setError(err); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (loading) return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="h-64 w-full animate-pulse bg-[#111114] rounded-2xl" />
      <div className="h-64 w-full animate-pulse bg-[#111114] rounded-2xl" />
    </div>
  );
  if (error) return <div className="text-center text-rose-400 py-8">Error al cargar gráficos</div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="p-4 rounded-2xl bg-[#111114] border border-white/10">
        <h4 className="font-bold text-white mb-3 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-rose-400" />
          Películas por Género
        </h4>
        <charts.GenreBarChart myListEntries={myListEntries} height={280} />
      </div>
      <div className="p-4 rounded-2xl bg-[#111114] border border-white/10">
        <h4 className="font-bold text-white mb-3 flex items-center gap-2">
          <PieChartIcon className="w-5 h-5 text-amber-400" />
          Distribución de Géneros
        </h4>
        <charts.GenrePieChart myListEntries={myListEntries} height={280} />
      </div>
      <div className="p-4 rounded-2xl bg-[#111114] border border-white/10 lg:col-span-2">
        <h4 className="font-bold text-white mb-3 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-400" />
          Evolución Anual
        </h4>
        <charts.StatsAreaChart myListEntries={myListEntries} height={200} />
      </div>
    </div>
  );
});

export { computeCinephileStats } from '../lib/cinephileRanks';