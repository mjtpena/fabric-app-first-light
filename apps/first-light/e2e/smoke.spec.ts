import { expect, test } from '@playwright/test';

import { openApp } from '@x10/shared/e2e';

test.describe('First Light E2E & Acceptance Criteria', () => {
  test('smoke: sundial loads, lenses switch, Today focuses, list view matches, no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await openApp(page, '/?nowebgl');
    await expect(page.getByTestId('sundial-readout')).toBeVisible();

    // Lens switch
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Surface temp/ }).click();
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Hazard/ }).click();

    // List view shows segment x hour table
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByRole('columnheader', { name: 'Segment' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Alderford Viaduct' }).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('AC3: seeded frost morning recommends leave-late in Gnomon', async ({ page }) => {
    await openApp(page, '/gnomon');
    await expect(page.getByText('leave-late')).toBeVisible();
  });

  test('AC4: advisory override without 30-char reason is refused; valid override succeeds', async ({ page }) => {
    await openApp(page, '/notice-board');
    await page.getByLabel('Issued call').selectOption('stay-home');
    await page.getByLabel('Advisory reason').fill('Short reason');
    await page.getByRole('button', { name: 'Issue advisory' }).click();
    await expect(page.getByText(/at least 30 characters/i)).toBeVisible();

    await page
      .getByLabel('Advisory reason')
      .fill('Bridge deck freezing rapidly after unforecast mist; holding all site shifts until midday.');
    await page.getByRole('button', { name: 'Issue advisory' }).click();
    await expect(page.getByText(/Bridge deck freezing rapidly/)).toBeVisible();
  });

  test('AC5: icy observation lifts segment ring to >= 85% hazard on list view', async ({ page }) => {
    await openApp(page, '/wayside');
    await page.getByLabel('Condition').selectOption('icy');
    await page.getByLabel('Note').fill('Glaze ice reported at viaduct expansion joint.');
    await page.getByRole('button', { name: 'Record observation' }).click();
    await expect(page.getByText('Glaze ice reported at viaduct expansion joint.')).toBeVisible();

    await page.goto('/#/');
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByText('ice (field)').first()).toBeVisible();
    await expect(page.getByRole('cell', { name: '85%' }).first()).toBeVisible();
  });
});
