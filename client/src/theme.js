// The progress card and brand mark keep their original dark green in both modes.
export const colors = {
  background: '#F8F9F4',
  surface: '#FFFFFF',
  brand: '#143E34',
  onBrand: '#FFFFFF',
  primary: '#143E34',
  onPrimary: '#FFFFFF',
  text: '#293631',
  divider: '#DFE4DA',
  muted: '#E8EDE5',
  mutedText: '#355347',
  warning: '#FFEBD7',
  warningText: '#623315',
  danger: '#A5352E',
  field: '#FBFCFA',
  border: '#789284',
  placeholder: '#52695C',
  highlight: '#E1F1D1',
  favorite: '#925900',
  scrim: '#0A251D77',
};

const darkColors = {
  background: '#101A17',
  surface: '#192823',
  brand: colors.brand,
  onBrand: colors.onBrand,
  primary: '#B8F09F',
  onPrimary: '#113424',
  text: '#F1F6EE',
  divider: '#364B41',
  muted: '#2A3F36',
  mutedText: '#C4D8CC',
  warning: '#49351F',
  warningText: '#FFDFB1',
  danger: '#FFA59B',
  field: '#101E19',
  border: '#789788',
  placeholder: '#AEC4B7',
  highlight: '#294C33',
  favorite: '#FFD264',
  scrim: '#020A08B8',
};

export const layout = {
  pageInset: 20,
  cardRadius: 28,
  gap: 16,
  largeGap: 24,
};

function makeTheme(palette, dark) {
  return {
    colors: palette,
    dark,
    typography: {
      heading: { color: palette.primary, fontWeight: '800', fontSize: 32, letterSpacing: -1.3 },
      note: { color: palette.text, textAlign: 'center', fontSize: 17, lineHeight: 25 },
    },
  };
}

export const lightTheme = makeTheme(colors, false);
export const darkTheme = makeTheme(darkColors, true);
export const typography = lightTheme.typography;

export function resolveTheme(mode, systemMode) {
  const followSystem = mode !== 'light' && mode !== 'dark';
  return (followSystem ? systemMode : mode) === 'dark' ? darkTheme : lightTheme;
}
