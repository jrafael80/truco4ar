import { type Browser, type Page, expect, test } from '@playwright/test';

const SCREENSHOTS = 'e2e/screenshots';

async function player(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return context.newPage();
}

const snap = (p: Page, name: string) =>
  p.screenshot({ path: `${SCREENSHOTS}/${name}.png`, animations: 'disabled' });

/** Juega la primera carta habilitada de quien tenga el turno. Devuelve false si nadie puede. */
async function playAnyCard(pages: Page[]): Promise<boolean> {
  for (const p of pages) {
    const card = p.locator('.my-hand .card-button:not([disabled])').first();
    if (await card.count()) {
      await card.click();
      return true;
    }
  }
  return false;
}

test('dos jugadores arman la mesa y juegan una mano con truco', async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);

  // Ana crea la mesa
  await ana.goto('/');
  await expect(ana.getByRole('heading', { name: 'Truco' })).toBeVisible();
  await snap(ana, '01-inicio');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await snap(ana, '02-espera');

  // Beto entra con el link
  await beto.goto(`/?table=${code}`);
  await expect(beto.getByLabel('Código de la mesa')).toHaveValue(code);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await expect(beto.locator('.seat-list')).toContainText('Ana');

  // Ana empieza
  await ana.getByRole('button', { name: 'Empezar' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.status')).toHaveText('Te toca');
  await expect(beto.locator('.status')).toHaveText('Juega Ana');
  await snap(ana, '03-mesa-ana');
  await snap(beto, '04-mesa-beto');

  // Truco y quiero
  await ana.getByRole('button', { name: 'Truco', exact: true }).click();
  await expect(beto.locator('.stamp')).toContainText('¡Truco!');
  await snap(beto, '05-le-cantan-truco');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();
  await expect(ana.locator('.stamp')).toHaveCount(0);

  // Se juega hasta que termina la mano
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.end-dialog').count()) break;
    expect(await playAnyCard([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
    if (i === 1) await snap(ana, '06-primera-baza');
  }
  await expect(ana.locator('.end-dialog')).toBeVisible();
  await expect(ana.locator('.dialog-title')).toContainText('2 puntos');
  await snap(ana, '07-fin-de-mano');

  // Siguiente mano: reparte de nuevo y ahora es mano Beto
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(beto.locator('.status')).toHaveText('Te toca');
});

test('al recargar la página se vuelve a la mesa', async ({ browser }) => {
  const ana = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await ana.reload();
  await expect(ana.locator('.big-code')).toHaveText(code);
});

test('un código que no existe avisa', async ({ browser }) => {
  const p = await player(browser);
  await p.goto('/?table=ZZZZ');
  await p.getByLabel('Tu nombre').fill('Carla');
  await p.locator('form .button-primary').click();
  await expect(p.locator('.error-notice')).toBeVisible();
  await snap(p, '08-codigo-inexistente');
});

test('una pantalla compartida muestra la mesa y los celulares solo la mano', async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const ana = await player(browser);
  const beto = await player(browser);

  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  const code = (await ana.locator('.big-code').textContent())!.trim();

  // La tele entra con el link de pantalla, sin nombre
  await tv.goto(`/?table=${code}&screen=1`);
  await expect(tv.locator('.board-code')).toHaveText(code);
  await expect(ana.getByText('Hay una pantalla conectada.')).toBeVisible();

  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await expect(tv.locator('.board-seats')).toContainText('Beto');
  await snap(tv, '10-tele-espera');

  await ana.getByRole('button', { name: 'Empezar' }).click();
  await expect(tv.locator('.round-table')).toContainText('Ana');
  // En el celular, la mesa queda en la pantalla
  await expect(ana.getByText('La mesa está en la pantalla compartida.')).toBeVisible();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);

  await ana.getByRole('button', { name: 'Envido', exact: true }).click();
  await expect(tv.locator('.stamp')).toContainText('¡Envido!');
  await snap(tv, '11-tele-canto');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();

  await ana.locator('.my-hand .card-button').first().click();
  await expect(tv.locator('.board-trick-cards .card')).toHaveCount(1);
  await beto.locator('.my-hand .card-button').first().click();
  await expect(tv.locator('.board-trick-cards .card')).toHaveCount(2);
  await snap(tv, '12-tele-baza');
  await snap(ana, '13-celu-solo-mano');

  // Se puede pedir ver la mesa en el celular igual
  await ana.getByRole('button', { name: 'Ver la mesa acá también' }).click();
  await expect(ana.locator('.trick-cards .card')).toHaveCount(2);
});

