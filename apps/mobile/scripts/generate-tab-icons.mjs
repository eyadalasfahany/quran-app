// Draws the native iOS tab bar's icons (ADR 0141) from the Material Symbols fonts (Apache-2.0) into assets/images/tabs.
// Needs Playwright with Chromium, which is not a dependency of the app: NODE_PATH=$(npm root -g) node scripts/generate-tab-icons.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT = fileURLToPath(new URL('../assets/images/tabs/', import.meta.url));
const SIZE = 24;
// The AI circle's image holds its label too: the native bar draws no label there. 40 × 36 keeps every corner inside the circle.
const ASK_AI = { height: 36, width: 40 };
const ASK_AI_TEXT = { ar: 'اسأل AI', en: 'Ask AI' };
const ASK_AI_COLORS = { light: { gold: '#a07c33', ink: '#1f4d40' }, dark: { gold: '#c9a961', ink: '#f7f3ea' } };
const GLYPHS = { home: 'home', mushaf: 'menu_book', 'my-quran': 'account_circle', listen: 'headphones', menu: 'grid_view' };

const font = (name) =>
  readFileSync(require.resolve(`@expo-google-fonts/material-symbols/${name}/MaterialSymbols_${name}.ttf`)).toString('base64');
const labelFont = readFileSync(
  new URL('../assets/fonts/IBMPlexSansArabic/IBMPlexSansArabic-SemiBold.ttf', import.meta.url),
).toString('base64');
const css = `
  @font-face { font-family: Outline; src: url(data:font/ttf;base64,${font('400Regular')}) }
  @font-face { font-family: Filled; src: url(data:font/ttf;base64,${font('400Regular_Filled')}) }
  @font-face { font-family: Label; src: url(data:font/ttf;base64,${labelFont}) }
  body { margin: 0; background: transparent }
  #icon { width: ${SIZE}px; height: ${SIZE}px; font-size: ${SIZE}px; line-height: ${SIZE}px; overflow: hidden }
  #ask { width: ${ASK_AI.width}px; height: ${ASK_AI.height}px; display: flex; flex-direction: column; align-items: center; justify-content: center }
  #ask i { font: normal 20px/20px Filled }
  #ask span { font: 10px/14px Label; white-space: nowrap }`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const scale of [1, 2, 3]) {
  const page = await browser.newPage({ deviceScaleFactor: scale, viewport: { height: 60, width: 60 } });
  await page.setContent(`<style>${css}</style><div id="icon"></div>`);
  const draw = async (glyph, family, color, file) => {
    await page.evaluate(
      async ([text, fontFamily, ink]) => {
        await document.fonts.load(`24px ${fontFamily}`, text);
        const icon = document.getElementById('icon');
        icon.style.fontFamily = fontFamily;
        icon.style.color = ink;
        icon.textContent = text;
      },
      [glyph, family, color],
    );
    const suffix = scale === 1 ? '' : `@${scale}x`;
    await page.locator('#icon').screenshot({ omitBackground: true, path: `${OUT}${file}${suffix}.png` });
  };
  for (const [file, glyph] of Object.entries(GLYPHS)) {
    await draw(glyph, 'Outline', '#000', file);
    await draw(glyph, 'Filled', '#000', `${file}-filled`);
  }
  for (const [locale, text] of Object.entries(ASK_AI_TEXT)) {
    for (const [mode, { gold, ink }] of Object.entries(ASK_AI_COLORS)) {
      const dir = locale === 'ar' ? 'rtl' : 'ltr';
      await page.setContent(
        `<style>${css}</style><div id="ask" dir="${dir}"><i style="color:${gold}">auto_awesome</i><span style="color:${ink}">${text}</span></div>`,
      );
      await page.evaluate(() => document.fonts.ready);
      const width = await page.locator('#ask span').evaluate((label) => label.getBoundingClientRect().width);
      if (width > ASK_AI.width) {
        throw new Error(`«${text}» is ${width} pt wide, more than the ${ASK_AI.width} pt image.`);
      }
      const suffix = scale === 1 ? '' : `@${scale}x`;
      await page.locator('#ask').screenshot({ omitBackground: true, path: `${OUT}ask-ai-${locale}-${mode}${suffix}.png` });
    }
  }
}
await browser.close();
