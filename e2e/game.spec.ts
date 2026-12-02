import { type Browser, type Page, expect, test } from '@playwright/test';

const SCREENSHOTS = 'e2e/screenshots';

async function player(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return context.newPage();
}

const screenshot = (p: Page, name: string) =>
  p.screenshot({ path: `${SCREENSHOTS}/${name}.png`, animations: 'disabled' });

/** Plays the first enabled card of whoever has the turn. Returns false if nobody can. */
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

test("two players set up the table and play a hand with truco", async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);

  // Ana creates the table
  await ana.goto('/');
  await expect(ana.getByRole('heading', { name: 'Truco' })).toBeVisible();
  await screenshot(ana, '01-home');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await screenshot(ana, '02-lobby');

  // Beto joins with the link
  await beto.goto(`/?table=${code}`);
  await expect(beto.getByLabel('Código de la mesa')).toHaveValue(code);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await expect(beto.locator('.seat-list')).toContainText('Ana');

  // Ana starts
  await ana.getByRole('button', { name: 'Empezar' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.status')).toHaveText('Te toca');
  await expect(beto.locator('.status')).toHaveText('Juega Ana');
  await screenshot(ana, '03-table-ana');
  await screenshot(beto, '04-table-beto');

  // Truco, accepted
  await ana.getByRole('button', { name: 'Truco', exact: true }).click();
  await expect(beto.locator('.stamp')).toContainText('¡Truco!');
  await screenshot(beto, '05-truco-called');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();
  await expect(ana.locator('.stamp')).toHaveCount(0);

  // Play until the hand ends
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.end-dialog').count()) break;
    expect(await playAnyCard([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
    if (i === 1) await screenshot(ana, '06-first-trick');
  }
  await expect(ana.locator('.end-dialog')).toBeVisible();
  await expect(ana.locator('.dialog-title')).toContainText('2 puntos');
  await screenshot(ana, '07-hand-end');

  // Next hand: cards are dealt again and now Beto is mano
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  for (const p of [ana, beto]) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(beto.locator('.status')).toHaveText('Te toca');
});

test("reloading the page returns to the table", async ({ browser }) => {
  const ana = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await ana.reload();
  await expect(ana.locator('.big-code')).toHaveText(code);
});

test("an unknown code shows a warning", async ({ browser }) => {
  const p = await player(browser);
  await p.goto('/?table=ZZZZ');
  await p.getByLabel('Tu nombre').fill('Carla');
  await p.locator('form .button-primary').click();
  await expect(p.locator('.error-notice')).toBeVisible();
  await screenshot(p, '08-unknown-code');
});

test("a shared screen shows the table and phones show only the hand", async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const ana = await player(browser);
  const beto = await player(browser);

  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  const code = (await ana.locator('.big-code').textContent())!.trim();

  // The TV joins with the screen link, without a name
  await tv.goto(`/?table=${code}&screen=1`);
  await expect(tv.locator('.board-code')).toHaveText(code);
  await expect(ana.getByText('Hay una pantalla conectada.')).toBeVisible();

  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await expect(tv.locator('.board-seats')).toContainText('Beto');
  await screenshot(tv, '10-tv-lobby');

  await ana.getByRole('button', { name: 'Empezar' }).click();
  await expect(tv.locator('.round-table')).toContainText('Ana');
  // On the phone, the table is on the shared screen
  await expect(ana.getByText('La mesa está en la pantalla compartida.')).toBeVisible();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);

  await ana.getByRole('button', { name: 'Envido', exact: true }).click();
  await expect(tv.locator('.stamp')).toContainText('¡Envido!');
  await screenshot(tv, '11-tv-call');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();

  await ana.locator('.my-hand .card-button').first().click();
  await expect(tv.locator('.board-trick-cards .card')).toHaveCount(1);
  await beto.locator('.my-hand .card-button').first().click();
  await expect(tv.locator('.board-trick-cards .card')).toHaveCount(2);
  await screenshot(tv, '12-tv-trick');
  await screenshot(ana, '13-phone-hand-only');

  // The table can still be shown on the phone
  await ana.getByRole('button', { name: 'Ver la mesa acá también' }).click();
  await expect(ana.locator('.trick-cards .card')).toHaveCount(2);
});