test('puntos declarados: se juegan las cartas y al final se anotan los puntos', async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await snap(ana, '20-inicio-con-cantos');
  await ana.locator('form .button-primary').click(); // puntos declarados es el modo por defecto
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // No hay botones de canto: solo las cartas
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.getByRole('button', { name: 'Truco', exact: true })).toHaveCount(0);
  await snap(ana, '21-voz-mesa');

  // Se juega hasta que las bazas definen
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.score-sheet').count()) break;
    expect(await playAnyCard([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
  }
  await expect(ana.locator('.score-sheet')).toBeVisible();
  await expect(ana.locator('.score-sheet')).toContainText('(por las bazas)');

  // Ana anota en la planilla: la mano (sugerida por las bazas) valía truco, y Ellos ganaron un envido de 2
  await expect(ana.locator('.score-sheet-tantos')).toContainText('Puntos de cada uno');
  const trucoOurs = ana.getByLabel('Mano (truco) de Nosotros');
  const trucoTheirs = ana.getByLabel('Mano (truco) de Ellos');
  const weWon = (await trucoOurs.inputValue()) === '1';
  await (weWon ? trucoOurs : trucoTheirs).selectOption('2');
  await ana.getByLabel('Envido de Ellos').selectOption('2');
  await expect(ana.locator('.score-table-total').first()).toHaveText(weWon ? '2' : '0');
  await snap(ana, '22-anotador');
  await ana.getByRole('button', { name: 'Anotar' }).click();

  // Los dos ven lo anotado y el puntaje suma 4 entre mano y envido
  for (const p of [ana, beto]) await expect(p.locator('.dialog-title')).toContainText('mano 2');
  const ours = Number(await ana.locator('.team-score strong').first().textContent());
  const theirs = Number(await ana.locator('.team-score strong').last().textContent());
  expect(ours + theirs).toBe(4);
  await snap(beto, '23-anotado');

  // Siguiente mano; y cortar una mano a mitad ("no quiero") lleva al anotador
  await beto.getByRole('button', { name: 'Siguiente mano' }).click();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  // Beto se va al mazo aunque no sea su turno: el anotador sugiere que la mano es de Ana
  await beto.getByRole('button', { name: 'Me voy al mazo' }).click();
  await beto.getByRole('button', { name: 'Sí, me voy al mazo' }).click();
  await expect(ana.locator('.score-sheet')).toContainText('(Beto se fue al mazo)');
  await expect(ana.locator('.score-sheet-tantos')).toBeVisible();
  await snap(ana, '24-mazo-anotador');
});

test('seis jugadores: eligen silla, se ve la mesa redonda y juegan la primera baza', async ({ browser }) => {
  const names = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'];
  const players = await Promise.all(names.map(() => player(browser)));
  const [ana] = players;
  await ana!.goto('/');
  await ana!.getByLabel('Tu nombre').fill('Ana');
  await ana!.locator('form .button-primary').click();
  await ana!.getByRole('button', { name: 'Canto declarado' }).click();
  await ana!.getByRole('button', { name: 'Con flor' }).click();
  const code = (await ana!.locator('.big-code').textContent())!.trim();
  for (let i = 1; i < 6; i++) {
    await players[i]!.goto(`/?table=${code}`);
    await players[i]!.getByLabel('Tu nombre').fill(names[i]!);
    await players[i]!.locator('form .button-primary').click();
    await expect(players[i]!.locator('.seat-list')).toContainText(names[i]!);
  }
  await expect(ana!.locator('.seat')).toHaveCount(6);
  await expect(ana!.locator('.seat-free')).toHaveCount(0);
  await snap(ana!, '31-espera-seis');

  await ana!.getByRole('button', { name: 'Empezar' }).click();
  for (const p of players) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana!.locator('.seat-turn')).toContainText('Ana');
  for (let i = 0; i < 6; i++) {
    expect(await playAnyCard(players)).toBe(true);
    await ana!.waitForTimeout(150);
  }
  await expect(ana!.locator('.trick-cards').first().locator('.card')).toHaveCount(6);
  await snap(ana!, '32-seis-primera-baza');
});

