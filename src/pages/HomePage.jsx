import { Link } from 'react-router-dom';
import { ArrowRight, Mic, BookOpen, Heart } from 'lucide-react';
import { SAMPLE_RECIPES } from '../data/sampleRecipes';
import MarqueeRibbon from '../components/MarqueeRibbon';
import RecipeCard from '../components/RecipeCard';

export default function HomePage() {
  return (
    <div className="bg-[#F6EEDF] text-[#302017]">
      {/* Immersive oversized serif hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-10 lg:px-8 lg:pb-24 lg:pt-16">
        <div className="grid items-end gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="animate-fade-up lg:col-span-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#687352]">
              A Family Culinary Heritage
            </p>
            <h1 className="mt-5 font-serif text-5xl font-medium leading-[1.03] tracking-tight text-[#302017] sm:text-6xl lg:text-[4.5rem]">
              Some recipes are never written down.
            </h1>
            <p className="mt-7 max-w-md text-base leading-relaxed text-[#5A463B]">
              Preserve the voice, intuition and love behind every family recipe.
            </p>
            <p className="font-hand mt-4 text-2xl text-[#A94E30]">
              — measured by hand, remembered by heart
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-6">
              <Link
                to="/record"
                className="inline-flex items-center gap-2 bg-[#A94E30] px-8 py-4 text-sm font-medium tracking-wide text-[#F6EEDF] transition-colors hover:bg-[#8C3D23]"
              >
                Preserve a Recipe
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/vault"
                className="inline-flex items-center gap-2 border-b border-[#302017]/50 pb-1 text-sm font-medium text-[#302017] transition-colors hover:border-[#A94E30] hover:text-[#A94E30]"
              >
                Open Family Cookbook
              </Link>
            </div>
          </div>

          <div className="animate-fade-up-delay lg:col-span-6">
            <div className="border border-[#D8C7AE] bg-[#EFE4D0] p-2.5 sm:p-3">
              <img
                src="/images/hero-cooking.jpg"
                alt="Traditional Indian home cooking in a seasoned brass kadhai with whole spices"
                className="aspect-[4/5] w-full object-cover sm:aspect-[5/4] lg:aspect-[4/5]"
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-[#5A463B]">
              <span className="font-serif italic">
                Winter masala simmering in a heavy brass kadhai
              </span>
              <span className="font-hand text-lg text-[#687352]">
                Kitchen Heirloom
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width moving terracotta ribbon */}
      <MarqueeRibbon />

      {/* Editorial storytelling band */}
      <section className="paper-texture">
        <div className="block-print-border" aria-hidden="true" />
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#687352]">
                Keeping the Kitchen Alive
              </p>
              <h2 className="mt-4 font-serif text-4xl font-medium leading-tight text-[#302017] sm:text-5xl">
                Before a recipe fades into memory, save the voice that told it.
              </h2>
              <p className="font-hand mt-4 text-2xl text-[#A94E30]">
                every simmer, every story
              </p>
            </div>

            <div className="space-y-8 lg:col-span-7 lg:pl-8">
              {[
                {
                  icon: Mic,
                  title: 'In Her Own Voice',
                  body: 'Record a memory straight from the kitchen table or upload an existing voice note in Hindi, Hinglish, or English.',
                },
                {
                  icon: Heart,
                  title: 'A Little More Detail',
                  body: 'Gently note what “thoda sa” or “until fragrant” really means in your family’s kitchen, without ever losing the original warmth.',
                },
                {
                  icon: BookOpen,
                  title: 'Your Family Cookbook',
                  body: 'Keep ingredients, scaling, step-by-step guidance, and the stories behind each dish together in one calm, timeless home.',
                },
              ].map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="flex items-start gap-5 border-b border-[#D8C7AE] pb-7 last:border-b-0 last:pb-0"
                >
                  <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center border border-[#D8C7AE] bg-[#F6EEDF]">
                    <Icon className="h-4 w-4 text-[#A94E30]" />
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl font-medium text-[#302017]">
                      {title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5A463B]">
                      {body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="block-print-border" aria-hidden="true" />
      </section>

      {/* Horizontal winter recipe gallery */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-24">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#687352]">
              Winter Collection · Sample recipes
            </p>
            <h2 className="mt-2 font-serif text-4xl font-medium text-[#302017] sm:text-5xl">
              From the Family Cookbook
            </h2>
          </div>
          <div className="flex items-center gap-6">
            <span className="font-hand hidden text-xl text-[#5A463B] sm:inline">
              scroll to explore →
            </span>
            <Link
              to="/vault"
              className="inline-flex items-center gap-1.5 border-b border-[#A94E30]/50 pb-0.5 text-sm font-medium text-[#A94E30] hover:border-[#A94E30]"
            >
              View cookbook
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4">
          {SAMPLE_RECIPES.map((recipe) => (
            <div
              key={recipe.id}
              className="w-[82vw] max-w-sm shrink-0 snap-start sm:w-[350px]"
            >
              <RecipeCard recipe={recipe} className="h-full" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
