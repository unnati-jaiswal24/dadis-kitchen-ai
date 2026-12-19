import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Compass,
  ChefHat,
  Pause,
  Play,
  SkipForward,
  X,
} from 'lucide-react';
import { DESTINATIONS } from '../data/destinationRegistry';
import IndiaAtlas from '../components/atlas/IndiaAtlas';

export default function ExploreIndiaPage() {
  const [selected, setSelected] = useState(null);
  const [stage, setStage] = useState('idle'); // 'idle' | 'flight' | 'arrival' | 'recipe'
  const [isPlaying, setIsPlaying] = useState(false);
  const [search, setSearch] = useState('');
  const [resetCounter, setResetCounter] = useState(0);

  const [journeyId, setJourneyId] = useState(0);
  const journeyRef = useRef(0);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DESTINATIONS;
    return DESTINATIONS.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q)
    );
  }, [search]);

  const startJourney = useCallback((dest) => {
    const id = ++journeyRef.current;
    setJourneyId(id);
    setSelected(dest);
    setIsPlaying(true);
    setStage('flight');
  }, []);

  const onArrive = useCallback((id) => {
    if (id !== journeyRef.current) return;
    setStage((current) => current === 'flight' ? (reducedMotion ? 'recipe' : 'arrival') : current);
    if (reducedMotion) setIsPlaying(false);
  }, [reducedMotion]);

  useEffect(() => {
    if (stage !== 'arrival' || !isPlaying) return;
    const timer = setTimeout(() => {
      setStage('recipe');
      setIsPlaying(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [stage, isPlaying, journeyId]);

  const skipToRecipe = () => {
    setIsPlaying(false);
    setStage('recipe');
  };

  const exitJourney = useCallback(() => {
    ++journeyRef.current;
    setIsPlaying(false);
    setStage('idle');
    setSelected(null);
    setResetCounter((c) => c + 1);
  }, []);

  const inJourney = Boolean(selected) && stage !== 'idle';
  useEffect(() => {
    if (!inJourney) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => { if (event.key === 'Escape') exitJourney(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [inJourney, exitJourney]);

  return (
    <div className="relative flex min-h-[calc(100vh-73px)] flex-col bg-[#F6EEDF] text-[#302017]">
      {/* Header hidden while inside full-viewport journey */}
      {!inJourney && (
        <div className="mx-auto w-full max-w-7xl px-6 pb-5 pt-8 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 border-b border-[#D8C7AE] pb-5 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#687352]">
                Explore regional kitchens
              </p>
              <h1 className="mt-2 font-serif text-4xl font-medium text-[#302017] sm:text-5xl">
                A Taste of India
              </h1>
            </div>
            <p className="font-hand text-2xl text-[#A94E30]">
              select any dish to begin the journey
            </p>
          </div>
        </div>
      )}

      {/* Main layout: Sidebar + Map (Map expands full-viewport when inJourney is true) */}
      <div
        className={
          inJourney
            ? 'fixed inset-0 z-50 flex flex-col bg-[#EAE0CE]'
            : 'mx-auto grid w-full max-w-7xl flex-1 gap-6 px-6 pb-12 lg:grid-cols-12 lg:px-8'
        }
      >
        {/* Left-hand recipe list (hidden during full-viewport journey) */}
        {!inJourney && (
          <aside className="flex flex-col gap-4 lg:col-span-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#687352]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dish, city, or state..."
                className="w-full border border-[#D8C7AE] bg-[#F6EEDF] py-2.5 pl-10 pr-4 text-sm text-[#302017] placeholder:text-[#5A463B]/60 focus:border-[#A94E30] focus:outline-none"
              />
            </div>

            <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {filtered.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => startJourney(dest)}
                  className="flex w-full items-center gap-3.5 border border-[#D8C7AE] bg-[#F6EEDF] p-3 text-left transition-colors hover:border-[#A94E30]"
                >
                  {dest.image ? <img src={dest.image} alt="" loading="lazy" className="h-14 w-16 shrink-0 object-cover" /> : <span className="grid h-14 w-16 shrink-0 place-items-center bg-[#EAE0CE] text-[#A94E30]"><ChefHat aria-hidden="true" className="h-6 w-6" /></span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#687352]">
                      <MapPin className="h-3 w-3 text-[#A94E30]" />
                      <span className="truncate">
                        {dest.city}, {dest.state}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-serif text-lg font-medium text-[#302017]">
                      {dest.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Map container */}
        <section
          className={
            inJourney
              ? 'relative h-full w-full flex-1'
              : 'relative h-[520px] border border-[#D8C7AE] lg:col-span-8 lg:h-[600px]'
          }
        >
          <IndiaAtlas
            destinations={DESTINATIONS}
            selectedDestination={selected}
            onSelectDestination={startJourney}
            resetCounter={resetCounter}
            journeyId={journeyId}
            flightActive={stage === 'flight' && isPlaying}
            onArrive={onArrive}
          />

          {/* Stage: Flight caption */}
          {inJourney && stage === 'flight' && selected && (
            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex justify-center px-6">
              <div className="animate-fade-up border border-[#D8C7AE] bg-[#F6EEDF]/95 px-7 py-4 text-center shadow-md backdrop-blur-sm">
                <p className="text-[11px] uppercase tracking-[0.24em] text-[#687352]">
                  {isPlaying ? 'Travelling to' : 'Paused ·'} {selected.state}
                </p>
                <p className="font-hand mt-1 text-3xl text-[#A94E30]">
                  {selected.city} — {selected.title}
                </p>
              </div>
            </div>
          )}

          {/* Stage: Arrival — Reveal city over the moving atlas */}
          {inJourney && stage === 'arrival' && selected && (
            <div className="animate-fade-up fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#302017]/40 p-6 text-center">
              <span className="mb-4 text-sm tabular-nums text-[#F6EEDF]">{selected.coordinates[1].toFixed(4)}° N · {selected.coordinates[0].toFixed(4)}° E</span>
              <p className="text-xs font-medium uppercase tracking-[0.3em] text-[#F6EEDF]">
                {selected.state}
              </p>
              <h2 className="mt-3 font-serif text-6xl font-medium tracking-tight text-[#F6EEDF] drop-shadow sm:text-8xl">
                {selected.city}
              </h2>
              <p className="font-hand mt-3 text-3xl text-[#D6A455]">
                {selected.title}
              </p>
            </div>
          )}

          {/* Stage: Recipe Reveal */}
          {inJourney && stage === 'recipe' && selected && (
            <div className="animate-fade-up fixed inset-0 z-20 flex items-center justify-center bg-[#302017]/50 p-6 backdrop-blur-sm">
              <div className="grid max-h-[78vh] w-full max-w-3xl overflow-y-auto border border-[#D8C7AE] bg-[#F6EEDF] shadow-xl md:grid-cols-12">
                <div className="md:col-span-5">
                  {selected.image ? <img src={selected.image} alt={selected.title} className="h-48 w-full object-cover md:h-full" /> : <div className="flex h-32 flex-col items-center justify-center gap-2 bg-[#EAE0CE] text-[#A94E30] md:h-full"><MapPin className="h-8 w-8" /><span className="font-serif text-2xl">{selected.city}</span></div>}
                </div>
                <div className="flex flex-col justify-center p-7 md:col-span-7">
                  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#687352]">
                    {selected.attribution} · {selected.city}, {selected.state}
                  </p>
                  <h2 className="mt-2 font-serif text-4xl font-medium text-[#302017]">
                    {selected.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#5A463B]">
                    {selected.story}
                  </p>
                  <p className="mt-3 text-xs text-[#687352]">
                    {selected.recipeId ? 'Sample family recipe' : 'Regional dish · family recipe not yet recorded'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      to={selected.recipeId ? `/recipe/${selected.recipeId}` : '/record'}
                      className="inline-flex items-center gap-2 bg-[#A94E30] px-6 py-3 text-sm font-medium text-[#F6EEDF] hover:bg-[#8C3D23]"
                    >
                      <ChefHat className="h-4 w-4" />
                      {selected.recipeId ? 'Let’s Cook' : 'Record your family recipe'}
                    </Link>
                    <button
                      type="button"
                      onClick={exitJourney}
                      className="inline-flex items-center gap-1.5 border border-[#D8C7AE] px-5 py-3 text-sm font-medium text-[#302017] hover:border-[#A94E30]"
                    >
                      <Compass className="h-4 w-4" />
                      Explore all of India
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Persistent unobtrusive journey controls */}
          {inJourney && (
            <div className="fixed bottom-4 left-1/2 z-30 flex w-max max-w-[95vw] -translate-x-1/2 items-center gap-2 border border-[#D8C7AE] bg-[#F6EEDF]/95 px-4 py-2 shadow-md backdrop-blur-sm">
              {stage !== 'recipe' && <button
                type="button"
                onClick={() => setIsPlaying((value) => !value)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#302017] hover:text-[#A94E30]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>}
              {stage !== 'recipe' && (
                <button
                  type="button"
                  onClick={skipToRecipe}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#302017] hover:text-[#A94E30]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip to Recipe
                </button>
              )}
              <button
                type="button"
                onClick={exitJourney}
                className="inline-flex items-center gap-1.5 border-l border-[#D8C7AE] pl-3 text-xs font-medium text-[#A94E30] hover:text-[#8C3D23]"
              >
                <X className="h-3.5 w-3.5" />
                Exit
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
