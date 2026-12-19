import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock } from 'lucide-react';

export default function RecipeCard({ recipe, className = '' }) {
  return (
    <Link
      to={`/recipe/${recipe.id}`}
      className={`group flex flex-col overflow-hidden rounded-lg border border-[#D8C5AC] bg-[#FFF8EE] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#B85C38]/70 ${className}`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#EAD8C0]">
        <img
          src={recipe.image}
          alt={recipe.title}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[#78866B]">
          <span>{recipe.collection}</span>
          <span>{recipe.region}</span>
        </div>

        <h3 className="mt-2.5 font-serif text-2xl font-medium leading-snug text-[#38251C] transition-colors group-hover:text-[#B85C38]">
          {recipe.title}
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#5C4539]">
          {recipe.subtitle}
        </p>

        <div className="mt-auto flex items-center justify-between border-t border-[#EAD8C0] pt-4 text-xs text-[#5C4539]">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#78866B]" />
            <span>{recipe.cookTime}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-medium text-[#B85C38]">
            Read recipe
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
