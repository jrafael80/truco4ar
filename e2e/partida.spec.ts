import { type Browser, type Page, expect, test } from '@playwright/test';

const CAPTURAS = 'e2e/capturas';

async function jugador(browser: Browser): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return contexto.newPage();
}

const foto = (p: Page, nombre: string) =>
  p.screenshot({ path: `${CAPTURAS}/${nombre}.png`, animations: 'disabled' });

/** Juega la primera carta habilitada de quien tenga el turno. Devuelve false si nadie puede. */
async function tirarAlguna(paginas: Page[]): Promise<boolean> {
  for (const p of paginas) {
    const carta = p.locator('.mi-mano .carta-boton:not([disabled])').first();
    if (await carta.count()) {
      await carta.click();
      return true;
    }
  }
  return false;
}

test('dos jugadores arman la mesa y juegan una mano con truco', async ({ browser }) => {
  const ana = await jugador(browser);
  const beto = await jugador(browser);

  // Ana crea la mesa
  await ana.goto('/');
  await expect(ana.getByRole('heading', { name: 'Truco' })).toBeVisible();
  await foto(ana, '01-inicio');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  expect(codigo).toMatch(/^[A-Z0-9]{4}$/);
  await foto(ana, '02-espera');

  // Beto entra con el link
  await beto.goto(`/?mesa=${codigo}`);
  await expect(beto.getByLabel('Código de la mesa')).toHaveValue(codigo);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .boton-principal').click();
  await expect(beto.locator('.asientos')).toContainText('Ana');

  // Ana empieza
  await ana.getByRole('button', { name: 'Empezar' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(ana.locator('.estado')).toHaveText('Te toca');
  await expect(beto.locator('.estado')).toHaveText('Juega Ana');
  await foto(ana, '03-mesa-ana');
  await foto(beto, '04-mesa-beto');

  // Truco y quiero
  await ana.getByRole('button', { name: 'Truco', exact: true }).click();
  await expect(beto.locator('.sello')).toContainText('¡Truco!');
  await foto(beto, '05-le-cantan-truco');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();
  await expect(ana.locator('.sello')).toHaveCount(0);

  // Se juega hasta que termina la mano
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.cartel-fin').count()) break;
    expect(await tirarAlguna([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
    if (i === 1) await foto(ana, '06-primera-baza');
  }
  await expect(ana.locator('.cartel-fin')).toBeVisible();
  await expect(ana.locator('.cartel-titulo')).toContainText('2 puntos');
  await foto(ana, '07-fin-de-mano');

  // Siguiente mano: reparte de nuevo y ahora es mano Beto
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(beto.locator('.estado')).toHaveText('Te toca');
});

test('al recargar la página se vuelve a la mesa', async ({ browser }) => {
  const ana = await jugador(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  await ana.reload();
  await expect(ana.locator('.codigo-grande')).toHaveText(codigo);
});

test('un código que no existe avisa', async ({ browser }) => {
  const p = await jugador(browser);
  await p.goto('/?mesa=ZZZZ');
  await p.getByLabel('Tu nombre').fill('Carla');
  await p.locator('form .boton-principal').click();
  await expect(p.locator('.aviso-error')).toBeVisible();
  await foto(p, '08-codigo-inexistente');
});