test('en la espera se puede cambiar de silla', async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  // Beto quedó en la silla 2 (rival de Ana); se pasa a la 3 (compañero de Ana)
  await beto.getByRole('button', { name: 'Sentarme en el lugar 3' }).click();
  await expect(ana.locator('.seat').nth(2)).toContainText('Beto');
  await expect(ana.locator('.seat').nth(1)).toContainText('Libre');
});

test('pica-pica: después de una redonda, cada uno juega contra el de enfrente', async ({ browser }) => {
  const names = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'];
  const players = await Promise.all(names.map(() => player(browser)));
  const ana = players[0]!;
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  // Con menos de 6 sentados no aparece el pica-pica
  await expect(ana.getByText('Pica-pica', { exact: true })).toHaveCount(0);
  const code = (await ana.locator('.big-code').textContent())!.trim();
  for (let i = 1; i < 6; i++) {
    await players[i]!.goto(`/?table=${code}`);
    await players[i]!.getByLabel('Tu nombre').fill(names[i]!);
    await players[i]!.locator('form .button-primary').click();
    await expect(players[i]!.locator('.seat-list')).toContainText(names[i]!);
  }
  const tv = await browser.newContext({ viewport: { width: 1280, height: 720 } }).then((c) => c.newPage());
  await tv.goto(`/?table=${code}&screen=1`);
  // Con 6 sentados aparece; todos lo ven
  await ana.getByLabel(/Desde las/).selectOption('0');
  await expect(players[3]!.getByLabel(/Desde las/)).toHaveValue('0');
  await snap(players[3]!, '40-espera-pica');
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // Mano redonda: Ana es mano y se va al mazo
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.pica-notice')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Me voy al mazo' }).click();
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();

  // Pica-pica: tres duelos de enfrentados
  for (const p of players) await expect(p.locator('.pica-notice')).toBeVisible();
  await expect(ana.locator('.pica-notice-title')).toHaveText('Pica-pica: vos contra Dani');
  await expect(players[1]!.locator('.pica-notice-title')).toHaveText('Pica-pica: vos contra Eli');
  await expect(tv.locator('.duel')).toHaveCount(3);
  await snap(ana, '41-pica-celu');

  // Se juegan los tres duelos hasta el final
  for (let i = 0; i < 40; i++) {
    if (await ana.getByRole('button', { name: 'Siguiente mano' }).count()) break;
    if (!(await playAnyCard(players))) await ana.waitForTimeout(100);
    await ana.waitForTimeout(80);
  }
  await snap(tv, '42-pica-tele');
  await expect(ana.locator('.end-dialog')).toContainText('Pica-pica: nosotros');
  await snap(ana, '43-pica-fin');
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  // Vuelve una redonda
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.pica-notice')).toHaveCount(0);
});

test('los que no se sientan miran, y la configuración se ve en vivo', async ({ browser }) => {
  const [ana, beto, caro] = await Promise.all([player(browser), player(browser), player(browser)]);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  for (const [p, n] of [[beto, 'Beto'], [caro, 'Caro']] as const) {
    await p.goto(`/?table=${code}`);
    await p.getByLabel('Tu nombre').fill(n);
    await p.locator('form .button-primary').click();
  }
  // Tres sentados: no se puede empezar
  await expect(ana.getByRole('button', { name: 'Para empezar: 2, 4 o 6 sentados' })).toBeDisabled();
  // Cualquiera cambia la configuración y todos ven qué cambió y quién
  await ana.getByRole('button', { name: 'Con flor' }).click();
  await expect(beto.getByRole('button', { name: 'Con flor' })).toHaveAttribute('aria-pressed', 'true');
  await beto.getByRole('button', { name: '12 y 12' }).click();
  await expect(ana.getByRole('button', { name: '12 y 12' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ana.locator('.last-change')).toHaveText('Beto puso: 12 y 12');
  // Caro se para y queda mirando
  await caro.getByRole('button', { name: 'Pararme y mirar' }).click();
  await expect(ana.locator('.audience')).toContainText('Caro');
  await snap(ana, '50-espera-audiencia');
  await ana.getByRole('button', { name: 'Empezar con 2' }).click();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(caro.getByText('Estás mirando la partida.')).toBeVisible();
  await expect(caro.locator('.my-hand .card')).toHaveCount(0);
  await snap(caro, '51-mirando');
});
