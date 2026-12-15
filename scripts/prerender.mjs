/**
 * Предрендер публичных страниц после `vite build`.
 *
 * 1. Рендерит React-приложение на сервере (dist-ssr/entry-server.js) для публичных адресов
 *    и сохраняет готовый HTML — поисковики и пользователи сразу получают контент,
 *    а браузер гидрирует его без перерисовки.
 * 2. Проставляет каждой странице title, description, canonical, Open Graph и schema.org.
 * 3. Создаёт spa.html (noindex) для закрытых маршрутов, robots.txt и sitemap.xml.
 * 4. Сжимает текстовые файлы в .gz для nginx gzip_static.
 */
import { readFile, writeFile, mkdir, rm, readdir, stat } from "node:fs/promises";
import { dirname, join, resolve, extname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync, constants as zlib } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const ssrDir = join(root, "dist-ssr");

const server = await import(pathToFileURL(join(ssrDir, "entry-server.js")).href);
const { render, structuredData, PUBLIC_PAGES, PRIVATE_PAGE, SITE_URL, SITE_NAME, OG_IMAGE } = server;

const template = await readFile(join(dist, "index.html"), "utf8");
const manifest = JSON.parse(await readFile(join(dist, ".vite", "manifest.json"), "utf8"));

/** Страницы, HTML которых рендерится на сервере. Остальные публичные получают только метатеги. */
const SSR_PAGES = ["/", "/legal/offer", "/legal/privacy", "/legal/personal-data", "/legal/marketing"];
/** Исходники чанков, которые нужны странице сразу (для modulepreload). */
const PAGE_CHUNKS = { "/legal/": "src/pages/LegalPage.tsx", "/partner": "src/features/partner/PartnerApp.tsx" };

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const absolute = (path) => new URL(path, SITE_URL).toString();

function headTags(path, meta) {
  const url = absolute(path);
  const image = absolute(OG_IMAGE);
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
  ];
  if (meta.noindex) {
    tags.push(`<meta name="robots" content="noindex, nofollow" />`);
  } else {
    tags.push(
      `<meta name="robots" content="index, follow, max-image-preview:large" />`,
      `<link rel="canonical" href="${url}" />`,
    );
  }
  tags.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="ru_RU" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="MyCOO — цифровой операционный директор" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  );
  if (!meta.noindex) tags.push(`<meta property="og:url" content="${url}" />`);
  const data = meta.noindex ? null : structuredData(path);
  if (data) {
    // "<" экранируется, чтобы текст не мог закрыть тег script.
    tags.push(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`);
  }
  tags.push(...preloadTags(path));
  return tags.join("\n    ");
}

/** modulepreload и стили чанка страницы, чтобы гидрация не ждала лишний запрос. */
function preloadTags(path) {
  const entry = Object.entries(PAGE_CHUNKS).find(([prefix]) => path.startsWith(prefix))?.[1];
  if (!entry || !manifest[entry]) return [];
  const files = new Set();
  const styles = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk || chunk.isEntry || files.has(chunk.file)) return;
    files.add(chunk.file);
    chunk.css?.forEach((file) => styles.add(file));
    chunk.imports?.forEach(visit);
  };
  visit(entry);
  return [
    ...[...styles].map((file) => `<link rel="stylesheet" href="/${file}" />`),
    ...[...files].map((file) => `<link rel="modulepreload" crossorigin href="/${file}" />`),
  ];
}

function page(path, meta, appHtml) {
  const seo = /<!--seo:start-->[\s\S]*?<!--seo:end-->/;
  if (!seo.test(template)) throw new Error("index.html: не найден блок <!--seo:start-->…<!--seo:end-->");
  let html = template.replace(seo, headTags(path, meta));
  if (appHtml !== undefined) {
    const rootTag = '<div id="root"></div>';
    if (!html.includes(rootTag)) throw new Error("index.html: не найден <div id=\"root\"></div>");
    html = html.replace(rootTag, `<div id="root" data-prerendered="${escapeHtml(path)}">${appHtml}</div>`);
  }
  return html;
}

async function write(file, content) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

const outputFile = (path) => (path === "/" ? join(dist, "index.html") : join(dist, `${path.slice(1)}.html`));

// Закрытые маршруты: пустой каркас без индексации. Пишется до перезаписи index.html.
await write(join(dist, "spa.html"), page("/", PRIVATE_PAGE));

for (const [path, meta] of Object.entries(PUBLIC_PAGES)) {
  const appHtml = SSR_PAGES.includes(path) ? await render(path) : undefined;
  if (appHtml !== undefined && appHtml.length < 200) throw new Error(`Пустой серверный рендер для ${path}`);
  await write(outputFile(path), page(path, meta, appHtml));
  console.log(`prerender: ${path}${appHtml ? ` (${Math.round(appHtml.length / 1024)} КБ HTML)` : " (метатеги)"}`);
}

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.entries(PUBLIC_PAGES)
  .filter(([, meta]) => !meta.noindex)
  .map(([path, meta]) => `  <url>
    <loc>${absolute(path)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${meta.sitemap?.changefreq ?? "monthly"}</changefreq>
    <priority>${(meta.sitemap?.priority ?? 0.5).toFixed(1)}</priority>
  </url>`)
  .join("\n")}
</urlset>
`;
await write(join(dist, "sitemap.xml"), sitemap);

const robots = `User-agent: *
Allow: /
Disallow: /dashboard/
Disallow: /admin
Disallow: /invite/
Disallow: /meetings/
Disallow: /auth/
Disallow: /support
Disallow: /subscription
Disallow: /partner/account
Clean-param: ref&partner&utm_source&utm_medium&utm_campaign&utm_content&utm_term

Sitemap: ${absolute("/sitemap.xml")}
`;
await write(join(dist, "robots.txt"), robots);

await rm(ssrDir, { recursive: true, force: true });
await rm(join(dist, ".vite"), { recursive: true, force: true });

// Предварительное сжатие для nginx gzip_static.
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".svg", ".json", ".xml", ".txt", ".webmanifest", ".ico", ".map"]);
async function compress(dir) {
  for (const name of await readdir(dir)) {
    const file = join(dir, name);
    const info = await stat(file);
    if (info.isDirectory()) { await compress(file); continue; }
    if (!COMPRESSIBLE.has(extname(name)) || info.size < 1024) continue;
    const gz = gzipSync(await readFile(file), { level: zlib.Z_BEST_COMPRESSION });
    if (gz.length < info.size) await writeFile(`${file}.gz`, gz);
  }
}
await compress(dist);
console.log("prerender: готово");
