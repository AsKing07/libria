import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const foxWork = {
  key: '/works/OL45804W',
  title: 'Fantastic Mr Fox',
  author_name: ['Roald Dahl'],
  first_publish_year: 1970,
  cover_i: 6498519,
  ebook_access: 'borrowable',
  description: 'Mr Fox outwits the farmers and finds a way to feed his family and neighbours.',
  subject: ['Fantasy', 'Children’s fiction'],
};

const monteCristoWork = {
  key: '/works/OL20201553W',
  title: 'The Count of Monte Cristo',
  author_name: ['Alexandre Dumas'],
  first_publish_year: 1844,
  cover_i: 8851690,
  ebook_access: 'no_ebook',
  description: 'Edmond Dantès seeks justice after being wrongfully imprisoned.',
  subject: ['Adventure'],
};

const editionOnly = {
  key: '/books/OL7353617M',
  title: 'Edition without a canonical Work key',
  author_name: ['Test author'],
  ebook_access: 'public',
};

async function mockBookDetail(page: Page): Promise<void> {
  await page.route('https://openlibrary.org/works/OL45804W.json', (route) =>
    route.fulfill({
      json: {
        title: 'Fantastic Mr Fox',
        authors: [{ author: { key: '/authors/OL34184A' } }],
        covers: [6498519],
        first_publish_date: '1970',
        description: foxWork.description,
        subjects: ['Fantasy'],
      },
    }),
  );
  await page.route('https://openlibrary.org/works/OL45804W/editions.json', (route) =>
    route.fulfill({ json: { entries: [{ publish_date: '1970', public_scan_b: true }] } }),
  );
  await page.route('https://openlibrary.org/authors/OL34184A.json', (route) =>
    route.fulfill({ json: { name: 'Roald Dahl' } }),
  );
}

