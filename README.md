# Same AI, Different Answers

A multimodal research essay for College Writing (Project 4) at Rutgers University–New Brunswick, by Alex Vega.

**Meaningful question:** Why do people get such different results from the same AI, and is using AI well the same as using it ethically?

## How the site is built

The essay lives in Markdown, and a small build script turns it into the web page.

| Path | What it is |
|---|---|
| `content/essay.md` | The essay text: title, question, sections, and Works Cited |
| `src/figures/` | One HTML file per figure (charts and the flow diagram) |
| `src/template.html` | The page shell: head, fonts, and where each part goes |
| `css/style.css` | The notebook-paper design |
| `js/main.js` | Chart animation and the section menu highlight |
| `scripts/build.mjs` | Builds `dist/index.html` from all of the above |

### Writing in `content/essay.md`

- `## Heading {#id sub="Subtitle" nav="Menu label"}` starts a section. `#id` is required; `sub`, `nav`, and `.class` are optional.
- `{{figure:fig2-prompts}}` on its own line inserts `src/figures/fig2-prompts.html`.
- `[ADD: ...]` shows a red-pen placeholder for text still to be written.
- Everything else is normal Markdown: `*italics*`, `**bold**`, `[links](https://example.com)`.

## Run it locally

```bash
npm install
npm run build      # writes dist/index.html and prints the word count
npm run preview    # builds, then serves dist/ at http://localhost:3000
```

## Deploying

Every push to `main` runs `.github/workflows/pages.yml`, which builds the site and publishes it to GitHub Pages.
