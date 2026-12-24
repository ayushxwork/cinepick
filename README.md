# CinePick

CinePick helps you decide what to watch. Start with a mood, pair two films you love, or explore the top 100 movies in a genre.

[Try CinePick](https://cinepick-film-night.azureghat8.chatgpt.site)

## Find a movie

- **Browse** 3,727 built-in films across 21 genre charts and 20 themed lists. Search Cinemeta for more titles.
- **Take the quiz** to get recommendations based on your ratings, mood, preferred pace, and available time.
- **Pair two films** to find movies that share qualities with both, or combine two genres to see where they overlap.
- **Build a watchlist** and mark films as watched to keep your recommendations fresh.

## How rankings work

Genre charts give 90% of the score to the IMDb rating and 10% to a logarithmically scaled popularity measure. The number on a poster is the IMDb rating scaled to 100. That’s why two films with the same displayed score can rank differently.

Theme lists show tagged films first, then label related picks based on shared genres and ratings. Personalized lists can be shorter than 100 when filters narrow the selection.

## Run locally

The site uses plain HTML, CSS, and JavaScript. With Git and Python 3 installed, run the following commands.

```sh
git clone https://github.com/ayushxwork/cinepick.git
cd cinepick
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://localhost:8000). No build step, package installation, or API key is required.

## Deploy on Vercel

Import the repository in [Vercel](https://vercel.com/new), keep the repository root as the project root, and leave the build command empty. [vercel.json](vercel.json) sets the output directory to `dist` and configures security headers.

## Data and privacy

CinePick loads its bundled catalog from [films.js](dist/films.js) and [data.js](dist/data.js). [catalog.js](dist/catalog.js) handles live searches and [app.js](dist/app.js) contains the ranking and interface logic.

Live searches send query text to Cinemeta. Posters and backgrounds load from MetaHub. These services require internet access. Favourites, dislikes, watch history, and saved films stay in your browser’s local storage for the current site. Clearing site data removes them.
