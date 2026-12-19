import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus } from 'lucide-react';
import { COLLECTIONS } from '../data/sampleRecipes';
import { loadVaultRecipes } from '../utils/storage';
import RecipeCard from '../components/RecipeCard';

export default function VaultPage() {
  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState('All Collections');

  const recipes = useMemo(() => loadVaultRecipes(), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      const matchesCollection =
        collection === 'All Collections' || r.collection === collection;
      const matchesQuery =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        r.storyteller.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q);
      return matchesCollection && matchesQuery;
    });
  }, [recipes, search, collection]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 lg:px-8 lg:py-20">
      <div className="flex flex-col items-start justify-between gap-6 border-b border-[#EAD8C0] pb-10 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#78866B]">
            Sample recipes &amp; your saved memories
          </p>
          <h1 className="mt-3 font-serif text-4xl font-medium text-[#38251C] sm:text-5xl">
            Family Cookbook
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6B5347]">
            Browse seasonal collections and recipes you have saved. Preloaded entries are marked as sample recipes.
          </p>
        </div>

        <Link
          to="/record"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#B85C38] px-6 py-3 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#9A4829]"
        >
          <Plus className="h-4 w-4" />
          Add New Recipe
        </Link>
      </div>

      {/* Search & collection filters */}
      <div className="mt-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78866B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by recipe, region, or storyteller..."
            className="w-full rounded-full border border-[#EAD8C0] bg-[#FFF8EE] py-2.5 pl-11 pr-4 text-sm text-[#38251C] placeholder:text-[#6B5347]/60 focus:border-[#B85C38] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {COLLECTIONS.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setCollection(col)}
              className={`rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                collection === col
                  ? 'bg-[#38251C] text-[#FFF8EE]'
                  : 'border border-[#EAD8C0] bg-[#FFF8EE] text-[#6B5347] hover:border-[#B85C38] hover:text-[#38251C]'
              }`}
            >
              {col}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      ) : (
        <div className="mt-16 rounded-2xl border border-[#EAD8C0] bg-[#F5ECE0]/60 px-6 py-16 text-center">
          <p className="font-serif text-2xl text-[#38251C]">No recipes found</p>
          <p className="mt-2 text-sm text-[#6B5347]">
            Try a different search term or record a new family recipe.
          </p>
        </div>
      )}
    </div>
  );
}
