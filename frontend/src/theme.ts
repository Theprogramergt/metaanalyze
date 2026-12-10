import {
  createDarkTheme,
  createLightTheme,
  type BrandVariants,
  type Theme,
} from '@fluentui/react-components';

const primary = '#38BDF8';

function hexToHsl(hex: string): [number, number, number] {
  const red = parseInt(hex.slice(1, 3), 16) / 255;
  const green = parseInt(hex.slice(3, 5), 16) / 255;
  const blue = parseInt(hex.slice(5, 7), 16) / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const difference = maximum - minimum;
  let hue = 0;

  if (difference > 0) {
    if (maximum === red) hue = ((green - blue) / difference) % 6;
    else if (maximum === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
  }

  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;
  const lightness = (maximum + minimum) / 2;
  const saturation =
    difference === 0 ? 0 : difference / (1 - Math.abs(2 * lightness - 1));
  return [hue, saturation, lightness];
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const offset = lightness - chroma / 2;
  const channels =
    section < 1
      ? [chroma, secondary, 0]
      : section < 2
        ? [secondary, chroma, 0]
        : section < 3
          ? [0, chroma, secondary]
          : section < 4
            ? [0, secondary, chroma]
            : section < 5
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];

  return `#${channels
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const rampSteps = [0.97, 0.93, 0.87, 0.79, 0.7, 0.61, 0.53, 0.46, 0.4, 0.35, 0.3, 0.26, 0.22, 0.19, 0.16, 0.13];
const [brandHue, brandSaturation] = hexToHsl(primary);
const brandRamp = Object.fromEntries(
  rampSteps.map((lightness, index) => [
    (index + 1) * 10,
    hslToHex(brandHue, Math.min(brandSaturation, 0.94), lightness),
  ]),
) as BrandVariants;

function withPalette(base: Theme, dark: boolean): Theme {
  return {
    ...base,
    colorNeutralBackground1: dark ? '#08111F' : '#F6FAFD',
    colorNeutralBackground2: dark ? '#102033' : '#FFFFFF',
    colorNeutralBackground3: dark ? '#060D18' : '#EAF1F6',
    colorNeutralForeground1: dark ? '#E6EDF5' : '#102033',
    colorNeutralForeground2: dark ? '#91A4BA' : '#52677D',
    colorNeutralStroke1: dark ? '#26384A' : '#C7D5E1',
    colorNeutralStroke2: dark ? '#1B2B3C' : '#DCE5EC',
    colorBrandForeground1: '#38BDF8',
    colorBrandBackground: '#38BDF8',
    fontFamilyBase: '"IBM Plex Sans", "Segoe UI Variable", system-ui, sans-serif',
  };
}

export const appThemes = {
  dark: withPalette(createDarkTheme(brandRamp), true),
  light: withPalette(createLightTheme(brandRamp), false),
};
