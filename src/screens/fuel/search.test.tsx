import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { defaultProfile } from '../Onboarding';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const usda = {
  foods: [
    [173944, 'Bananas, raw', 89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.1, 1, [['1 medium (7" to 7-7/8" long)', 118]]],
    [171705, 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', 120, 22.5, 0, 2.6, 0, 0, 0.6, 45, []],
  ],
};
const yogurt = {
  status: 1,
  product: { product_name: 'Greek yogurt plain', brands: 'Hilltop', serving_size: '170 g', serving_quantity: 170, nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.3, carbohydrates_100g: 3.6, fat_100g: 0.4 } },
};

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith('data/usda-foods.json')) return new Response(JSON.stringify(usda));
    if (url.includes('openfoodfacts.org/api/v2/product/0123456789012')) return new Response(JSON.stringify(yogurt));
    if (url.includes('openfoodfacts.org')) return new Response(JSON.stringify({ status: 0 }));
    return new Response('', { status: 404 });
  });
});

afterEach(() => vi.restoreAllMocks());

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

describe('food search and barcodes', () => {
  it('finds USDA foods and logs a portion', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/fuel/add?meal=breakfast');
    await user.type(await screen.findByLabelText('Search foods'), 'banana');
    await user.click(await screen.findByRole('button', { name: /Bananas, raw/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Bananas, raw' });
    expect(within(sheet).getByText('USDA')).toBeInTheDocument();
    expect(within(sheet).getByText('105')).toBeInTheDocument(); // 1 medium, 118 g
    await user.click(within(sheet).getByRole('button', { name: 'Add to Breakfast' }));
    await waitFor(async () => expect((await db.diary.toArray())[0]).toMatchObject({ foodName: 'Bananas, raw', source: 'usda', nutrients: { kcal: 105 } }));
  });

  it('looks up a typed barcode on Open Food Facts, and offers to create unknown ones', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    renderAt('/fuel/add?meal=snacks');
    await user.click(await screen.findByRole('button', { name: 'Scan barcode' }));
    const scan = await screen.findByRole('dialog', { name: 'Scan barcode' });
    await user.type(within(scan).getByLabelText('Barcode number'), '11112222');
    await user.click(within(scan).getByRole('button', { name: 'Look up' }));
    expect(await within(scan).findByText(/doesn't have this product yet/)).toBeInTheDocument();
    expect(within(scan).getByRole('link', { name: 'Create from label' }).getAttribute('href')).toMatch(/^\/fuel\/foods\/new\?meal=snacks&day=.*&barcode=11112222$/);

    await user.clear(within(scan).getByLabelText('Barcode number'));
    await user.type(within(scan).getByLabelText('Barcode number'), '0123456789012');
    await user.click(within(scan).getByRole('button', { name: 'Look up' }));
    const sheet = await screen.findByRole('dialog', { name: 'Greek yogurt plain' });
    expect(within(sheet).getByText('Open Food Facts')).toBeInTheDocument();
    expect(within(sheet).getByText('100')).toBeInTheDocument(); // 170 g serving
    await user.click(within(sheet).getByRole('button', { name: 'Add to Snacks' }));
    await waitFor(async () => expect(await db.foods.get('off-0123456789012')).toMatchObject({ barcode: '0123456789012' }));
  });
});
