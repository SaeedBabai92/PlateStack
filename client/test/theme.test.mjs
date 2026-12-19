import test from 'node:test';
import assert from 'node:assert/strict';

import { darkTheme, lightTheme, resolveTheme } from '../src/theme.js';

test('system follows the device, with a light fallback for unsupported browsers', () => {
  assert.equal(resolveTheme('system', 'dark'), darkTheme);
  assert.equal(resolveTheme('system', 'light'), lightTheme);
  assert.equal(resolveTheme('system', null), lightTheme);
  assert.equal(resolveTheme(undefined, 'dark'), darkTheme);
});

test('manual theme overrides are independent of device changes', () => {
  assert.equal(resolveTheme('light', 'dark'), lightTheme);
  assert.equal(resolveTheme('dark', 'light'), darkTheme);
  assert.equal(resolveTheme('dark', null), darkTheme);
});

// Relative luminance of an opaque sRGB hex color.
function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const { colors, dark } of [lightTheme, darkTheme]) {
  test((dark ? 'dark' : 'light') + ' text, controls and fields retain contrast', () => {
    function contrast(ink, surface, minimum = 4.5) {
      const a = luminance(colors[ink]);
      const b = luminance(colors[surface]);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= minimum, ink + ' on ' + surface + ' has contrast ' + ratio.toFixed(2));
    }

    for (const surface of ['surface', 'background', 'muted', 'highlight']) {
      contrast('text', surface);
      contrast('primary', surface);
      contrast('mutedText', surface);
    }
    contrast('onPrimary', 'primary');
    contrast('onBrand', 'brand');
    contrast('warningText', 'warning');
    contrast('danger', 'surface');
    contrast('onPrimary', 'danger');
    contrast('placeholder', 'field');
    contrast('border', 'field', 3);
    contrast('border', 'surface', 3);
  });
}
