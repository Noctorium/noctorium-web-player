import type { Glow, Theme, Windows98 } from '../types';
import { NOCTORIUM_98, STANDARD_98 } from '../windows98';
import { onAccent } from '../base/contrast';
import type { ThemeColours } from '../base/more';
import { artworkColour, glow, resolvedColour } from '../base/glow';

/*
 * Every Noctorium theme, as Base's Themes.kt has them, for the hosted player, which has no Noctorium to ask.
 * The same six colours and a switch, and for the Windows ones their skin -- with 98's scheme for the two drawn as
 * 98 -- and for the Glow ones their light; a change there is a change here.
 */

const t = (name: string, title: string, family: string, background: string, panel: string, card: string, text: string, subtext: string, accent: string, light = false, skin?: string, windows98?: Windows98): Theme =>
  ({ name, title, family, background, panel, card, text, subtext, accent, light, skin, windows98, onAccent: onAccent(accent) });

/** A theme with a light laid across its page. */
const lit = (theme: Theme, light: Glow): Theme => ({ ...theme, glow: light });

export const themes: Theme[] = [
  t('NOCTORIUM_NIGHT', 'Night', 'Noctorium', '#000000', '#07050A', '#15101C', '#F8F4FF', '#CFC5DA', '#B47CFF'),
  t('NOCTORIUM_DUSK', 'Dusk', 'Noctorium', '#0D0B12', '#141019', '#1D1826', '#F3F1F8', '#C9C2D6', '#B47CFF'),
  t('NOCTORIUM_DAY', 'Day', 'Noctorium', '#FAF7FF', '#FFFFFF', '#ECE6F6', '#1A1425', '#5B5470', '#7C3AED', true),
  t('NOCTORIUM_OCEAN', 'Ocean', 'Noctorium', '#04101A', '#061622', '#0E2436', '#EAF6FF', '#A9C6DA', '#3FB6F0'),
  t('NOCTORIUM_FOREST', 'Forest', 'Noctorium', '#07110B', '#0B1810', '#14261A', '#EEF7EF', '#B0C8B5', '#5FCB7E'),
  t('NOCTORIUM_SUNSET', 'Sunset', 'Noctorium', '#160A12', '#1F0E18', '#2E1622', '#FFF1E8', '#DDB8B0', '#FF8A4C'),
  t('NOCTORIUM_AMBER', 'Amber', 'Noctorium', '#0A0700', '#100B02', '#1C1405', '#FFE2B0', '#C79A4B', '#FF9F1A'),
  t('NOCTORIUM_SAKURA', 'Sakura', 'Noctorium', '#FFF6F8', '#FFFFFF', '#FBE3EA', '#3A1E28', '#7E5765', '#C2255C', true),
  t('NOCTORIUM_PAPER', 'Paper', 'Noctorium', '#F7F3EA', '#FFFDF7', '#E9E2D2', '#2B2620', '#6B6156', '#8A4B2A', true),
  t('NOCTORIUM_CONTRAST', 'High contrast', 'Noctorium', '#000000', '#0A0A0A', '#1A1A1A', '#FFFFFF', '#E6E6E6', '#FFC800'),
  t('CRIMSON', 'Crimson', 'Crimson', '#000000', '#080203', '#170609', '#FFF1F3', '#D6B4BA', '#E0243F'),
  t('CRIMSON_SCARLET', 'Scarlet', 'Crimson', '#000000', '#110404', '#230A0B', '#FFF4F1', '#E0BBB5', '#FF3B36'),
  t('CRIMSON_GARNET', 'Garnet', 'Crimson', '#000000', '#0F0307', '#2A0B15', '#FAEAEE', '#CFA7B1', '#C81E45'),
  t('CATPPUCCIN_LATTE', 'Latte', 'Catppuccin', '#EFF1F5', '#E6E9EF', '#CCD0DA', '#4C4F69', '#6C6F85', '#8839EF', true),
  t('CATPPUCCIN_FRAPPE', 'Frappé', 'Catppuccin', '#303446', '#292C3C', '#414559', '#C6D0F5', '#A5ADCE', '#CA9EE6'),
  t('CATPPUCCIN_MACCHIATO', 'Macchiato', 'Catppuccin', '#24273A', '#1E2030', '#363A4F', '#CAD3F5', '#A5ADCB', '#C6A0F6'),
  t('CATPPUCCIN_MOCHA', 'Mocha', 'Catppuccin', '#1E1E2E', '#181825', '#313244', '#CDD6F4', '#A6ADC8', '#CBA6F7'),
  t('NORD', 'Nord', 'Nord', '#2E3440', '#3B4252', '#434C5E', '#ECEFF4', '#D8DEE9', '#88C0D0'),
  t('DRACULA', 'Dracula', 'Dracula', '#282A36', '#21222C', '#44475A', '#F8F8F2', '#BFBFBF', '#BD93F9'),
  t('GRUVBOX', 'Gruvbox', 'Gruvbox', '#282828', '#1D2021', '#3C3836', '#EBDBB2', '#A89984', '#FE8019'),
  t('ROSE_PINE', 'Rosé Pine', 'Rosé Pine', '#191724', '#1F1D2E', '#26233A', '#E0DEF4', '#908CAA', '#C4A7E7'),
  t('TOKYO_NIGHT', 'Tokyo Night', 'Tokyo Night', '#1A1B26', '#16161E', '#24283B', '#C0CAF5', '#A9B1D6', '#7AA2F7'),
  t('EVERFOREST_DARK', 'Everforest Dark', 'Everforest', '#2D353B', '#232A2E', '#3D484D', '#D3C6AA', '#9DA9A0', '#E69875'),
  t('EVERFOREST_LIGHT', 'Everforest Light', 'Everforest', '#FDF6E3', '#EFEBD4', '#E6E2CC', '#4D5960', '#5F6C74', '#5E7A13', true),
  t('KANAGAWA', 'Kanagawa', 'Kanagawa', '#1F1F28', '#16161D', '#2A2A37', '#DCD7BA', '#C8C093', '#7E9CD8'),
  t('MONOKAI', 'Monokai', 'Monokai', '#272822', '#1E1F1C', '#3E3D32', '#F8F8F2', '#B5B19F', '#A6E22E'),
  t('ONE_DARK', 'One Dark', 'One Dark', '#282C34', '#21252B', '#3A3F4B', '#BCC3CF', '#9199A8', '#61AFEF'),
  t('NIGHT_OWL', 'Night Owl', 'Night Owl', '#011627', '#01111D', '#1D3B53', '#D6DEEB', '#8FA9BF', '#82AAFF'),
  t('AYU_DARK', 'Ayu Dark', 'Ayu', '#0B0E14', '#0F131A', '#1C212B', '#E6E1CF', '#8A9199', '#E6B450'),
  t('AYU_LIGHT', 'Ayu Light', 'Ayu', '#F8F9FA', '#FFFFFF', '#EBEEF0', '#50565B', '#6E7378', '#A85400', true),
  t('SYNTHWAVE', 'Synthwave', 'Synthwave', '#262335', '#1E1B2B', '#34294F', '#F4EEFF', '#B6A9D6', '#FF7EDB'),
  t('SOLARIZED_DARK', 'Solarized Dark', 'Solarized', '#002B36', '#073642', '#0D3D49', '#EEE8D5', '#93A1A1', '#268BD2'),
  t('SOLARIZED_LIGHT', 'Solarized Light', 'Solarized', '#FDF6E3', '#EEE8D5', '#E7E0C9', '#073642', '#586E75', '#268BD2', true),
  // Near-black pages lit by a soft light: Afterglow's in the playing cover's colour, red until there is one, Cinder's
  // that red held still, Velvet's plum and Smoke's grey across the top. White is the accent of three of them.
  lit(t('AFTERGLOW', 'Afterglow', 'Glow', '#0B0A0A', '#121111', '#1A1A1A', '#F6F2F1', '#A8A2A0', '#FFF7F4'), glow('#C41E0C', 'ARTWORK', 0.34, true)),
  lit(t('CINDER', 'Cinder', 'Glow', '#0B0A0A', '#121111', '#1A1A1A', '#F6F2F1', '#A8A2A0', '#D93826'), glow('#C41E0C', 'ARTWORK', 0.28)),
  lit(t('VELVET', 'Velvet', 'Glow', '#0A0A0A', '#0F0F0F', '#141414', '#F7F7F7', '#A7A7A7', '#FFFFFF'), glow('#7A2450', 'TOP', 0.2)),
  lit(t('SMOKE', 'Smoke', 'Glow', '#0A0A0A', '#0F0F0F', '#141414', '#F7F7F7', '#A7A7A7', '#FFFFFF'), glow('#8C8C8C', 'TOP', 0.1)),
  lit(t('AURORA', 'Aurora', 'Glow', '#080B0B', '#0E1212', '#151A1A', '#F2F7F6', '#A3ADAB', '#5FE0B7'), glow('#1E7A63', 'TOP', 0.2)),
  lit(t('EMBER', 'Ember', 'Glow', '#0B0908', '#120F0D', '#1B1613', '#F7F2EE', '#ADA39C', '#FF9A52'), glow('#B4480A', 'ARTWORK', 0.24)),
  lit(t('LAGOON', 'Lagoon', 'Glow', '#070A0C', '#0D1114', '#141A1F', '#F1F6F9', '#A1ABB3', '#57C7E8'), glow('#17607A', 'TOP', 0.22)),
  lit(t('NEBULA', 'Nebula', 'Glow', '#0A080D', '#110E16', '#19151F', '#F5F1FA', '#A9A1B5', '#D29BFF'), glow('#6A32A8', 'ARTWORK', 0.3)),
  t('WINDOWS_98', '98', 'Windows', '#C0C0C0', '#B4B4B4', '#FFFFFF', '#000000', '#3A3A3A', '#000080', true, 'WINDOWS_98', STANDARD_98),
  t('WINDOWS_98_NOCTORIUM', 'Noctorium 98', 'Windows', '#231B2E', '#1B1524', '#0B0810', '#F8F4FF', '#CFC5DA', '#B47CFF', false, 'WINDOWS_98', NOCTORIUM_98),
  t('WINDOWS_XP', 'XP', 'Windows', '#ECE9D8', '#D6DFF7', '#FFFFFF', '#000000', '#4D4D4D', '#245EDC', true, 'WINDOWS_XP'),
];

