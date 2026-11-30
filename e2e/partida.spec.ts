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
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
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

test('una pantalla compartida muestra la mesa y los celulares solo la mano', async ({ browser }) => {
  const tele = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const ana = await jugador(browser);
  const beto = await jugador(browser);

  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();

  // La tele entra con el link de pantalla, sin nombre
  await tele.goto(`/?mesa=${codigo}&pantalla=1`);
  await expect(tele.locator('.tablero-codigo')).toHaveText(codigo);
  await expect(ana.getByText('Hay una pantalla conectada.')).toBeVisible();

  await beto.goto(`/?mesa=${codigo}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .boton-principal').click();
  await expect(tele.locator('.tablero-asientos')).toContainText('Beto');
  await foto(tele, '10-tele-espera');

  await ana.getByRole('button', { name: 'Empezar' }).click();
  await expect(tele.locator('.mesa-redonda')).toContainText('Ana');
  // En el celular, la mesa queda en la pantalla
  await expect(ana.getByText('La mesa está en la pantalla compartida.')).toBeVisible();
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);

  await ana.getByRole('button', { name: 'Envido', exact: true }).click();
  await expect(tele.locator('.sello')).toContainText('¡Envido!');
  await foto(tele, '11-tele-canto');
  await beto.getByRole('button', { name: 'Quiero', exact: true }).click();

  await ana.locator('.mi-mano .carta-boton').first().click();
  await expect(tele.locator('.tablero-baza-cartas .carta')).toHaveCount(1);
  await beto.locator('.mi-mano .carta-boton').first().click();
  await expect(tele.locator('.tablero-baza-cartas .carta')).toHaveCount(2);
  await foto(tele, '12-tele-baza');
  await foto(ana, '13-celu-solo-mano');

  // Se puede pedir ver la mesa en el celular igual
  await ana.getByRole('button', { name: 'Ver la mesa acá también' }).click();
  await expect(ana.locator('.baza-cartas .carta')).toHaveCount(2);
});

test('puntos declarados: se juegan las cartas y al final se anotan los puntos', async ({ browser }) => {
  const ana = await jugador(browser);
  const beto = await jugador(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await foto(ana, '20-inicio-con-cantos');
  await ana.locator('form .boton-principal').click(); // puntos declarados es el modo por defecto
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  await beto.goto(`/?mesa=${codigo}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .boton-principal').click();
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // No hay botones de canto: solo las cartas
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(ana.getByRole('button', { name: 'Truco', exact: true })).toHaveCount(0);
  await foto(ana, '21-voz-mesa');

  // Se juega hasta que las bazas definen
  for (let i = 0; i < 6; i++) {
    if (await ana.locator('.anotador').count()) break;
    expect(await tirarAlguna([ana, beto])).toBe(true);
    await ana.waitForTimeout(150);
  }
  await expect(ana.locator('.anotador')).toBeVisible();
  await expect(ana.locator('.anotador')).toContainText('(por las bazas)');

  // Ana anota en la planilla: la mano (sugerida por las bazas) valía truco, y Ellos ganaron un envido de 2
  await expect(ana.locator('.anotador-tantos')).toContainText('Puntos de cada uno');
  const trucoNos = ana.getByLabel('Mano (truco) de Nosotros');
  const trucoEllos = ana.getByLabel('Mano (truco) de Ellos');
  const ganoNos = (await trucoNos.inputValue()) === '1';
  await (ganoNos ? trucoNos : trucoEllos).selectOption('2');
  await ana.getByLabel('Envido de Ellos').selectOption('2');
  await expect(ana.locator('.planilla-total').first()).toHaveText(ganoNos ? '2' : '0');
  await foto(ana, '22-anotador');
  await ana.getByRole('button', { name: 'Anotar' }).click();

  // Los dos ven lo anotado y el puntaje suma 4 entre mano y envido
  for (const p of [ana, beto]) await expect(p.locator('.cartel-titulo')).toContainText('mano 2');
  const nos = Number(await ana.locator('.tanteador strong').first().textContent());
  const ellos = Number(await ana.locator('.tanteador strong').last().textContent());
  expect(nos + ellos).toBe(4);
  await foto(beto, '23-anotado');

  // Siguiente mano; y cortar una mano a mitad ("no quiero") lleva al anotador
  await beto.getByRole('button', { name: 'Siguiente mano' }).click();
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);
  // Beto se va al mazo aunque no sea su turno: el anotador sugiere que la mano es de Ana
  await beto.getByRole('button', { name: 'Me voy al mazo' }).click();
  await beto.getByRole('button', { name: 'Sí, me voy al mazo' }).click();
  await expect(ana.locator('.anotador')).toContainText('(Beto se fue al mazo)');
  await expect(ana.locator('.anotador-tantos')).toBeVisible();
  await foto(ana, '24-mazo-anotador');
});

