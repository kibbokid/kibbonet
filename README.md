# kibbokid — website

A static website with no build step: plain HTML, CSS and JavaScript. You can host it on GitHub Pages, Netlify or Cloudflare Pages for free.

```
index.html          Home: hero, about, press quotes, latest release, latest video, contact
music.html          Discography (click a release to listen, then buy on Bandcamp)
videos.html         Music videos (click to play)
data/config.js      ← YOUR SETTINGS: Bandcamp, YouTube, email, social links
data/quotes.js      ← Press quotes (edit freely)
data/discography.js   Auto-generated from Bandcamp
data/videos.js        Auto-generated from YouTube (you can also add videos by hand)
scripts/sync.mjs    Fetches Bandcamp + YouTube and rewrites the two data files
.github/workflows/sync.yml   Runs the sync every day
```

## 1. Fill in your settings

Open `data/config.js` and add:

- **youtubeChannelUrl**, e.g. `https://www.youtube.com/@yourchannel`
- **youtubeChannelId**, the ID that starts with `UC…`. Find it at <https://www.youtube.com/account_advanced> (or on your channel, open *About → Share channel → Copy channel ID*).
- **contactEmail** and any **socials** you want listed. Anything left blank stays hidden.

The about text in `index.html` (search for `DRAFT BIO`) is a starting point. Rewrite it in your own words.

## 2. Put it online (GitHub Pages)

1. Create a GitHub repository and upload the contents of this folder.
2. Go to **Settings → Pages**. Set **Source: Deploy from a branch** and choose `main` / `(root)`.
3. Go to **Settings → Actions → General → Workflow permissions** and choose **Read and write permissions** (this lets the daily sync save updates).
4. Go to the **Actions** tab, choose **Sync music & videos**, then **Run workflow**. This pulls in your whole Bandcamp catalogue and your videos right away.

To use your own domain (e.g. kibbokid.com), add it under Settings → Pages → Custom domain.

## How the auto-update works

Every day at 06:17 UTC, a GitHub Action runs `scripts/sync.mjs`. The script:

- reads `https://kibbokid.bandcamp.com/music`, opens every album and track, and saves the title, artwork, release date, tracklist and the player ID;
- reads your YouTube channel's public feed and adds any new uploads (older videos stay on the site).

If anything changed, it commits the data and the site redeploys. **Publish on Bandcamp or YouTube, and within a day the site shows it.** For an instant update, run the workflow by hand from the Actions tab.

If Bandcamp can't be reached on a given day, the existing data is kept, so the site never goes blank.

You can also run it yourself with Node 18 or newer: `node scripts/sync.mjs`

## Previewing locally

The pages work if you open them directly, but the embedded players are happier on a local server:

```
python3 -m http.server 8000     # then visit http://localhost:8000
```

## Hiding a video

Add its ID (the part after `watch?v=`) to `youtubeExclude` in `data/config.js`. The sync tries to skip Shorts automatically.
