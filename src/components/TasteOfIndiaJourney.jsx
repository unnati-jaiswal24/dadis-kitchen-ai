import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  ChefHat,
  Volume2,
  MapPin,
  Compass,
} from 'lucide-react';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  ORIGIN_CITY,
  buildCurvedPath,
  getIndiaOutlinePath,
  projectCoord,
} from '../data/indiaAtlas';

const SCENES = ['The Land', 'The Journey', 'The Arrival', 'Kitchen Door', 'The Recipe'];
const TOTAL_SCENES = SCENES.length;

export default function TasteOfIndiaJourney({ recipe, onClose }) {
  const navigate = useNavigate();
  const [scene, setScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isPlaying || scene >= TOTAL_SCENES - 1) return;
    const delay = reducedMotion ? 1800 : 3400;
    const timer = setTimeout(() => setScene((s) => Math.min(s + 1, TOTAL_SCENES - 1)), delay);
    return () => clearTimeout(timer);
  }, [isPlaying, scene, reducedMotion]);

  // Keyboard navigation (ArrowLeft, ArrowRight, Space, Escape)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') {
        setIsPlaying(false);
        setScene((s) => Math.min(s + 1, TOTAL_SCENES - 1));
      } else if (e.key === 'ArrowLeft') {
        setIsPlaying(false);
        setScene((s) => Math.max(s - 1, 0));
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!recipe) return null;

  const coords = recipe.coordinates || ORIGIN_CITY.coordinates;
  const [destX, destY] = projectCoord(coords);
  const outlinePath = getIndiaOutlinePath();
  const curvedPath = buildCurvedPath(ORIGIN_CITY.coordinates, coords);

  // Geographic camera pan & zoom
  const zoomScale = scene === 0 ? 1.0 : 1.9;
  const translateX = scene === 0 ? 0 : (MAP_WIDTH / 2 - destX) * 0.68;
  const translateY = scene === 0 ? 0 : (MAP_HEIGHT / 2 - destY) * 0.68;

  const replay = () => {
    setScene(0);
    setIsPlaying(true);
  };

  const handleCook = () => {
    onClose();
    navigate(`/recipe/${recipe.id}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#F6EEDF] text-[#302017]"
      role="dialog"
      aria-modal="true"
      aria-label={`A Taste of India journey to ${recipe.city || recipe.region}`}
    >
      {/* Header */}
      <div className="z-20 flex items-center justify-between border-b border-[#D8C7AE] bg-[#F6EEDF]/95 px-6 py-4 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <MapPin className="h-4 w-4 text-[#A94E30]" />
          <span className="font-serif text-xl font-medium">A Taste of India</span>
          <span className="hidden text-xs uppercase tracking-[0.2em] text-[#687352] sm:inline">
            · {SCENES[scene]}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {scene < TOTAL_SCENES - 1 && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setScene(TOTAL_SCENES - 1);
              }}
              className="hidden items-center gap-1 text-xs font-medium text-[#5A463B] hover:text-[#A94E30] sm:inline-flex"
            >
              Skip intro
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 border border-[#D8C7AE] px-3.5 py-1.5 text-xs font-medium text-[#302017] transition-colors hover:border-[#A94E30] hover:text-[#A94E30]"
          >
            <X className="h-3.5 w-3.5" />
            Exit Journey
          </button>
        </div>
      </div>

      {/* Scene Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-y-auto p-6">
        {/* Scene 0 & 1: The Land / The Journey */}
        {(scene === 0 || scene === 1) && (
          <div className="flex w-full max-w-4xl flex-col items-center justify-center gap-5 text-center">
            {scene === 0 ? (
              <div className="animate-fade-up">
                <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#687352]">
                  Scene One — The Land
                </p>
                <h2 className="mt-2 font-serif text-4xl font-medium text-[#302017] sm:text-5xl">
                  Every recipe has a home.
                </h2>
              </div>
            ) : (
              <div className="animate-fade-up">
                <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#687352]">
                  Scene Two — The Journey
                </p>
                <p className="font-hand mt-1 text-3xl text-[#A94E30]">
                  Travelling to {recipe.city || recipe.region}, {recipe.state || recipe.region}…
                </p>
              </div>
            )}

            <div className="relative w-full max-w-sm overflow-hidden border border-[#D8C7AE] bg-[#EFE4D0] p-4 shadow-sm sm:max-w-md">
              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                className="h-auto w-full"
                style={{
                  transform: `translate(${translateX}px, ${translateY}px) scale(${zoomScale})`,
                  transition: reducedMotion
                    ? 'none'
                    : 'transform 1.9s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <path
                  d={outlinePath}
                  fill="#F6EEDF"
                  stroke="#A94E30"
                  strokeWidth="2"
                  strokeOpacity="0.65"
                />
                {scene === 1 && (
                  <path
                    d={curvedPath}
                    fill="none"
                    stroke="#A94E30"
                    strokeWidth="2.6"
                    strokeDasharray="6 6"
                    strokeOpacity="0.9"
                  />
                )}
                <circle cx={destX} cy={destY} r="15" fill="#D6A455" fillOpacity="0.35" />
                <circle cx={destX} cy={destY} r="6" fill="#A94E30" stroke="#F6EEDF" strokeWidth="2" />
              </svg>
            </div>
          </div>
        )}

        {/* Scene 2: The Arrival */}
        {scene === 2 && (
          <div className="animate-fade-up flex max-w-4xl flex-col items-center text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#687352]">
              Scene Three — The Arrival · {recipe.state || recipe.region}
            </p>
            <h2 className="mt-3 font-serif text-6xl font-medium tracking-tight text-[#302017] sm:text-7xl">
              {recipe.city || recipe.region}
            </h2>
            <p className="font-hand mt-2 text-2xl text-[#A94E30]">{recipe.collection}</p>
            <div className="mt-7 w-full max-w-2xl overflow-hidden border border-[#D8C7AE] bg-[#EFE4D0] p-2">
              <img
                src={recipe.image}
                alt={recipe.title}
                loading="lazy"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
          </div>
        )}

        {/* Scene 3: Through the Kitchen Door */}
        {scene === 3 && (
          <div className="animate-fade-up grid w-full max-w-4xl items-center gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="border border-[#D8C7AE] bg-[#EFE4D0] p-2">
                <img
                  src={recipe.image}
                  alt={recipe.title}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
              </div>
            </div>
            <div className="space-y-5 md:col-span-7">
              <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#687352]">
                Scene Four — Through the Kitchen Door
              </p>
              <h3 className="font-serif text-4xl font-medium text-[#302017]">
                {recipe.storyteller}
              </h3>
              <p className="font-serif text-xl italic leading-relaxed text-[#5A463B]">
                “{recipe.transcript.slice(0, 240)}…”
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setAudioEnabled((v) => !v)}
                  className="inline-flex items-center gap-2 border border-[#D8C7AE] bg-[#EFE4D0] px-4 py-2 text-xs font-medium text-[#302017] hover:border-[#A94E30]"
                >
                  <Volume2 className="h-4 w-4 text-[#A94E30]" />
                  {audioEnabled ? 'Mute voice note' : 'Listen to the Original Voice'}
                </button>
                {audioEnabled && !recipe.audioUrl && (
                  <p className="mt-2 text-xs text-[#687352]">
                    No audio recording is attached to this sample recipe.
                  </p>
                )}
                {audioEnabled && recipe.audioUrl && (
                  <audio autoPlay controls src={recipe.audioUrl} className="mt-3 w-full" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Scene 4: The Recipe Reveal */}
        {scene === 4 && (
          <div className="animate-fade-up flex max-w-3xl flex-col items-center text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#687352]">
              {recipe.isDemo ? 'Sample recipe' : 'Family Cookbook'} · {recipe.city || recipe.region}
            </p>
            <h2 className="mt-3 font-serif text-5xl font-medium text-[#302017] sm:text-6xl">
              {recipe.title}
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5A463B]">
              {recipe.subtitle}
            </p>

            {recipe.ingredients?.length > 0 && (
              <p className="mt-5 max-w-xl text-xs text-[#687352]">
                Key ingredients:{' '}
                <span className="text-[#302017]">
                  {recipe.ingredients
                    .slice(0, 4)
                    .map((i) => i.item)
                    .join(' · ')}
                </span>
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleCook}
                className="inline-flex items-center gap-2 bg-[#A94E30] px-8 py-4 text-sm font-medium text-[#F6EEDF] transition-colors hover:bg-[#8C3D23]"
              >
                <ChefHat className="h-4 w-4" />
                Let’s Cook
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-2 border border-[#D8C7AE] px-6 py-4 text-sm font-medium text-[#302017] hover:border-[#A94E30]"
              >
                <Compass className="h-4 w-4" />
                Explore Another Region
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-4 border-t border-[#D8C7AE] bg-[#EFE4D0] px-6 py-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {SCENES.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setScene(idx);
                setIsPlaying(false);
              }}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                scene === idx
                  ? 'bg-[#302017] text-[#F6EEDF]'
                  : 'text-[#5A463B] hover:text-[#A94E30]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setScene((s) => Math.max(s - 1, 0));
            }}
            disabled={scene === 0}
            aria-label="Previous scene"
            className="border border-[#D8C7AE] bg-[#F6EEDF] p-1.5 text-[#302017] hover:border-[#A94E30] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 border border-[#D8C7AE] bg-[#F6EEDF] px-3.5 py-1.5 text-xs font-medium text-[#302017] hover:border-[#A94E30]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setScene((s) => Math.min(s + 1, TOTAL_SCENES - 1));
            }}
            disabled={scene >= TOTAL_SCENES - 1}
            aria-label="Next scene"
            className="border border-[#D8C7AE] bg-[#F6EEDF] p-1.5 text-[#302017] hover:border-[#A94E30] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={replay}
            className="inline-flex items-center gap-1.5 border border-[#D8C7AE] bg-[#F6EEDF] px-3.5 py-1.5 text-xs font-medium text-[#302017] hover:border-[#A94E30]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay
          </button>
        </div>
      </div>
    </div>
  );
}
