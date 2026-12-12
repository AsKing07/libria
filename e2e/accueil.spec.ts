import { expect, test } from '@playwright/test';

// Parcours 0 : l'application démarre et change de langue.
// Les parcours critiques (inscription → recherche → favori, lecture, hors connexion, quiz, paiement)
// s'ajoutent ici au fil des sprints.
test('l’accueil s’affiche en français puis en anglais', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Que lisez-vous aujourd’hui ?');

  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What are you reading today?');
});
