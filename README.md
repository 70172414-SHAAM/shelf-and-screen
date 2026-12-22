# Shelf & Screen

A full-stack book and movie log with half-star ratings, reviews, custom vibe lists, live catalog search, and cross-medium vibe recommendations.

## Stack
- **Frontend:** React, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Backend:** Flask, SQLAlchemy, Gunicorn
- **Database:** SQLite (local dev) / PostgreSQL on Neon (production)
- **External APIs:** Open Library (books, no key required) & TMDB (movies, optional `TMDB_API_KEY`)
- **Vibe Engine:** TF-IDF + cosine similarity (`scikit-learn`) with optional Groq query expansion & explanations (`GROQ_API_KEY`)

## Local Development (macOS / Linux)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python seed.py
flask --app app hydrate-covers
python app.py
```

For hot-reload UI work in a second terminal (`http://localhost:5173`, proxies `/api` to `:5001`):
```bash
cd frontend
npm install
npm run dev
```

For production-style local preview on `:5001`:
```bash
cd frontend && npm run build
cd ../backend && python app.py
```

## Tests
```bash
cd backend && source .venv/bin/activate && pytest -v
```

## Deployment (Neon + Render)
1. Create a free PostgreSQL database on **Neon** and copy its pooled `postgresql://` connection string.
2. Push this repo to GitHub and connect it to **Render** using `render.yaml` (Blueprint deploy).
3. Add `DATABASE_URL` (your Neon URL) in Render Environment Variables; optionally add `TMDB_API_KEY` and `GROQ_API_KEY`.
4. After the first deploy is live, populate cover/poster URLs against production once from your local terminal:
   ```bash
   cd backend && source .venv/bin/activate
   DATABASE_URL="YOUR_NEON_URL" TMDB_API_KEY="OPTIONAL" flask --app app hydrate-covers
   ```
5. Verify `https://<your-app>.onrender.com/api/health`.

## Credits
- Book metadata and covers provided by [Open Library](https://openlibrary.org/).
- Movie metadata and posters provided by [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
