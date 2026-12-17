import { expect, test, type Page } from '@playwright/test';

/** La fiche interroge aussi la recherche Open Library (année, formats) : réponse vide par défaut. */
async function mockSearch(page: Page, doc: Record<string, unknown> | null = null): Promise<void> {
  await page.route('https://www.wikidata.org/**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ query: { search: [] } }),
    }),
  );
  await page.route('https://openlibrary.org/search.json**', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ docs: doc ? [doc] : [] }),
    }),
  );
}

async function mockCompleteBook(page: Page): Promise<void> {
  await mockSearch(page, {
    first_publish_year: 1970,
    ebook_access: 'borrowable',
    has_fulltext: true,
  });
  await page.route('https://openlibrary.org/works/OL45804W.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        title: 'Fantastic Mr. Fox',
        authors: [{ author: { key: '/authors/OL34184A' } }],
        covers: [6498519],
        first_publish_date: 'October 1, 1988',
        subjects: ['Animals', 'Foxes'],
        description: 'Le renard fantastique aide sa famille à survivre.',
      }),
    }),
  );
  await page.route('https://openlibrary.org/works/OL45804W/editions.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        entries: [{ number_of_pages: 96, publish_date: '1988', public_scan_b: true }],
      }),
    }),
  );
  await page.route('https://openlibrary.org/authors/OL34184A.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ name: 'Roald Dahl' }),
    }),
  );
}

test('affiche une fiche complète, se recharge et passe en anglais', async ({ page }, testInfo) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await mockCompleteBook(page);
  await page.goto('/livre/OL45804W');

  await expect(page.getByRole('heading', { name: 'Fantastic Mr. Fox' })).toBeVisible();
  await expect(page.getByText('Roald Dahl')).toBeVisible();
  await expect(page.getByText('Pages (édition)')).toBeVisible();
  await expect(page.getByText('1970')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Lire/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Fantastic Mr. Fox' })).toBeVisible();

  await page.screenshot({ path: testInfo.outputPath('lib-19-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('lib-19-mobile.png'), fullPage: true });

  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Read/ })).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test('charge un livre par les véritables endpoints Open Library', async ({ page }, testInfo) => {
  // Dépend du vrai Open Library (lent ou indisponible parfois) : lancé seulement avec E2E_LIVE=1.
  test.skip(!process.env['E2E_LIVE'], 'Test réseau réel : définir E2E_LIVE=1 pour le lancer.');
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto('/livre/OL45804W');
  await expect(
    page.getByRole('heading', { name: /Fantastic Mr Fox|Fantastique Maître Renard/ }),
  ).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole('link', { name: /^Lire/ })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('lib-19-live-desktop.png'),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: testInfo.outputPath('lib-19-live-mobile.png'),
    fullPage: true,
  });
  expect(consoleErrors).toEqual([]);
});

test('affiche les métadonnées partielles sans inventer les données manquantes', async ({
  page,
}) => {
  await mockSearch(page);
  await page.route('https://openlibrary.org/works/OL45804W.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ title: 'Fantastic Mr. Fox', covers: [-1] }),
    }),
  );
  await page.route('https://openlibrary.org/works/OL45804W/editions.json', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ entries: [] }) }),
  );

  await page.goto('/livre/OL45804W');
  await expect(page.getByRole('heading', { name: 'Fantastic Mr. Fox' })).toBeVisible();
  await expect(page.getByText('Aucun résumé n’est disponible pour ce livre.')).toBeVisible();
  await expect(page.getByText('Auteur non renseigné')).toBeVisible();
});

test('rejette un identifiant Edition sans appel API', async ({ page }) => {
  await page.goto('/livre/OL7353617M');
  await expect(page.getByRole('heading', { name: 'Identifiant invalide' })).toBeVisible();
});

test('affiche une erreur 404', async ({ page }) => {
  await page.route('https://openlibrary.org/works/OL999999W.json', (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }),
  );

  await page.goto('/livre/OL999999W');
  await expect(page.getByRole('heading', { name: 'Livre introuvable' })).toBeVisible();
});
