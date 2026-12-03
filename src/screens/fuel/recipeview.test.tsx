import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { deleteAllData, saveProfile } from '../../data/repo';
import { saveFood, saveRecipe } from '../../data/fuel';
import { foodFromLabel, splitSteps } from '../../domain/nutrition';
import { defaultProfile } from '../Onboarding';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const chicken = foodFromLabel({ id: 'custom-chicken', name: 'Chicken breast', servingLabel: '100 g', servingGrams: 100, perServing: { kcal: 120, proteinG: 23, carbsG: 0, fatG: 2.6 } });
const egg = foodFromLabel({ id: 'custom-egg', name: 'Egg', servingLabel: '1 large', perServing: { kcal: 72, proteinG: 6, carbsG: 0, fatG: 5 } });
const ing = (f: typeof chicken, quantity: number, servingLabel: string, servingAmount: number, kcal: number) => ({ foodId: f.id, foodName: f.name, quantity, servingLabel, servingAmount, nutrients: { kcal, proteinG: 0, carbsG: 0, fatG: 0 } });

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(async () => {
  await deleteAllData();
  await saveProfile({ ...defaultProfile(), onboardingComplete: true, targets: null });
  await saveFood(chicken);
  await saveFood(egg);
});

describe('steps', () => {
  it('splits typed or pasted steps and drops numbering and blank lines', () => {
    expect(splitSteps('1. Cook the rice.\n\nStep 2: Fry the chicken\n- Serve\n  ')).toEqual(['Cook the rice.', 'Fry the chicken', 'Serve']);
    expect(splitSteps('Bake at 200 C for 25 min')).toEqual(['Bake at 200 C for 25 min']);
  });

  it('joins a step that wraps over several lines', () => {
    // Numbered: only numbered lines start a step, and "30 minutes" is not a number marker.
    expect(splitSteps('1. Season the steak with salt, garlic powder,\nparsley, cumin, smoked paprika, lime juice\nand olive oil.\n2. Mix thoroughly and marinate for at least\n30 minutes for better flavor.\n3. Grill.')).toEqual([
      'Season the steak with salt, garlic powder, parsley, cumin, smoked paprika, lime juice and olive oil.',
      'Mix thoroughly and marinate for at least 30 minutes for better flavor.',
      'Grill.',
    ]);
    // Not numbered: a new step starts after a full stop and a capital letter.
    expect(splitSteps('Season with Italian herbs, garlic powder,\npaprika, salt and optional olive oil.\nBake 25 minutes.')).toEqual([
      'Season with Italian herbs, garlic powder, paprika, salt and optional olive oil.',
      'Bake 25 minutes.',
    ]);
    // Steps saved one per line before this still split the same way.
    expect(splitSteps('Cook the rice.\nBrown the chicken.')).toEqual(['Cook the rice.', 'Brown the chicken.']);
  });
});

describe('recipe page', () => {
  it('shows ingredients to tick off, numbered steps and step-by-step cooking', { timeout: 20000 }, async () => {
    await saveRecipe({ id: 'bowl', name: 'Chicken and eggs', ingredients: [ing(chicken, 500, 'g', 1, 600), ing(egg, 3, '1 large', 1, 216)], portions: 4, steps: ['Cook the chicken.', 'Fry the eggs.'], notes: 'Keeps 4 days.' });
    const user = userEvent.setup();
    renderAt('/fuel/recipes');
    await user.click(await screen.findByRole('link', { name: 'Chicken and eggs' }));

    expect(await screen.findByRole('heading', { name: 'Chicken and eggs' })).toBeInTheDocument();
    expect(screen.getByText('Makes 4 · 204 kcal · P 0 · C 0 · F 0 each')).toBeInTheDocument();
    expect(screen.getByText('500 g')).toBeInTheDocument();
    expect(screen.getByText('3 × 1 large')).toBeInTheDocument();
    expect(screen.getByText('Keeps 4 days.')).toBeInTheDocument();

    // Double the batch: amounts double.
    await user.selectOptions(screen.getByLabelText('Batch size'), '2');
    expect(screen.getByText('1000 g')).toBeInTheDocument();
    expect(screen.getByText('6 × 1 large')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /Chicken breast/ }));
    expect(screen.getByRole('checkbox', { name: /Chicken breast/ })).toBeChecked();
    const step = screen.getByRole('button', { name: /Cook the chicken/ });
    await user.click(step);
    expect(step).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Cook step by step' }));
    const cook = screen.getByRole('region', { name: 'Cooking Chicken and eggs' });
    expect(within(cook).getByText('Gather the ingredients')).toBeInTheDocument();
    expect(within(cook).getByText('6 × 1 large')).toBeInTheDocument();
    await user.click(within(cook).getByRole('button', { name: 'Start cooking' }));
    expect(within(cook).getByText('Step 1 of 2')).toBeInTheDocument();
    expect(within(cook).getByText('Cook the chicken.')).toBeInTheDocument();
    await user.click(within(cook).getByRole('button', { name: 'Next step' }));
    expect(within(cook).getByText('Fry the eggs.')).toBeInTheDocument();
    await user.click(within(cook).getByRole('button', { name: 'Back' }));
    expect(within(cook).getByText('Step 1 of 2')).toBeInTheDocument();
    await user.click(within(cook).getByRole('button', { name: 'Next step' }));
    await user.click(within(cook).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('region', { name: 'Cooking Chicken and eggs' })).not.toBeInTheDocument();
  });

  it('edits the steps, then shows them on the recipe page', { timeout: 20000 }, async () => {
    await saveRecipe({ id: 'old', name: 'Old recipe', ingredients: [ing(chicken, 200, 'g', 1, 240)], portions: 1, notes: '' });
    const user = userEvent.setup();
    renderAt('/fuel/recipes/old');
    expect(await screen.findByText(/No steps yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cook step by step' })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('link', { name: 'Edit' })[0]!);
    const box = await screen.findByLabelText('Steps (optional)');
    await user.click(box);
    await user.paste('1. Season the chicken.\n2. Grill 6 minutes a side.');
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findByRole('button', { name: /Grill 6 minutes a side/ })).toBeInTheDocument();
    expect((await db.recipes.get('old'))!.steps).toEqual(['Season the chicken.', 'Grill 6 minutes a side.']);
    expect(screen.getByRole('button', { name: 'Cook step by step' })).toBeInTheDocument();
  });
});
