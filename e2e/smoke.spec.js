import { test, expect } from '@playwright/test';

test('the dashboard loads and links to the login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Gestión Hotelera' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('heading', { name: 'Iniciar Sesión' })).toBeVisible();
});

test('the login validates the required fields before calling the API', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Ingresar' }).click();

  await expect(page.getByText('Completá usuario y contraseña.')).toBeVisible();
  await expect(page.getByLabel('Usuario o Email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/login$/);
});

test('form text is light on its dark background', async ({ page }) => {
  await page.goto('/login');
  const text = page.locator('.form-container p').first();
  await expect(text).toBeVisible();
  await expect(text).toHaveCSS('color', 'rgb(255, 255, 255)');
});

test('a protected route redirects to /login without a session', async ({ page }) => {
  await page.goto('/my-reservations');
  await expect(page).toHaveURL(/\/login$/);
});

test('the management pages also redirect to /login without a session', async ({ page }) => {
  for (const path of ['/amenities', '/employees', '/provinces', '/cities', '/amenity-quotas', '/amenity-prices', '/reservation-amenities', '/pricing-rules', '/users']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});

test('the narrow homepage exposes booking and a keyboard-dismissible menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menú' });
  const search = page.getByRole('button', { name: 'Buscar Habitaciones' });
  await expect(search).toBeInViewport();
  await menu.click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await search.click();
  await expect(page.getByRole('alert')).toHaveText('Elegí la fecha de entrada.');
  await expect(page.getByLabel('Entrada')).toBeFocused();
  await expect(page.getByLabel('Entrada')).toHaveAttribute('aria-invalid', 'true');
});

test('room browsing leads to availability and a dated stay total', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 10, 12));
  const category = { id: 1, name: 'Estándar', capacity: 2, pricePerNight: 150 };
  await page.route('**/api/room-categories', (route) => route.fulfill({ json: [category] }));
  await page.route(/\/api\/rooms(?:\?|$)/, (route) => route.fulfill({
    json: [{ id: 101, category }],
  }));
  await page.route('**/api/pricing/quote?*', (route) => route.fulfill({
    json: [{ categoryId: 1, total: 300, nights: [{ price: 150 }, { price: 150 }] }],
  }));

  await page.goto('/search');
  await expect(page.getByRole('heading', { name: 'Tipos de habitación' })).toBeVisible();
  await expect(page.getByText('1 habitación en total')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reservar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByLabel('Entrada')).toBeFocused();

  await page.getByLabel('Entrada').click();
  await page.getByRole('button', { name: '11', exact: true }).click();
  await page.getByLabel('Salida').click();
  await page.getByRole('button', { name: '13', exact: true }).click();
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Disponibilidad para tu estadía' })).toBeVisible();
  await expect(page.getByText('1 disponible para esas fechas')).toBeVisible();
  await expect(page.getByText(/300[.,]00.*por 2 noches/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reservar' })).toBeEnabled();
});
