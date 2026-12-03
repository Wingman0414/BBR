import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveFood } from '../../data/fuel';
import { foodFromLabel } from '../../domain/nutrition';
import { defaultProfile } from '../Onboarding';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const usda = {
  foods: [
    [171705, 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', 120, 22.5, 0, 2.6, 0, 0, 0.6, 45, []],
    [169756, 'Rice, white, long-grain, regular, raw, enriched', 365, 7.1, 80, 0.7, 1.3, 0.1, 0.2, 5, [['1 cup', 185]]],
    [171413, 'Oil, olive, salad or cooking', 884, 0, 0, 100, 0, 0, 13.8, 2, [['1 tablespoon', 13.5], ['1 tsp', 4.5]]],
    [169230, 'Pepper, black', 251, 10, 64, 3.3, 25, 0.6, 1.4, 20, [['1 tsp, ground', 2.3]]],
  ],
};

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  await saveFood(foodFromLabel({ id: 'custom-sauce', name: 'Teriyaki sauce', servingLabel: '1 tbsp', servingGrams: 18, perServing: { kcal: 15, proteinG: 1, carbsG: 3, fatG: 0 } }));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (String(input).endsWith('data/usda-foods.json')) return new Response(JSON.stringify(usda));
    return new Response('', { status: 404 });
  });
});

afterEach(() => vi.restoreAllMocks());

describe('paste a recipe', () => {
  it('builds a recipe from pasted text after checking the matches', { timeout: 20000 }, async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/fuel/recipes/new']}>
        <App />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: 'Paste a recipe' }));
    await user.click(screen.getByLabelText('Recipe'));
    await user.paste('Teriyaki chicken bowls\nServes 5\n\nIngredients\n- 1 lb boneless skinless chicken breast, cubed\n- 1 cup white rice\n- 2 tbsp extra-virgin olive oil\n- 3 tbsp teriyaki sauce\n- Black pepper, to taste\n\nInstructions\n1. Cook the rice.\n2. Fry the chicken.');
    await user.click(await screen.findByRole('button', { name: 'Read 5 ingredients' }));

    expect(screen.getByRole('heading', { name: 'Check the ingredients' })).toBeInTheDocument();
    const chicken = '1 lb boneless skinless chicken breast, cubed';
    expect(screen.getByLabelText(`Food for ${chicken}`)).toHaveValue('usda-171705');
    expect(screen.getByLabelText(`Amount for ${chicken}`)).toHaveValue('454');
    expect(screen.getByLabelText('Unit for 1 cup white rice')).toHaveDisplayValue('1 cup (185 g)');
    // Your own food is matched too.
    expect(screen.getByLabelText('Food for 3 tbsp teriyaki sauce')).toHaveValue('custom-sauce');
    // No amount: skipped unless you choose a food and enter one.
    expect(screen.getByLabelText('Food for Black pepper, to taste')).toHaveValue('skip');
    await user.selectOptions(screen.getByLabelText('Food for Black pepper, to taste'), 'usda-169230');
    expect(screen.getByText('No amount in this line. Enter one, or skip it.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add 4 ingredients' })).toBeEnabled();
    await user.selectOptions(screen.getByLabelText('Food for 2 tbsp extra-virgin olive oil'), 'skip');
    await user.click(screen.getByRole('button', { name: 'Add 3 ingredients' }));

    expect(await screen.findByText('Rice, white, long-grain, regular, raw, enriched')).toBeInTheDocument();
    expect(screen.queryByText('Oil, olive, salad or cooking')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Recipe name')).toHaveValue('Teriyaki chicken bowls');
    expect(screen.getByLabelText('Portions')).toHaveValue('5');
    expect(screen.getByLabelText('Steps (optional)')).toHaveValue('1. Cook the rice.\n2. Fry the chicken.');
    expect(screen.getByLabelText('Notes (optional)')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));
    await waitFor(async () => expect(await db.recipes.count()).toBe(1));
    const r = (await db.recipes.toArray())[0]!;
    expect(r.portions).toBe(5);
    expect(r.steps).toEqual(['Cook the rice.', 'Fry the chicken.']);
    expect(r.ingredients.map((i) => [i.foodName, i.quantity, i.servingLabel])).toEqual([
      ['Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', 454, 'g'],
      ['Rice, white, long-grain, regular, raw, enriched', 1, '1 cup (185 g)'],
      ['Teriyaki sauce', 3, '1 tbsp (18 g)'],
    ]);
    expect(r.ingredients[0]!.nutrients.kcal).toBeCloseTo(544.8, 0);
  });
});
