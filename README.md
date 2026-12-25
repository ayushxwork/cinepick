# CinePick

CinePick helps you decide what to watch. Choose a pace, merge two genres, or explore the top 100 movies in a genre.

[Try CinePick](https://cinepick-film-night.azureghat8.chatgpt.site)

## Find a movie

- **Browse** 4,034 built-in films, including 302 Indian titles. Explore 21 genre charts, 20 themed lists, and three regional and international collections. Search Cinemeta for more titles.
- **Take the quiz** to choose a genre, select up to five films for this session, and set your familiarity, discovery preference, eras and runtime. You can skip any question.
- **Pick for me** offers four films after one pace question. Shuffle for another selection or use **Merge genres** to find films that fit two categories.
- **Build a watchlist** and mark films as watched to keep your recommendations fresh.

## How rankings work

Genre charts give 90% of the score to the IMDb rating and 10% to a logarithmically scaled popularity measure. The number on a poster is the IMDb rating scaled to 100. That’s why two films with the same displayed score can rank differently.

Theme lists show tagged films first, then label related picks based on shared genres and ratings. Personalized lists can be shorter than 100 when filters narrow the selection.

## How the quiz picks a film

The quiz ranks unwatched candidates by audience ratings, popularity, era preferences and similarity to your selections or saved favourites. It compares genres, languages and countries, reduces scores for similarities to disliked films, and leaves out films you already rated. Match percentages are ranking estimates.

When both ratings are available, the audience component blends 55% IMDb via Cinemeta and 45% Letterboxd after scaling both to 100. The catalog includes 989 historical Letterboxd averages matched by normalized title and year from a [partial dataset](https://huggingface.co/datasets/pkchwy/letterboxd-all-movie-data). Other quiz candidates use IMDb alone. Historical scores can change, and title matches can be imperfect. Additional language and country metadata comes from [Letterboxd Movies](https://huggingface.co/datasets/codealchemist01/letterboxd-movies) and Cinemeta.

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

### Popularity and personal preferences

CinePick checks Cinemeta’s popular movie feed and caches released titles and their IMDb ratings for six hours. A film needs at least 7/10 in that feed to receive a popularity boost. When the feed is unavailable, recommendations use bundled ratings, popularity and curated picks. The app does not track Instagram activity.

Recommendations default to well-rated, broadly popular films. Animation requires an animation choice or a relevant favourite or seed film. Hidden gems can surface through an explicit preference or a close match to a lesser-known favourite. These filters apply to recommendations. Search and genre charts remain open for browsing.

### Frame’s quiz guide

Frame stays visible while you scroll. Tap the mascot to stop or replay the current spoken prompt. Mute carries across quiz steps and visits in the same browser. The era question accepts several choices. Skip keeps all eras available, while **Leave it to me** picks the era of your strongest eligible match.