test('seis jugadores: eligen silla, se ve la mesa redonda y juegan la primera baza', async ({ browser }) => {
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'];
  const ps = await Promise.all(nombres.map(() => jugador(browser)));
  const [ana] = ps;
  await ana!.goto('/');
  await ana!.getByLabel('Tu nombre').fill('Ana');
  await ana!.locator('form .boton-principal').click();
  await ana!.getByRole('button', { name: 'Canto declarado' }).click();
  await ana!.getByRole('button', { name: 'Con flor' }).click();
  const codigo = (await ana!.locator('.codigo-grande').textContent())!.trim();
  for (let i = 1; i < 6; i++) {
    await ps[i]!.goto(`/?mesa=${codigo}`);
    await ps[i]!.getByLabel('Tu nombre').fill(nombres[i]!);
    await ps[i]!.locator('form .boton-principal').click();
    await expect(ps[i]!.locator('.asientos')).toContainText(nombres[i]!);
  }
  await expect(ana!.locator('.silla')).toHaveCount(6);
  await expect(ana!.locator('.silla-libre')).toHaveCount(0);
  await foto(ana!, '31-espera-seis');

  await ana!.getByRole('button', { name: 'Empezar' }).click();
  for (const p of ps) await expect(p.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(ana!.locator('.silla-turno')).toContainText('Ana');
  for (let i = 0; i < 6; i++) {
    expect(await tirarAlguna(ps)).toBe(true);
    await ana!.waitForTimeout(150);
  }
  await expect(ana!.locator('.baza-cartas').first().locator('.carta')).toHaveCount(6);
  await foto(ana!, '32-seis-primera-baza');
});

test('en la espera se puede cambiar de silla', async ({ browser }) => {
  const ana = await jugador(browser);
  const beto = await jugador(browser);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  await beto.goto(`/?mesa=${codigo}`);
  await beto.getByLabel('Tu nombre').fill('Beto');
  await beto.locator('form .boton-principal').click();
  // Beto quedó en la silla 2 (rival de Ana); se pasa a la 3 (compañero de Ana)
  await beto.getByRole('button', { name: 'Sentarme en el lugar 3' }).click();
  await expect(ana.locator('.silla').nth(2)).toContainText('Beto');
  await expect(ana.locator('.silla').nth(1)).toContainText('Libre');
});

test('pica-pica: después de una redonda, cada uno juega contra el de enfrente', async ({ browser }) => {
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede'];
  const ps = await Promise.all(nombres.map(() => jugador(browser)));
  const ana = ps[0]!;
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  await ana.getByRole('button', { name: 'Canto declarado' }).click();
  // Con menos de 6 sentados no aparece el pica-pica
  await expect(ana.getByText('Pica-pica', { exact: true })).toHaveCount(0);
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  for (let i = 1; i < 6; i++) {
    await ps[i]!.goto(`/?mesa=${codigo}`);
    await ps[i]!.getByLabel('Tu nombre').fill(nombres[i]!);
    await ps[i]!.locator('form .boton-principal').click();
    await expect(ps[i]!.locator('.asientos')).toContainText(nombres[i]!);
  }
  const tele = await browser.newContext({ viewport: { width: 1280, height: 720 } }).then((c) => c.newPage());
  await tele.goto(`/?mesa=${codigo}&pantalla=1`);
  // Con 6 sentados aparece; todos lo ven
  await ana.getByLabel(/Desde las/).selectOption('0');
  await expect(ps[3]!.getByLabel(/Desde las/)).toHaveValue('0');
  await foto(ps[3]!, '40-espera-pica');
  await ana.getByRole('button', { name: 'Empezar' }).click();

  // Mano redonda: Ana es mano y se va al mazo
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(ana.locator('.aviso-pica')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Me voy al mazo' }).click();
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();

  // Pica-pica: tres duelos de enfrentados
  for (const p of ps) await expect(p.locator('.aviso-pica')).toBeVisible();
  await expect(ana.locator('.aviso-pica-titulo')).toHaveText('Pica-pica: vos contra Dani');
  await expect(ps[1]!.locator('.aviso-pica-titulo')).toHaveText('Pica-pica: vos contra Eli');
  await expect(tele.locator('.duelo')).toHaveCount(3);
  await foto(ana, '41-pica-celu');

  // Se juegan los tres duelos hasta el final
  for (let i = 0; i < 40; i++) {
    if (await ana.getByRole('button', { name: 'Siguiente mano' }).count()) break;
    if (!(await tirarAlguna(ps))) await ana.waitForTimeout(100);
    await ana.waitForTimeout(80);
  }
  await foto(tele, '42-pica-tele');
  await expect(ana.locator('.cartel-fin')).toContainText('Pica-pica: nosotros');
  await foto(ana, '43-pica-fin');
  await ana.getByRole('button', { name: 'Siguiente mano' }).click();
  // Vuelve una redonda
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(ana.locator('.aviso-pica')).toHaveCount(0);
});

test('los que no se sientan miran, y la configuración se ve en vivo', async ({ browser }) => {
  const [ana, beto, caro] = await Promise.all([jugador(browser), jugador(browser), jugador(browser)]);
  await ana.goto('/');
  await ana.getByLabel('Tu nombre').fill('Ana');
  await ana.locator('form .boton-principal').click();
  const codigo = (await ana.locator('.codigo-grande').textContent())!.trim();
  for (const [p, n] of [[beto, 'Beto'], [caro, 'Caro']] as const) {
    await p.goto(`/?mesa=${codigo}`);
    await p.getByLabel('Tu nombre').fill(n);
    await p.locator('form .boton-principal').click();
  }
  // Tres sentados: no se puede empezar
  await expect(ana.getByRole('button', { name: 'Para empezar: 2, 4 o 6 sentados' })).toBeDisabled();
  // Cualquiera cambia la configuración y todos ven qué cambió y quién
  await ana.getByRole('button', { name: 'Con flor' }).click();
  await expect(beto.getByRole('button', { name: 'Con flor' })).toHaveAttribute('aria-pressed', 'true');
  await beto.getByRole('button', { name: '12 y 12' }).click();
  await expect(ana.getByRole('button', { name: '12 y 12' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ana.locator('.ultimo-cambio')).toHaveText('Beto puso: 12 y 12');
  // Caro se para y queda mirando
  await caro.getByRole('button', { name: 'Pararme y mirar' }).click();
  await expect(ana.locator('.audiencia')).toContainText('Caro');
  await foto(ana, '50-espera-audiencia');
  await ana.getByRole('button', { name: 'Empezar con 2' }).click();
  await expect(ana.locator('.mi-mano .carta')).toHaveCount(3);
  await expect(caro.getByText('Estás mirando la partida.')).toBeVisible();
  await expect(caro.locator('.mi-mano .carta')).toHaveCount(0);
  await foto(caro, '51-mirando');
});
