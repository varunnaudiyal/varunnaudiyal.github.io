# Researcher Website

Plain HTML/CSS/JS site, no build step, designed for GitHub Pages.

## Structure

```
index.html          About / homepage (pulsar hero)
cv.html             CV (PDF embed)
projects.html       Project list
blog.html           Blog post list (generated from posts-index.json)
post.html           Single post template (loads markdown by ?slug=)
posts/              Your .md blog posts go here
posts-index.json    Metadata for each post (title, date, tags, summary)
cv/cv.pdf           Your CV PDF
assets/style.css    All styling, with light and dark color tokens at the top
assets/site.js      Theme toggle, footer year, and the hero scene switcher
assets/scenes/      One file per hero animation (pulsar, black hole, BNS merger, NS–BH)
```

## Theme

- Colors live in `assets/style.css`: light values on `:root`, dark values in the two
  dark blocks right below it. Change a token in all three places to keep both themes in sync.
- The toggle in the nav remembers the visitor's choice; with no choice it follows their system setting.
- Each hero animation lives in `assets/scenes/`. Its physical parameters (period, inclination,
  masses, ISCO) are constants at the top of the file, and its caption is in the same file.
- To add a scene, copy one of these files, give it a new `id`, and add a `<script>` tag for it in
  `index.html` before `assets/site.js`. The chips under the figure are built automatically.
- With "reduce motion" turned on, each scene shows a still frame instead of animating.

## Adding a blog post

1. Write `posts/your-slug.md` in Markdown. Use `$...$` for inline LaTeX, `$$...$$` for block math.
2. Add an entry to `posts-index.json`:
   ```json
   {
     "slug": "your-slug",
     "title": "Post Title",
     "date": "2026-09-01",
     "tags": ["tag1", "tag2"],
     "summary": "One-line summary shown on the blog list."
   }
   ```
3. Commit and push. GitHub Pages serves it directly.

## Deploying to GitHub Pages

1. Create a repo named `yourusername.github.io` (root domain) or any name (project site).
2. Push these files to `main`.
3. Settings → Pages → source: `main` branch, root folder.
