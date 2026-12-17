// Shared by the app shell and all screens. Section colors live in sections.js.
export const colors = {
  background: '#F8F9F4',
  primary: '#143E34',
  onPrimary: '#FFFFFF',
  text: '#293631',
  divider: '#DFE4DA',
  muted: '#E8EDE5',
  mutedText: '#355347',
  warning: '#FFEBD7',
  warningText: '#623315',
};

export const layout = {
  pageInset: 20,
  cardRadius: 28,
  gap: 16,
  largeGap: 24,
};

export const typography = {
  heading: { color: colors.primary, fontWeight: '800', fontSize: 32, letterSpacing: -1.3 },
  note: { color: colors.text, textAlign: 'center', fontSize: 17, lineHeight: 25 },
};
