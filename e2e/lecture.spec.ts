import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';

// LIB-23 : lire un livre, du bouton de la fiche à la reprise et aux cas limites. Aucun appel au vrai Gutenberg.
const READER = '/livre/OL893707W/lire/14155';

const chapter = (title: string, body: string): string =>
  `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h2>${title}</h2>${body}</body></html>`;

const paragraphs = (name: string, count = 40): string =>
  Array.from(
    { length: count },
    (_, index) =>
      `<p>${name}, paragraphe ${index + 1}. Emma cousait près de la fenêtre et le soleil allongeait sur les pavés de grandes raies minces.</p>`,
  ).join('');

/** Petit EPUB de deux chapitres, avec de quoi tourner plusieurs pages. */
async function epub(extra = '', { title = 'Madame Bovary', second = true } = {}): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file(
    'META-INF/container.xml',
    '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  zip.file(
    'OEBPS/content.opf',
    `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">test</dc:identifier><dc:title>${title}</dc:title><dc:language>fr</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata>
    <manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/><item id="planche" href="planche.svg" media-type="image/svg+xml"/></manifest>
    <spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>`,
  );
  zip.file(
    'OEBPS/nav.xhtml',
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sommaire</title></head><body><nav epub:type="toc"><ol><li><a href="c1.xhtml">Premier chapitre</a></li><li><a href="c2.xhtml">Second chapitre</a></li></ol></nav></body></html>',
  );
  zip.file(
    'OEBPS/planche.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="600"><rect width="300" height="600" fill="#a00"/></svg>',
  );
  zip.file('OEBPS/c1.xhtml', chapter('Premier chapitre', extra + paragraphs('Un')));
  if (second) zip.file('OEBPS/c2.xhtml', chapter('Second chapitre', paragraphs('Deux')));
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function serve(page: Page, body: Buffer): Promise<void> {
  await page.route('**/gutenberg/*.epub', (route) =>
    route.fulfill({ contentType: 'application/epub+zip', body }),
  );
}

const savedCfi = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const saved = localStorage.getItem('libria.lecture.position.14155') ?? '{}';
    return String((JSON.parse(saved) as { cfi?: string }).cfi);
  });

const next = (page: Page) => page.getByRole('button', { name: 'Page suivante' });

/** Décalage des colonnes : la page réellement affichée. */
const scrolled = (page: Page): Promise<number> =>
  page.locator('.epub-container').evaluate((element) => element.scrollLeft);

/** Tourne des pages une à une, en attendant chaque fois que la position soit enregistrée. */
async function turn(page: Page, count: number): Promise<void> {
  for (let index = 0; index < count; index++) {
    const before = await savedCfi(page);
    await next(page).click();
    await expect.poll(() => savedCfi(page)).not.toBe(before);
  }
}