/** Base's AccentPreset: a colour, or null for the theme's own and for the artwork's. */
export const accents: Record<string, string | null> = {
  THEME: null,
  VIOLET: '#B47CFF',
  MAGENTA: '#FF6EC7',
  EMBER: '#FF9757',
  AZURE: '#5AB2FF',
  MINT: '#5FE3B0',
  ARTWORK: null,
};

/** The listener's own colours as a theme. */
export const customTheme = (c: ThemeColours): Theme => t('CUSTOM', 'Custom', 'Yours', c.background, c.panel, c.card, c.text, c.subtext, c.accent, c.light);

/**
 * The theme in force, as Noctorium tells it to the page: with the chosen accent in it -- for "Match the artwork",
 * [artwork], the playing cover's colour as artworkColour finds it, while it has one -- the colour of writing on that
 * accent, and the theme's light, if it has one, in the colour it takes from the cover.
 */
export function colours(theme: string, accent: string, artwork?: string, custom?: ThemeColours): Theme {
  const base = theme === 'CUSTOM' && custom ? customTheme(custom) : themes.find((x) => x.name === theme) ?? themes[0];
  const chosen = (accent === 'ARTWORK' ? artwork : accents[accent]) ?? base.accent;
  return {
    ...base,
    accent: chosen,
    onAccent: onAccent(chosen),
    glow: base.glow && { ...base.glow, colour: resolvedColour(base.glow, artwork) },
  };
}

/** Whether anything is drawn in the cover's colour: the artwork's accent, or a light that follows the artwork. */
export function wantsArtwork(theme: string, accent: string): boolean {
  return accent === 'ARTWORK' || !!themes.find((x) => x.name === theme)?.glow?.followsArtwork;
}

/**
 * The colour the cover at [url] is known by, as every Noctorium finds it -- see artworkColour -- or undefined for a
 * cover with no colour in it, or one that could not be read. Every cover the services serve allows a page to read it,
 * so a small copy is drawn, a hundred and twenty-eight pixels across, and its pixels counted.
 */
export function coverColour(url: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onerror = () => resolve(undefined);
    image.onload = () => {
      try {
        const width = 128;
        const height = Math.max(1, Math.round((width * image.naturalHeight) / (image.naturalWidth || width)));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return resolve(undefined);
        context.drawImage(image, 0, 0, width, height);
        resolve(artworkColour(context.getImageData(0, 0, width, height).data, width, height));
      } catch {
        resolve(undefined);
      }
    };
    image.src = url;
  });
}
