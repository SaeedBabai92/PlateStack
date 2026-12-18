// Calculate meal totals from grams and nutrients per 100 g.
// Both weight and nutrition values can have two decimal places.
const scale = 100;
const referenceGrams = 100;

function hundredths(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Invalid ${name}`);
  }
  const scaled = Math.round(value * scale);
  if (!Number.isSafeInteger(scaled) || scaled / scale !== value) {
    throw new RangeError(`Invalid precision or size for ${name}`);
  }
  return scaled;
}

function portionWeight(grams) {
  if (typeof grams === 'string') {
    const text = grams.trim().replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new RangeError('Invalid weight');
    grams = Number(text);
  }
  if (grams === 0) throw new RangeError('Weight must be positive');
  return hundredths(grams, 'weight');
}

// Use the values for the food as weighed (e.g. cooked). The source supplies kcal.
export function nutritionTotal(portions) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const nutrients = Object.keys(total);

  for (const { grams, per100g } of portions) {
    const weight = portionWeight(grams);
    for (const name of nutrients) {
      const value = per100g?.[name];
      if (name !== 'kcal' && value > referenceGrams) {
        throw new RangeError(`Invalid ${name} per 100 g`);
      }
      total[name] += weight * hundredths(value, name);
      if (!Number.isSafeInteger(total[name])) throw new RangeError('Total is too large');
    }
  }

  // Convert back only after adding every portion to avoid rounding each one.
  const divisor = scale * scale * referenceGrams;
  for (const name of nutrients) total[name] /= divisor;
  return total;
}
