import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Users,
  ChefHat,
  CheckCircle2,
  Circle,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { getRecipeById } from '../utils/storage';
import AudioPlayer from '../components/AudioPlayer';

function scaleAmount(amount, factor) {
  if (factor === 1 || !amount) return amount;
  return amount.replace(/\b(\d+(?:\.\d+)?)\b/g, (match) => {
    const val = parseFloat(match) * factor;
    return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
  });
}

export default function RecipeResultPage() {
  const { id } = useParams();
  const recipe = getRecipeById(id);

  const [cookAlong, setCookAlong] = useState(false);
  const [completedSteps, setCompletedSteps] = useState({});
  const [scale, setScale] = useState(1);

  const toggleStep = (index) => {
    setCompletedSteps((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 lg:px-8 lg:py-16">
      <Link
        to="/vault"
        className="inline-flex items-center gap-1.5 text-sm text-[#6B5347] transition-colors hover:text-[#B85C38]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Family Cookbook
      </Link>

      {/* Header */}
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="uppercase tracking-[0.18em] text-[#78866B]">
              {recipe.collection} · {recipe.region}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B85C38]/30 bg-[#B85C38]/10 px-3 py-1 font-medium text-[#9A4829]">
              <AlertCircle className="h-3.5 w-3.5" />
              {recipe.isDemo ? 'Sample recipe' : recipe.verificationLabel || 'Recipe Review pending'}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-4xl font-medium leading-tight text-[#38251C] sm:text-5xl">
            {recipe.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#6B5347]">
            {recipe.subtitle}
          </p>

          <div className="mt-6 flex flex-wrap gap-6 border-y border-[#EAD8C0] py-4 text-sm text-[#38251C]">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#78866B]" />
              <span>Prep: {recipe.prepTime}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#B85C38]" />
              <span>Cook: {recipe.cookTime}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#78866B]" />
              <span>{recipe.servings}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setCookAlong((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-medium transition-colors ${
                cookAlong
                  ? 'bg-[#38251C] text-[#FFF8EE]'
                  : 'bg-[#B85C38] text-[#FFF8EE] hover:bg-[#9A4829]'
              }`}
            >
              <ChefHat className="h-4 w-4" />
              {cookAlong ? 'Finish Cooking' : "Let's Cook"}
            </button>
            <span className="text-xs text-[#6B5347]">
              Storyteller: <strong className="font-medium text-[#38251C]">{recipe.storyteller}</strong>
            </span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-[#EAD8C0] bg-[#EAD8C0]">
            <img
              src={recipe.image}
              alt={recipe.title}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* In Her Own Voice playback */}
      <div className="mt-10">
        <AudioPlayer audioUrl={recipe.audioUrl} label="In Her Own Voice" />
      </div>

      {/* Ingredients + Steps */}
      <div className="mt-12 grid gap-12 lg:grid-cols-12">
        <aside className="lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl font-medium text-[#38251C]">
              Ingredients
            </h2>
            <div className="inline-flex rounded-full border border-[#EAD8C0] bg-[#F5ECE0] p-0.5 text-xs">
              {[1, 2, 3].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setScale(f)}
                  className={`rounded-full px-2.5 py-1 font-medium transition-colors ${
                    scale === f
                      ? 'bg-[#38251C] text-[#FFF8EE]'
                      : 'text-[#5C4539] hover:text-[#38251C]'
                  }`}
                >
                  {f}×
                </button>
              ))}
            </div>
          </div>
          <ul className="mt-5 divide-y divide-[#EAD8C0] border-y border-[#EAD8C0]">
            {recipe.ingredients.map((ing, idx) => (
              <li key={idx} className="flex items-start justify-between gap-4 py-3.5 text-sm">
                <div>
                  <p className="font-medium text-[#38251C]">{ing.item}</p>
                  {ing.note && <p className="text-xs text-[#6B5347]">{ing.note}</p>}
                </div>
                <span className="shrink-0 font-medium text-[#B85C38]">
                  {scaleAmount(ing.amount, scale)}
                </span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl font-medium text-[#38251C]">
              Cooking Instructions
            </h2>
            {cookAlong && (
              <span className="text-xs font-medium text-[#78866B]">
                Tap each step as you finish
              </span>
            )}
          </div>

          <ol className="mt-6 space-y-5">
            {recipe.steps.map((step, idx) => {
              const done = Boolean(completedSteps[idx]);
              return (
                <li
                  key={idx}
                  onClick={cookAlong ? () => toggleStep(idx) : undefined}
                  className={`rounded-2xl border p-6 transition-colors ${
                    cookAlong ? 'cursor-pointer' : ''
                  } ${
                    done
                      ? 'border-[#78866B] bg-[#E9ECE4]/70'
                      : 'border-[#EAD8C0] bg-[#FFF8EE]'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {cookAlong ? (
                      done ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#78866B]" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#B85C38]" />
                      )
                    ) : (
                      <span className="font-serif text-2xl leading-none text-[#B85C38]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    )}
                    <div>
                      <h3
                        className={`font-serif text-xl font-medium ${
                          done ? 'text-[#6B5347] line-through' : 'text-[#38251C]'
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#6B5347]">
                        {step.instruction}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* Traditional Tips & Andaaz Decoder Clarifications */}
      <div className="mt-14 grid gap-8 md:grid-cols-2">
        <section className="rounded-2xl border border-[#EAD8C0] bg-[#F5ECE0]/70 p-7">
          <h2 className="font-serif text-2xl font-medium text-[#38251C]">
            Traditional Cooking Tips
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#6B5347]">
            {recipe.tips.map((tip, idx) => (
              <li key={idx} className="flex gap-3">
                <span className="text-[#B85C38]">—</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#78866B]/40 bg-[#E9ECE4]/60 p-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-medium text-[#38251C]">
              Stories Behind the Recipe
            </h2>
            <span className="font-hand text-xl text-[#B85C38]">in her own words</span>
          </div>
          <div className="mt-4 space-y-4">
            {recipe.andaazClarifications.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#EAD8C0] bg-[#FFF8EE] p-4 text-sm"
              >
                <p className="font-serif text-base italic text-[#B85C38]">
                  {item.phrase}
                </p>
                <p className="mt-1 font-medium text-[#38251C]">{item.question}</p>
                <p className="mt-1.5 text-xs text-[#6B5347]">{item.resolvedAnswer}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
