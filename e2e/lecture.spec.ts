import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';

// LIB-23 : lire un livre, du bouton de la fiche à la reprise. Aucun appel au vrai Gutenberg.
const READER = '/livre/OL893707W/lire/14155';

const chapter = (title: string, body: string): string =>
  `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h2>${title}</h2>${body}</body></html>`;

const paragraphs = (name: string): string =>
  Array.from(
    { length: 40 },
    (_, index) =>
      `<p>${name}, paragraphe ${index + 1}. Emma cousait près de la fenêtre et le soleil allongeait sur les pavés de grandes raies minces.</p>`,
  ).join('');

/** Petit EPUB de deux chapitres, avec de quoi tourner plusieurs pages. */
async function epub(extra = ''): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file(
    'META-INF/container.xml',
    '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  zip.file(
    'OEBPS/content.opf',
    `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">test</dc:identifier><dc:title>Madame Bovary</dc:title><dc:language>fr</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata>
    <manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/></manifest>
    <spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>`,
  );
  zip.file(
    'OEBPS/nav.xhtml',
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sommaire</title></head><body><nav epub:type="toc"><ol><li><a href="c1.xhtml">Premier chapitre</a></li><li><a href="c2.xhtml">Second chapitre</a></li></ol></nav></body></html>',
  );
  zip.file('OEBPS/c1.xhtml', chapter('Premier chapitre', extra + paragraphs('Un')));
  zip.file('OEBPS/c2.xhtml', chapter('Second chapitre', paragraphs('Deux')));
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
  await expect(page.getByRole('status')).toHaveText('Second chapitre');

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
  await expect(page.getByRole('status')).toHaveText('Second chapitre');
  await expect(html).toHaveCSS('font-size', '17.6px');
  expect(await savedCfi(page)).toBe(turned);
  expect(errors).toEqual([]);
});

test('va jusqu’à la fin du livre et s’y arrête', async ({ page }) => {
  await serve(page, await epub());
  await page.goto(READER);
  await page.getByRole('button', { name: 'Sommaire' }).click();
  await page.getByRole('button', { name: 'Second chapitre' }).click();
  await expect(page.getByRole('status')).toHaveText('Second chapitre');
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
       <a id="piege" href='javascript:${attack}'>Cliquer ici</a>`,
    ),
  );
  await page.goto(READER);
  await expect(next(page)).toBeEnabled();
  const book = page.frameLocator('.book iframe');
  await book.locator('#piege').click();
  await expect(book.locator('script')).toHaveCount(0);
  await expect(page).not.toHaveTitle('pirate');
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