async function loadLazyCovers(page: Page): Promise<void> {
  const images = page.locator('lib-book-card img');
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty('complete', true);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

test('LIB-20 book cards work responsively and in French and English', async ({
  browser,
  page,
}, testInfo) => {
  await page.goto('/design');
  await expect(page.getByRole('heading', { name: 'Cartes livres et filtres' })).toBeVisible();

  const cards = page.locator('lib-book-grid lib-book-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.first().getByRole('link')).toHaveAttribute('href', '/livre/OL20201553W');
  await expect(cards.nth(1).locator('.fallback')).toBeVisible();
  await expect(cards.nth(1).getByRole('button', { name: 'Afficher les actions' })).toBeVisible();
  await expect(cards.nth(1)).toContainText('Disponibilité ebook inconnue');
  await expect(cards.first().locator('img')).toHaveAttribute('loading', 'lazy');

  const desktopImages = page.locator('lib-book-card img');
  for (const image of await desktopImages.all()) {
    await image.scrollIntoViewIfNeeded();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  const desktopShot = testInfo.outputPath('lib20-design-desktop.png');
  await page.screenshot({ path: desktopShot, fullPage: true });
  await testInfo.attach('lib20-design-desktop', { path: desktopShot, contentType: 'image/png' });

  await cards.first().hover();
  await expect(cards.first().locator('.summary')).toBeVisible();
  await page.mouse.move(0, 0);

  const genre = page.locator('lib-book-filters select');
  await genre.selectOption('Aventure');
  await expect(cards).toHaveCount(2);
  await page.getByLabel('Ebook disponible', { exact: true }).check();
  await expect(cards).toHaveCount(1);
  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(cards).toHaveCount(4);
  await genre.selectOption('Roman');
  await expect(cards).toHaveCount(2);
  await page.getByLabel('Ebook disponible', { exact: true }).check();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Frankenstein');
  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(cards).toHaveCount(4);

  const reveal = cards.first().getByRole('button', { name: 'Afficher le résumé' });
  await reveal.focus();
  await expect(reveal).toBeFocused();
  await reveal.press('Space');
  await expect(cards.first().getByRole('button', { name: 'Masquer le résumé' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(cards.first().locator('.summary')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reducedMotionStyles = await cards
    .first()
    .locator('.summary')
    .evaluate((element) => getComputedStyle(element).transitionProperty);
  expect(reducedMotionStyles).toBe('none');

  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Book cards and filters' })).toBeVisible();
  await expect(cards.first().getByRole('button', { name: 'Hide summary' })).toBeVisible();

  const mobileContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('/design');
  const mobileCards = mobilePage.locator('lib-book-grid lib-book-card');
  await expect(mobileCards).toHaveCount(4);
  const mobileImages = mobilePage.locator('lib-book-card img');
  for (const image of await mobileImages.all()) {
    await image.scrollIntoViewIfNeeded();
  }
  await mobilePage.evaluate(() => window.scrollTo(0, 0));
  const mobileShot = testInfo.outputPath('lib20-design-mobile.png');
  await mobilePage.screenshot({ path: mobileShot, fullPage: true });
  await testInfo.attach('lib20-design-mobile', { path: mobileShot, contentType: 'image/png' });

  await mobileCards.first().getByRole('button', { name: 'Afficher le résumé' }).tap();
  await expect(
    mobileCards.first().getByRole('button', { name: 'Masquer le résumé' }),
  ).toHaveAttribute('aria-expanded', 'true');
  expect(await mobilePage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );

  await mobileContext.close();
});

test('catalogue integrates real search results, server-side filters, and LIB-19 navigation', async ({
  page,
}) => {
  const searchRequests: URL[] = [];
  const detailErrors: string[] = [];
  page.on('pageerror', (error) => detailErrors.push(error.message));

  await page.route('https://openlibrary.org/search.json**', async (route) => {
    const url = new URL(route.request().url());
    searchRequests.push(url);
    const subject = url.searchParams.get('subject');
    const ebookOnly = url.searchParams.get('q')?.includes('ebook_access:public') ?? false;
    const docs =
      subject === 'fantasy' || ebookOnly ? [foxWork] : [foxWork, monteCristoWork, editionOnly];
    await route.fulfill({
      json: {
        numFound: subject === 'fantasy' || ebookOnly ? 1 : 21,
        docs: docs.slice((Number(url.searchParams.get('page')) - 1) * 20, 20),
      },
    });
  });
  await mockBookDetail(page);
  await page.goto('/?q=Fantastic%20Mr.%20Fox');

  const cards = page.locator('lib-book-grid lib-book-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText('Fantastic Mr Fox');
  await expect(cards.first()).toContainText('Roald Dahl');
  await expect(page.getByText('21 livres trouvés')).toBeVisible();
  await expect(page.getByText('Page 1 sur 2')).toBeVisible();
  const unlinkedCard = cards.filter({ hasText: editionOnly.title });
  await expect(unlinkedCard.getByRole('link')).toHaveCount(0);
  await expect(unlinkedCard.locator('lib-favorite-button')).toHaveCount(0);

  await cards.first().hover();
  const favoriteButton = cards.first().locator('lib-favorite-button button');
  await expect(favoriteButton).toBeVisible();
  await favoriteButton.click();
  await expect(page).toHaveURL(/\/connexion\?retour=/);
  await expect(page.getByRole('heading', { name: 'Se connecter' })).toBeVisible();
  await page.goto('/?q=Fantastic%20Mr.%20Fox');
  await expect(cards).toHaveCount(3);

  await page.locator('lib-book-filters select').selectOption('fantasy');
  await expect(cards).toHaveCount(1);
  expect(searchRequests.at(-1)?.searchParams.get('subject')).toBe('fantasy');
  await page.getByLabel('Ebook disponible', { exact: true }).check();
  await expect(cards).toHaveCount(1);
  expect(searchRequests.at(-1)?.searchParams.get('q')).toContain('ebook_access:borrowable');
  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(cards).toHaveCount(3);
  await expect(page).toHaveURL(/q=Fantastic%20Mr\.%20Fox/);

  const foxLink = cards.first().getByRole('link', { name: 'Fantastic Mr Fox' });
  await expect(foxLink).toHaveAttribute('href', '/livre/OL45804W?q=Fantastic%20Mr.%20Fox');
  await foxLink.click();
  await expect(page).toHaveURL(/\/livre\/OL45804W\?q=Fantastic/);
  await expect(page.getByRole('heading', { name: 'Fantastic Mr Fox' })).toBeVisible();
  expect(detailErrors).toEqual([]);
});

test('real Open Library catalogue can be browsed and navigates to the matching Work', async ({
  browser,
  page,
}, testInfo) => {
  test.skip(!process.env['E2E_LIVE'], 'Test réseau réel : définir E2E_LIVE=1 pour le lancer.');
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?q=Fantastic%20Mr.%20Fox');
  const cards = page.locator('lib-book-grid lib-book-card');
  const fox = cards.filter({ hasText: 'Roald Dahl' }).filter({ hasText: 'Fantastic Mr' }).first();
  await expect(fox).toBeVisible({ timeout: 30_000 });
  await expect(fox.getByRole('link')).toHaveAttribute('href', /\/livre\/OL\d+W\?q=/);
  await expect(fox.locator('.summary')).toBeHidden();

  await loadLazyCovers(page);
  const desktopShot = testInfo.outputPath('lib20-catalogue-desktop.png');
  await page.screenshot({ path: desktopShot, fullPage: true });
  await testInfo.attach('lib20-catalogue-desktop', { path: desktopShot, contentType: 'image/png' });
  await fox.hover();
  await expect(fox.getByText(/Mr Fox outwits|main character of Fantastic Mr/)).toBeVisible();
  const hoverShot = testInfo.outputPath('lib20-catalogue-summary-hover.png');
  await page.screenshot({ path: hoverShot, fullPage: true });
  await testInfo.attach('lib20-catalogue-summary-hover', {
    path: hoverShot,
    contentType: 'image/png',
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.locator('lib-book-filters select').selectOption('fantasy');
  await expect(fox).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Ebook disponible', { exact: true }).check();
  await expect(fox).toContainText('Ebook empruntable', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(fox).toBeVisible({ timeout: 30_000 });

  await page.setViewportSize({ width: 768, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  const foxLink = fox.getByRole('link');
  const foxHref = await foxLink.getAttribute('href');
  const workId = foxHref?.match(/\/livre\/(OL\d+W)\?/)?.[1];
  if (!workId) throw new Error('The live catalogue link did not contain a canonical Work ID.');
  await foxLink.click();
  await expect(page).toHaveURL(new RegExp(`/livre/${workId}\\?q=`));

  const mobileContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('/?q=Fantastic%20Mr.%20Fox');
  const mobileFox = mobilePage
    .locator('lib-book-grid lib-book-card')
    .filter({ hasText: 'Roald Dahl' })
    .filter({ hasText: 'Fantastic Mr' })
    .first();
  await expect(mobileFox).toBeVisible({ timeout: 30_000 });
  await loadLazyCovers(mobilePage);
  const mobileShot = testInfo.outputPath('lib20-catalogue-mobile.png');
  await mobilePage.screenshot({ path: mobileShot, fullPage: true });
  await testInfo.attach('lib20-catalogue-mobile', { path: mobileShot, contentType: 'image/png' });
  await mobileFox.getByRole('button', { name: /Afficher le résumé|Afficher les actions/ }).tap();
  await expect(mobileFox.locator('.summary')).toBeVisible();
  expect(
    await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  expect(consoleErrors).toEqual([]);
  await mobileContext.close();
});