test('ouvre le livre depuis sa fiche et propose d’y revenir', async ({ page }) => {
  const json = (body: unknown) => ({ contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('https://www.wikidata.org/**', (route) =>
    route.fulfill(json({ query: { search: [] } })),
  );
  await page.route('https://openlibrary.org/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/search.json') {
      const doc = {
        title: 'Madame Bovary',
        author_name: ['Gustave Flaubert'],
        ebook_access: 'public',
        has_fulltext: true,
        id_project_gutenberg: ['14155'],
      };
      return route.fulfill(json({ docs: [doc] }));
    }
    if (pathname === '/works/OL893707W.json') {
      const authors = [{ author: { key: '/authors/OL79039A' } }];
      return route.fulfill(json({ title: 'Madame Bovary', authors }));
    }
    if (pathname === '/authors/OL79039A.json') {
      return route.fulfill(json({ name: 'Gustave Flaubert' }));
    }
    return route.fulfill(json({ entries: [] }));
  });
  await serve(page, await epub());

  await page.goto('/livre/OL893707W');
  await page.getByRole('link', { name: 'Lire', exact: true }).click();
  await expect(page).toHaveURL(READER);
  await expect(next(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Sommaire' }).click();
  await page.getByRole('button', { name: 'Second chapitre' }).click();
  await expect(page.locator('.chapter')).toHaveText('Second chapitre');

  await page.getByRole('link', { name: 'Retour à la fiche' }).click();
  await page.getByRole('link', { name: /^Reprendre à \d+/ }).click();
  await expect(page.locator('.chapter')).toHaveText('Second chapitre');
});

test('tourne les pages, suit le sommaire et reprend au même endroit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await serve(page, await epub());
  await page.goto(READER);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Madame Bovary');
  await expect(page.getByRole('button', { name: 'Page précédente' })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Project Gutenberg' })).toBeVisible();

  await page.getByRole('button', { name: 'Sommaire' }).click();
  await page.getByRole('button', { name: 'Second chapitre' }).click();
  await expect(page.locator('.chapter')).toHaveText('Second chapitre');

  const start = await savedCfi(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => savedCfi(page)).not.toBe(start);
  const turned = await savedCfi(page);

  // Agrandir puis revenir : le lecteur ne perd pas sa page.
  await page.getByRole('button', { name: 'Réglages de lecture' }).click();
  await page.getByRole('button', { name: 'Agrandir le texte' }).click();
  await expect(page.getByText('110 %')).toBeVisible();
  await page.getByRole('button', { name: 'Sombre' }).click();
  await page.getByRole('button', { name: 'Fermer' }).click();
  const html = page.frameLocator('.book iframe').locator('html');
  await expect(html).toHaveCSS('font-size', '17.6px');
  expect(await savedCfi(page)).toBe(turned);

  await page.reload();
  await expect(page.locator('.chapter')).toHaveText('Second chapitre');
  await expect(html).toHaveCSS('font-size', '17.6px');
  expect(await savedCfi(page)).toBe(turned);
  expect(errors).toEqual([]);
});

test('va jusqu’à la fin du livre et s’y arrête', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await page.getByRole('button', { name: 'Sommaire' }).click();
  await page.getByRole('button', { name: 'Second chapitre' }).click();
  await expect(page.locator('.chapter')).toHaveText('Second chapitre');
  await expect(async () => {
    if (await next(page).isEnabled()) await next(page).click({ timeout: 500 });
    await expect(next(page)).toBeDisabled({ timeout: 300 });
  }).toPass({ timeout: 20_000 });
  await expect(page.locator('footer')).toContainText('100 %');
});

test('garde la page quand la fenêtre rétrécit', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  const start = await savedCfi(page);
  await next(page).click();
  await expect.poll(() => savedCfi(page)).not.toBe(start);
  const turned = await savedCfi(page);

  await page.setViewportSize({ width: 375, height: 700 });
  await expect
    .poll(() => page.locator('.epub-container').evaluate((element) => element.clientWidth))
    .toBeLessThanOrEqual(375);
  await page.waitForTimeout(500);
  expect(await savedCfi(page)).toBe(turned);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('rouvre le dernier livre sans connexion', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();

  await page.unroute('**/gutenberg/*.epub');
  await page.route('**/gutenberg/*.epub', (route) => route.abort());
  await page.reload();
  await expect(next(page)).toBeEnabled();
});

test('n’exécute rien de ce que contient un livre piégé', async ({ page }) => {
  const attack = 'parent.document.title = "pirate"';
  await serve(
    page,
    await epub(
      `<script>${attack}</script><!--><script>${attack}</script>--><p><![CDATA[><script>${attack}</script>]]></p>
       <img src="absent.png" onerror='${attack}'/><svg xmlns="http://www.w3.org/2000/svg" onload='${attack}'/>
       <a href="https://exemple.test/">x</a><map name="m"><area id="zone" shape="default" href="c2.xhtml"/></map><meta HTTP-EQUIV="refresh" content="0;url=https://exemple.test/"/>
       <a id="piege" href='javascript:${attack}'>Cliquer ici</a>`,
    ),
  );
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  const book = page.frameLocator('.book iframe');
  await book.locator('#piege').click();
  await expect(book.locator('script')).toHaveCount(0);
  await expect(page).not.toHaveTitle('pirate');
  // Une redirection ou une zone cliquable remplacerait le livre par une autre page.
  await book.locator('#zone').evaluate((zone: HTMLElement) => zone.click());
  await page.waitForTimeout(300);
  await expect(book.getByRole('heading', { name: 'Premier chapitre' })).toHaveCount(1);
});

test('la touche Tab ne fait pas perdre la page', async ({ page }) => {
  await serve(
    page,
    await epub('<p><a href="c2.xhtml">Note 1</a> <a href="c2.xhtml">Note 2</a></p>'),
  );
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  await turn(page, 3);
  const [cfi, left] = [await savedCfi(page), await scrolled(page)];

  await page.getByRole('button', { name: 'Réglages de lecture' }).focus();
  const licence = page.getByRole('button', { name: 'Licence' });
  for (let presses = 0; presses < 12; presses++) {
    if (await licence.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(licence).toBeFocused();
  expect(await scrolled(page)).toBe(left);
  expect(await savedCfi(page)).toBe(cfi);
});

test('revient à la même illustration après un rechargement', async ({ page }) => {
  const plates = '<div><img src="planche.svg" alt="Planche"/></div>'.repeat(4);
  await serve(page, await epub(paragraphs('Avant', 6) + plates));
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  await turn(page, 3);
  const [cfi, left] = [await savedCfi(page), await scrolled(page)];
  expect(left).toBe(3 * 375);

  await page.reload();
  await expect(next(page)).toBeEnabled();
  expect(await scrolled(page)).toBe(left);
  expect(await savedCfi(page)).toBe(cfi);
});

test('recale la page après une recherche du navigateur', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  // Ctrl+F fait défiler les colonnes jusqu'au mot trouvé, sans s'arrêter sur un début de page.
  const width = await page.locator('.epub-container').evaluate((element) => {
    element.scrollLeft = element.clientWidth * 1.3;
    return element.clientWidth;
  });
  await expect.poll(() => scrolled(page)).toBe(width);
});

test('garde la page quand un chapitre du sommaire est illisible', async ({ page }) => {
  await serve(page, await epub('', { second: false }));
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  await turn(page, 1);
  const cfi = await savedCfi(page);

  await page.getByRole('button', { name: 'Sommaire' }).click();
  await page.getByRole('button', { name: 'Second chapitre' }).click();
  await expect(page.locator('.book iframe')).toHaveCount(1);
  await expect(page.locator('.chapter')).toHaveText('Premier chapitre');
  expect(await savedCfi(page)).toBe(cfi);
  await turn(page, 1);
});

test('change de livre quand l’adresse change de texte', async ({ page }) => {
  const [first, second] = [await epub(), await epub('', { title: 'Salammbô' })];
  await page.route('**/gutenberg/*.epub', (route) =>
    route.fulfill({
      contentType: 'application/epub+zip',
      body: route.request().url().includes('/14155') ? first : second,
    }),
  );
  await page.goto(READER);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Madame Bovary');
  await page.evaluate(() => {
    history.pushState(null, '', '/livre/OL893707W/lire/2');
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salammbô');
  await expect(page.locator('.book iframe')).toHaveCount(1);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Madame Bovary');
});

test('retélécharge un livre abîmé sans perdre la position', async ({ page }) => {
  const good = await epub();
  await serve(page, good);
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  await turn(page, 2);
  const cfi = await savedCfi(page);

  await page.evaluate(() => caches.delete('libria-livre-courant'));
  await page.unroute('**/gutenberg/*.epub');
  await serve(page, good.subarray(0, Math.floor(good.length / 2)));
  await page.reload();
  await expect(page.getByText('Ce livre n’a pas pu s’ouvrir.')).toBeVisible({ timeout: 20_000 });

  await page.unroute('**/gutenberg/*.epub');
  await serve(page, good);
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(next(page)).toBeEnabled();
  expect(await savedCfi(page)).toBe(cfi);
});

test('le lien d’évitement reste dans le livre', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  await page.getByRole('link', { name: 'Aller au contenu' }).press('Enter');
  await expect(page).toHaveURL(READER);
  await expect(page.locator('#contenu')).toBeFocused();
});

test('explique qu’un texte est absent et propose de réessayer', async ({ page }) => {
  await page.route('**/gutenberg/*.epub', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto(READER);
  await expect(page.getByText('Ce texte n’est pas disponible pour le moment.')).toBeVisible();

  await page.unroute('**/gutenberg/*.epub');
  await serve(page, await epub());
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(next(page)).toBeEnabled();
});
