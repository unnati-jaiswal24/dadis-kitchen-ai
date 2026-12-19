import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-[#EAD8C0] bg-[#F5ECE0]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center lg:px-8">
        <div>
          <p className="font-serif text-xl font-medium text-[#38251C]">
            Dadi’s Kitchen AI
          </p>
          <p className="mt-1 text-xs text-[#6B5347]">
            Preserving family recipes, stories, and traditions across generations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[#6B5347]">
          <Link to="/" className="hover:text-[#B85C38]">
            Home
          </Link>
          <Link to="/record" className="hover:text-[#B85C38]">
            Record a Memory
          </Link>
          <Link to="/vault" className="hover:text-[#B85C38]">
            Family Cookbook
          </Link>
          <span className="text-[#78866B]">
            Sample recipes included
          </span>
        </div>
      </div>
    </footer>
  );
}
