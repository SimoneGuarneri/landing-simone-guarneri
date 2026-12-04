import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(new URL(`../../src/content/${file}`, import.meta.url), 'utf8')) as T;
type FigureGroup = Record<string, { value: string | number; publish: boolean }>;
const figures = readJson<Record<'dorotea' | 'quattro', { headline: FigureGroup; kpis: FigureGroup }>>('figures.json');
const contacts = readJson<{ doroteaUrl: string; quattroUrl: string; casadataDemoUrl: string }>('contacts.json');
/** Published values of a brand's headline figures or KPIs, in file order, as the page shows them. */
const published = (brand: 'dorotea' | 'quattro', group: 'headline' | 'kpis') =>
  Object.values(figures[brand][group])
    .filter((f) => f.publish)
    .map((f) => String(f.value).trim());

// URLs are relative to baseURL, which already includes the base path.
const pages = [
  { lang: 'it', url: './' },
  { lang: 'en', url: './en/' },
] as const;

const sectionIds = ['top', 'what', 'work', 'building', 'skills', 'how', 'contact'];

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
  });
}

for (const { lang, url } of pages) {
  test.describe(`home (${lang})`, () => {
    test('renders every section, landmark and one h1', async ({ page }) => {
      await page.goto(url);
      await expect(page.locator('header.site-header')).toBeVisible();
      for (const id of sectionIds) await expect(page.locator(`#${id}`)).toHaveCount(1);
      await expect(page.locator('main#main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toBeVisible();
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('[data-contact-form]')).toHaveCount(1);
    });

    test('shows exactly the published figures and KPIs', async ({ page }) => {
      await page.goto(url);
      for (const brand of ['dorotea', 'quattro'] as const) {
        const card = page.locator(`[data-brand="${brand}"]`);
        const headline = (await card.locator('[data-figures] dd').allTextContents()).map((v) => v.trim());
        expect(headline).toEqual(published(brand, 'headline'));
        const kpis = published(brand, 'kpis');
        if (kpis.length === 0) {
          await expect(card.locator('[data-kpis]')).toHaveCount(0);
        } else {
          // The KPI values count up when scrolled into view: compare the target each one counts to.
          const shown = await card
            .locator('[data-kpis] dd')
            .evaluateAll((els) => els.map((el) => ((el as HTMLElement).dataset.count ?? el.textContent ?? '').trim()));
          expect(shown).toEqual(kpis);
        }
      }
      if (published('dorotea', 'headline').length > 0) {
        await page.locator('#work').scrollIntoViewIfNeeded();
        await expect(page.locator('[data-brand="dorotea"] [data-figures]')).toBeVisible();
      }
    });

    test('renders the age and year from the content files', async ({ page }) => {
      await page.goto(url);
      await expect(page.locator('[data-age]')).toHaveText(/^\d{2}$/);
      await expect(page.locator('[data-year]')).toHaveText(String(new Date().getFullYear()));
    });
  });
}

test('where I work: cards stacked below 900px, side by side from 900px', async ({ page }) => {
  await page.goto('./');
  const width = page.viewportSize()!.width;
  const dorotea = await page.locator('[data-brand="dorotea"]').boundingBox();
  const quattro = await page.locator('[data-brand="quattro"]').boundingBox();
  expect(dorotea && quattro).toBeTruthy();
  if (width < 900) {
    expect(quattro!.y).toBeGreaterThan(dorotea!.y + dorotea!.height - 1);
    expect(Math.abs(quattro!.x - dorotea!.x)).toBeLessThan(1);
  } else {
    expect(Math.abs(quattro!.y - dorotea!.y)).toBeLessThan(1);
    expect(quattro!.x).toBeGreaterThan(dorotea!.x + dorotea!.width - 1);
  }
});

// Every page, at every project viewport.
const allPages = [...pages.map((p) => p.url), './privacy/', './en/privacy/', './str-skills/', './en/str-skills/'];

for (const url of allPages) {
  test(`${url}: no horizontal overflow`, async ({ page }) => {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const { scrollWidth, clientWidth } = await horizontalOverflow(page);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
}

test.describe('320px screen', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  // Viewport is fixed here, so one project is enough.
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile-375', 'runs once'));

  for (const url of allPages) {
    test(`${url}: no horizontal overflow, header fits`, async ({ page }) => {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const { scrollWidth, clientWidth } = await horizontalOverflow(page);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      const header = await page.locator('header').first().boundingBox();
      expect(header!.x + header!.width).toBeLessThanOrEqual(320);
      const cta = page.locator('header .cta');
      if (await cta.count()) {
        const box = await cta.boundingBox();
        expect(box!.x + box!.width).toBeLessThanOrEqual(320);
      }
    });
  }
});

for (const scheme of ['light', 'dark'] as const) {
  test(`first visit with empty storage follows prefers-color-scheme: ${scheme}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, colorScheme: scheme });
    const page = await context.newPage();
    for (const url of ['./', './en/privacy/']) {
      await page.goto(url);
      expect(await page.evaluate(() => localStorage.getItem('sg-theme'))).toBeNull();
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    }
    await context.close();
  });
}

test('theme toggle flips data-theme and persists after reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  const toggle = page.locator('[data-theme-toggle]');
  await expect(toggle).toHaveAttribute('aria-label', 'Tema scuro');
  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(toggle).toHaveAttribute('aria-label', 'Tema chiaro');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('both brand cards link to their own site in a new tab', async ({ page }) => {
  await page.goto('./');
  for (const [brand, href] of [
    ['dorotea', contacts.doroteaUrl],
    ['quattro', contacts.quattroUrl],
  ]) {
    const link = page.locator(`[data-brand="${brand}"] a.visit`);
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

test('the AI tools card links to the str-skills page', async ({ page }) => {
  await page.goto('./');
  const link = page.locator('#building a[href$="/str-skills/"]');
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/str-skills\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
});

test('the Casadata row has a button to its demo, in a new tab', async ({ page }) => {
  await page.goto('./');
  // The report fragment links to the demo too: this is the button under the text.
  const link = page.locator(`#building .body a[href="${contacts.casadataDemoUrl}"]`);
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('target', '_blank');
});

test('the AI tools row shows the score panel, its report link following the switch', async ({ page }) => {
  await page.goto('./');
  const panel = page.locator('#building [data-score]');
  const open = panel.locator('[data-sc="open"]');
  // Layout height, so the reveal's motion doesn't count.
  const height = () => panel.evaluate((el) => (el as HTMLElement).offsetHeight);
  await expect(open).toHaveAttribute('href', /\/str-skills\/blob\/main\/skills\/str-market-research\/examples\/synthetic-bologna\/report\.md$/);
  await expect(open).toHaveAttribute('target', '_blank');
  const before = await height();
  await panel.getByRole('button', { name: 'Padova' }).click();
  await expect(panel.locator('[data-sc="total"]')).toHaveText('80');
  await expect(open).toHaveAttribute('href', /\/skills\/str-deal-analyzer\/examples\/synthetic-padova\/report\.md$/);
  // Padova's verdict is the longer one: the panel was already sized for it.
  expect(await height()).toBe(before);
});

test('str-skills score: the switch moves total, verdict and bars between the two examples', async ({ page }) => {
  const copy = readJson<{ strSkills: { score: { examples: Record<'bologna' | 'padova', { verdict: string }> } } }>(
    'it.json',
  ).strSkills.score.examples;
  await page.goto('./str-skills/');
  const panel = page.locator('[data-score]');
  const total = panel.locator('[data-sc="total"]');
  const bar = panel.locator('[data-bar]').first();
  await expect(total).toHaveText('31');
  await expect(panel.locator('[data-sc="verdict"]')).toHaveText(copy.bologna.verdict);
  await panel.getByRole('button', { name: 'Padova' }).click();
  await expect(panel.getByRole('button', { name: 'Padova' })).toHaveAttribute('aria-pressed', 'true');
  await expect(total).toHaveText('80');
  await expect(panel.locator('[data-sc="verdict"]')).toHaveText(copy.padova.verdict);
  expect(await bar.evaluate((el) => el.style.getPropertyValue('--v'))).toBe('1');
  await panel.getByRole('button', { name: 'Bologna' }).click();
  await expect(total).toHaveText('31');
  expect(await bar.evaluate((el) => el.style.getPropertyValue('--v'))).toBe('0');
});

test('str-skills: each skill shows a sample of its output that links to the README examples', async ({ page }) => {
  await page.goto('./str-skills/');
  const links = page.locator('.skill .sample a');
  await expect(links).toHaveCount(4);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', /\/str-skills#what-the-output-looks-like$/);
    await expect(link).toHaveAttribute('target', '_blank');
  }
});

test('a brand card shows its site note only when the copy has one', async ({ page }) => {
  const copy = readJson<{ siteNote: Record<'dorotea' | 'quattro', string> }>('it.json');
  await page.goto('./');
  for (const brand of ['dorotea', 'quattro'] as const) {
    const note = page.locator(`[data-brand="${brand}"] [data-site-note]`);
    if (copy.siteNote[brand]) await expect(note).toHaveText(copy.siteNote[brand]);
    else await expect(note).toHaveCount(0);
  }
});
