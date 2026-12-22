import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-white/8 bg-[#090b0e]">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-[#7e7971] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <span className="font-serif text-base text-[#d8d3ca]">Shelf &amp; Screen</span>
          <span className="ml-2">Cross-medium book &amp; film log with vibe discovery.</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to="/vibe" className="hover:text-[#edeae4] transition-colors">
            Vibe Matcher
          </Link>
          <span>Books via Open Library</span>
          <span>Movies via TMDB (not endorsed or certified by TMDB)</span>
        </div>
      </div>
    </footer>
  );
}
