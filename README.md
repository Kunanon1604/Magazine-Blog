# Signal & Craft — Technology Magazine

Signal & Craft is a complete, responsive three-page blog and online magazine prototype for editorial content about artificial intelligence, web development, UX/UI design, tutorials, and digital tools.

The project uses only semantic HTML5, Tailwind CSS through the Play CDN, and shared Vanilla JavaScript. It has no framework, package installation, build step, database, or backend.

## Project structure

```
Magazine-Blog/
├── index.html        Magazine home page
├── blogs.html        Article library
├── blog-detail.html  Single article view
├── script.js         Shared interactions for all pages
└── README.md
```

- `index.html` — magazine home page with a featured story, trending topics, latest articles, categories, popular stories, editor's pick, and newsletter.
- `blogs.html` — searchable and sortable article library with category filters, load-more behavior, empty state, and editorial sidebar.
- `blog-detail.html` — long-form article with metadata, sharing, bookmark, table of contents, rich article elements, related posts, author details, and comments preview.
- `script.js` — accessible shared interactions for all three pages.

## Run locally

Clone the repository:

```bash
git clone https://github.com/Kunanon1604/Magazine-Blog.git
cd Magazine-Blog
```

The pages can be opened directly from the file system, but using a small local web server gives the most reliable browser behavior.

From this folder, run either:

```bash
python -m http.server 8000
```

or, if Node.js is available:

```bash
npx serve .
```

Then open `http://localhost:8000/index.html` (or the URL printed by your chosen server).

No installation or compilation is required. An internet connection is needed for Tailwind CSS, Google Fonts, and the remote Unsplash images.

## Included interactions

- Responsive mobile navigation with focus and Escape-key handling
- Global article search modal
- Article search, category filters, sorting, and load more
- Dark mode saved in `localStorage`
- Saved bookmarks stored in `localStorage`
- Newsletter email validation and accessible status messages
- Dismissible announcement bar
- Sticky-header state and back-to-top control
- Reading progress and active table of contents on the detail page
- Copy-link and social-sharing actions
- Front-end-only comment preview

## Stored state

All persistence is client-side. The theme and bookmark keys also listen for the `storage` event, so changes made in one tab are reflected in other open tabs immediately.

| Key | Purpose |
| --- | --- |
| `signal-theme` | `dark` or `light`; falls back to the OS `prefers-color-scheme` setting when unset |
| `signal-bookmarks` | JSON array of saved article identifiers |
| `signal-announcement-dismissed` | `true` once the announcement bar has been closed |

Clearing site data in the browser resets all three.

## Accessibility and content quality

- Semantic landmarks, heading hierarchy, breadcrumbs, lists, and article markup
- Keyboard-accessible controls with visible focus states
- Skip links, dialog semantics, focus management, and live regions
- Meaningful alternative text and lazy loading for non-critical images
- Mobile-first layouts supporting screens from 320px upward
- Reduced-motion support where animation is used
- Realistic editorial copy rather than placeholder text

## SEO

Every page includes its own title, description, canonical URL, Open Graph fields, Twitter card fields, and structured metadata appropriate to the page type. Replace the example `signalandcraft.com` URLs with the production domain before publishing.

## Customization

The shared palette and typography are defined in each page's small Tailwind configuration block. The main brand colors are teal, slate, and violet, with Inter as the primary typeface.

All forms and comments are intentionally front-end demonstrations. Connect them to your preferred email service or backend endpoint when production persistence is required.

## Deployment

Because the site is fully static, any static host works with no build configuration. For GitHub Pages, enable Pages in the repository settings and serve from the default branch root; `index.html` becomes the entry point automatically.

## Browser support

The site targets current versions of Chrome, Edge, Firefox, and Safari. It uses progressive enhancement: core navigation and article content remain available if JavaScript is disabled, while filtering, theme persistence, bookmarks, and modal interactions require JavaScript.
