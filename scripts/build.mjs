// Builds dist/index.html from content/essay.md.
//
// Essay syntax, on top of normal Markdown:
//   ---front matter---      title, subtitle, question, byline, note, footer (one "key: value" per line)
//   ## Heading {#id .class sub="Subtitle" nav="Menu label"}
//                           starts a section; #id is required, the rest is optional
//   {{figure:name}}         on its own line: inserts src/figures/name.html
//   [ADD: text]             a red-pen placeholder for text still to be written
//
// Run with: npm run build

import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { marked } from 'marked';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inline = (md) => marked.parseInline(md);

function parseFrontMatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error('content/essay.md must start with a --- front matter block');
  const meta = {};
  for (const line of match[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const key of ['title', 'subtitle', 'question']) {
    if (!meta[key]) throw new Error(`Front matter is missing "${key}"`);
  }
  return { meta, body: text.slice(match[0].length) };
}

function parseAttrs(raw) {
  const attrs = { id: '', classes: [], sub: '', nav: '' };
  const re = /#([\w-]+)|\.([\w-]+)|(\w+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(raw))) {
    if (m[1]) attrs.id = m[1];
    else if (m[2]) attrs.classes.push(m[2]);
    else if (m[3] === 'sub' || m[3] === 'nav') attrs[m[3]] = m[4];
  }
  return attrs;
}

function splitSections(body) {
  const sections = [];
  let current = null;
  for (const line of body.split('\n')) {
    const h = line.match(/^## (.+?)\s*\{([^}]*)\}\s*$/);
    if (h) {
      const attrs = parseAttrs(h[2]);
      if (!attrs.id) throw new Error(`Section "${h[1]}" needs an {#id}`);
      current = { heading: h[1], ...attrs, lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim()) {
      throw new Error('Text found before the first "## Heading {#id}" line');
    }
  }
  return sections;
}

async function renderSection(s) {
  const figures = [];
  let md = s.lines.join('\n');
  md = md.replace(/^\{\{figure:([\w-]+)\}\}[ \t]*$/gm, (_, name) => {
    figures.push(name);
    return `FIGURE_SLOT_${figures.length - 1}`;
  });
  md = md.replace(/\[ADD: ([^\]]+)\]/g, (_, t) => `<mark class="add">Add: ${escapeHtml(t)}</mark>`);
  let html = marked.parse(md).trim();
  for (const [i, name] of figures.entries()) {
    const fig = (await readFile(path.join(root, 'src/figures', `${name}.html`), 'utf8')).trim();
    html = html.replace(`<p>FIGURE_SLOT_${i}</p>`, () => fig);
  }
  const sub = s.sub ? `<span class="hsub">${inline(s.sub)}</span>` : '';
  const cls = ['col', ...s.classes].join(' ');
  return `<section id="${s.id}" class="${cls}">\n<h2>${inline(s.heading)}${sub}</h2>\n${html}\n</section>`;
}

async function build() {
  const essay = await readFile(path.join(root, 'content/essay.md'), 'utf8');
  const template = await readFile(path.join(root, 'src/template.html'), 'utf8');
  const { meta, body } = parseFrontMatter(essay);
  const sections = splitSections(body);
  if (!sections.length) throw new Error('No sections found in content/essay.md');

  const nav = `<nav class="toc wrap" aria-label="Sections"><div class="in">\n${sections
    .map((s) => `<a href="#${s.id}">${escapeHtml(s.nav || s.heading)}</a>`)
    .join('')}\n</div></nav>`;

  const header = [
    '<header class="wrap">',
    '<div class="hl">',
    `<h1>${inline(meta.title)}</h1>`,
    `<p class="sub">${inline(meta.subtitle)}</p>`,
    `<p class="mq"><b>Meaningful question:</b> ${inline(meta.question)}</p>`,
    meta.byline ? `<p class="by">${inline(meta.byline)}</p>` : '',
    '</div>',
    meta.note ? `<p class="pen">${inline(meta.note)}</p>` : '',
    '</header>',
  ].filter(Boolean).join('\n');

  const footer = meta.footer ? `<footer class="wrap"><p>${inline(meta.footer)}</p></footer>` : '';
  const rendered = (await Promise.all(sections.map(renderSection))).join('\n\n');

  // Stamp asset links with a content hash so browsers fetch new CSS/JS after every change.
  const stamp = async (rel) =>
    createHash('sha256').update(await readFile(path.join(root, rel))).digest('hex').slice(0, 10);
  const cssHash = await stamp('css/style.css');
  const jsHash = await stamp('js/main.js');

  const page = template
    .replace('href="css/style.css"', () => `href="css/style.css?v=${cssHash}"`)
    .replace('src="js/main.js"', () => `src="js/main.js?v=${jsHash}"`)
    .replace('{{firstId}}', () => sections[0].id)
    .replace('{{nav}}', () => nav)
    .replace('{{header}}', () => header)
    .replace('{{sections}}', () => rendered)
    .replace('{{footer}}', () => footer);

  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  await writeFile(path.join(dist, 'index.html'), page);
  await cp(path.join(root, 'css'), path.join(dist, 'css'), { recursive: true });
  await cp(path.join(root, 'js'), path.join(dist, 'js'), { recursive: true });

  const words = body
    .replace(/\{\{figure:[\w-]+\}\}/g, '')
    .split(/^## Works cited.*$/m)[0]
    .replace(/^## .*$/gm, '')
    .replace(/\[ADD: [^\]]+\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .split(/\s+/)
    .filter(Boolean).length;
  console.log(`Built dist/index.html: ${sections.length} sections, about ${words} words before Works Cited.`);
}

build().catch((err) => {
  console.error(`Build failed: ${err.message}`);
  process.exit(1);
});
