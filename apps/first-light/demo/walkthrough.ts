import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'First Light — Commute Window',
  scenes: [
    {
      id: 'step-1',
      say: ['Winter dawn arrives late, and a bridge can frost over while the valley air is still above freezing.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-2',
      say: ['First Light models road surface temperature per segment by the hour on a bronze sundial.'],
      run: async (h) => {
        const page = h.page;
        await page.getByTestId('sundial-readout').waitFor();
      },
    },
    {
      id: 'step-3',
      say: ['Each concentric ring is one road segment, from the viaduct on the outside to the station approach inside.'],
      run: async (h) => {
      },
    },
    {
      id: 'step-4',
      say: ['Switch to the Surface temp lens to see radiative cooling pull the bridge below zero before sunrise.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Surface temp/ }));
      },
    },
    {
      id: 'step-5',
      say: ['Switch to Condition to distinguish frost, snow-covered hours, and ice.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Condition/ }));
      },
    },
    {
      id: 'step-6',
      say: ['The Today panel ranks corridors with morning frost, unissued advisories, and recent field ice reports.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('button', { name: /Field ice report/ }));
      },
    },
    {
      id: 'step-7',
      say: ['Clicking the field report focuses Kestrel Ridge Pass and highlights the three-hour icy hazard lift.'],
      run: async (h) => {
      },
    },
    {
      id: 'step-8',
      say: ['Toggle to the list view to inspect the exact segment-by-hour surface temperature and hazard table.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radio', { name: 'List' }));
      },
    },
    {
      id: 'step-9',
      say: ['Return to the sundial and switch the view-as control between Duty manager and Site coordinator.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radio', { name: 'Sundial' }));
        await h.click(page.getByRole('radio', { name: 'Site coordinator' }));
      },
    },
    {
      id: 'step-10',
      say: ['Open Gnomon to compare every 15-minute departure window from 05:00 to 10:00.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Gnomon' }));
      },
    },
    {
      id: 'step-11',
      say: ['On the seeded frost morning, delaying departure cuts exposure and the model recommends leave-late.'],
      run: async (h) => {
      },
    },
    {
      id: 'step-12',
      say: ['Open Wayside notes to log an append-only road observation from the field.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Wayside notes' }));
      },
    },
    {
      id: 'step-13',
      say: ['Open Notice board where the duty manager issues advisories alongside the model recommendation.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('link', { name: 'Notice board' }));
      },
    },
    {
      id: 'step-14',
      say: ['Overriding the model without a 30-character reason is blocked, and post-04:30 changes append a revised row.'],
      run: async (h) => {
        const page = h.page;
        await page.getByLabel('Issued call').selectOption('normal');
        await h.fill(page.getByLabel('Advisory reason'), 'Too short');
        await h.click(page.getByRole('button', { name: 'Issue advisory' }));
      },
    },
    {
      id: 'step-15',
      say: ['First Light scores road segments and hours — never commuters — so every winter shift starts safely.'],
      run: async (h) => {
      },
    },
  ],
};