test("declared points: cards are played and points are recorded at the end", async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await screenshot(ana, '20-home-voice');
  await ana.locator('form .button-primary').click(); // declared points is the default mode
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // No call buttons: only the cards
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.getByRole('button', { name: 'Truco', exact: true })).toHaveCount(0);
  await screenshot(ana, '21-voice-table');

  // Play until the tricks decide the hand
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.score-sheet').count()) break;
    expect(await playAnyCard([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
  }
  await expect(ana.locator('.score-sheet')).toBeVisible();
  await expect(ana.locator('.score-sheet')).toContainText('(por las bazas)');

  // Ana fills in the score sheet: the hand (suggested by the tricks) was worth truco, and Them won an envido of 2
  await expect(ana.locator('.score-sheet-tantos')).toContainText('Puntos de cada uno');
  const trucoOurs = ana.getByLabel('Mano (truco) de Nosotros');
  const trucoTheirs = ana.getByLabel('Mano (truco) de Ellos');
  const weWon = (await trucoOurs.inputValue()) === '1';
  await (weWon ? trucoOurs : trucoTheirs).selectOption('2');
  await ana.getByLabel('Envido de Ellos').selectOption('2');
  await expect(ana.locator('.score-table-total').first()).toHaveText(weWon ? '2' : '0');
  await screenshot(ana, '22-score-sheet');
  await ana.getByRole('button', { name: 'Anotar' }).click();

  // Both see the entry, and the score adds up to 4 between hand and envido
  for (const p of [ana, beto]) await expect(p.locator('.dialog-title')).toContainText('mano 2');
  const ours = Number(await ana.locator('.team-score strong').first().textContent());
  const theirs = Number(await ana.locator('.team-score strong').last().textContent());
  expect(ours + theirs).toBe(4);
  await screenshot(beto, '23-scored');

  // Next hand; ending a hand midway ("no quiero") opens the score sheet
  await beto.getByRole('button', { name: 'Siguiente mano' }).click();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  // Beto folds even though it's not his turn: the score sheet suggests the hand for Ana
  await beto.getByRole('button', { name: 'Me voy al mazo' }).click();
  await beto.getByRole('button', { name: 'Sí, me voy al mazo' }).click();
  await expect(ana.locator('.score-sheet')).toContainText('(Beto se fue al mazo)');
  await expect(ana.locator('.score-sheet-tantos')).toBeVisible();
  await screenshot(ana, '24-fold-score-sheet');
});

test("six players: they pick seats, see the round table and play the first trick", async ({ browser }) => {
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
  await screenshot(ana!, '31-lobby-six');

  await ana!.getByRole('button', { name: 'Empezar' }).click();
  for (const p of players) await expect(p.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana!.locator('.seat-turn')).toContainText('Ana');
  for (let i = 0; i < 6; i++) {
    expect(await playAnyCard(players)).toBe(true);
    await ana!.waitForTimeout(150);
  }
  await expect(ana!.locator('.trick-cards').first().locator('.card')).toHaveCount(6);
  await screenshot(ana!, '32-six-first-trick');
});

test("seats can be changed in the lobby", async ({ browser }) => {
  const ana = await player(browser);
  const beto = await player(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  const code = (await ana.locator('.big-code').textContent())!.trim();
  await beto.goto(`/?table=${code}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .button-primary').click();
  // Beto got seat 2 (Ana's rival); he moves to seat 3 (Ana's partner)
  await beto.getByRole('button', { name: 'Sentarme en el lugar 3' }).click();
  await expect(ana.locator('.seat').nth(2)).toContainText('Beto');
  await expect(ana.locator('.seat').nth(1)).toContainText('Libre');
});

test("pica-pica: after a round hand, everyone plays against the player opposite", async ({ browser }) => {
  const names = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'];
  const players = await Promise.all(names.map(() => player(browser)));
  const ana = players[0]!;
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .button-primary').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  // With fewer than 6 seated, pica-pica settings are hidden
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
  // With 6 seated they show up, for everyone
  await ana.getByLabel(/Desde las/).selectOption('0');
  await expect(players[3]!.getByLabel(/Desde las/)).toHaveValue('0');
  await screenshot(players[3]!, '40-lobby-pica');
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // Round hand: Ana is mano and folds
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.pica-notice')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Me voy al mazo' }).click();
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();

  // Pica-pica: three duels between opposite players
  for (const p of players) await expect(p.locator('.pica-notice')).toBeVisible();
  await expect(ana.locator('.pica-notice-title')).toHaveText('Pica-pica: vos contra Dani');
  await expect(players[1]!.locator('.pica-notice-title')).toHaveText('Pica-pica: vos contra Eli');
  await expect(tv.locator('.duel')).toHaveCount(3);
  await screenshot(ana, '41-pica-phone');

  // The three duels are played to the end
  for (let i = 0; i < 40; i++) {
    if (await ana.getByRole('button', { name: 'Siguiente mano' }).count()) break;
    if (!(await playAnyCard(players))) await ana.waitForTimeout(100);
    await ana.waitForTimeout(80);
  }
  await screenshot(tv, '42-pica-tv');
  await expect(ana.locator('.end-dialog')).toContainText('Pica-pica: nosotros');
  await screenshot(ana, '43-pica-end');
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  // A round hand comes back
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(ana.locator('.pica-notice')).toHaveCount(0);
});

test("those who don't sit watch, and settings update live", async ({ browser }) => {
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
  // Three seated: the game can't start
  await expect(ana.getByRole('button', { name: 'Para empezar: 2, 4 o 6 sentados' })).toBeDisabled();
  // Anyone changes the settings and everyone sees what changed and who did it
  await ana.getByRole('button', { name: 'Con flor' }).click();
  await expect(beto.getByRole('button', { name: 'Con flor' })).toHaveAttribute('aria-pressed', 'true');
  await beto.getByRole('button', { name: '12 y 12' }).click();
  await expect(ana.getByRole('button', { name: '12 y 12' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ana.locator('.last-change')).toHaveText('Beto puso: 12 y 12');
  // Caro stands up and watches
  await caro.getByRole('button', { name: 'Pararme y mirar' }).click();
  await expect(ana.locator('.audience')).toContainText('Caro');
  await screenshot(ana, '50-lobby-audience');
  await ana.getByRole('button', { name: 'Empezar con 2' }).click();
  await expect(ana.locator('.my-hand .card')).toHaveCount(3);
  await expect(caro.getByText('Estás mirando la partida.')).toBeVisible();
  await expect(caro.locator('.my-hand .card')).toHaveCount(0);
  await screenshot(caro, '51-watching');
});
