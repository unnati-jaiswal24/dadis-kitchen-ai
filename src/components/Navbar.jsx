import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore India' },
  { to: '/record', label: 'Record a Memory' },
  { to: '/vault', label: 'Family Cookbook' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAD8C0]/80 bg-[#FFF8EE]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 lg:px-8">
        <Link to="/" className="group flex flex-col">
          <span className="font-serif text-2xl font-semibold tracking-tight text-[#38251C] transition-colors group-hover:text-[#B85C38]">
            Dadi’s Kitchen AI
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#78866B]">
            Culinary Heirloom Archive
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `text-sm tracking-wide transition-colors ${
                  isActive
                    ? 'font-medium text-[#B85C38]'
                    : 'text-[#6B5347] hover:text-[#38251C]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <Link
            to="/record"
            className="rounded-full bg-[#B85C38] px-5 py-2 text-sm font-medium text-[#FFF8EE] transition-colors hover:bg-[#9A4829]"
          >
            Preserve a Recipe
          </Link>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md p-2 text-[#38251C] hover:bg-[#EAD8C0]/50 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile nav */}
      {open && (
        <nav
          className="border-t border-[#EAD8C0] bg-[#FFF8EE] px-6 py-4 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `py-1.5 text-sm ${
                    isActive ? 'font-medium text-[#B85C38]' : 'text-[#6B5347]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
