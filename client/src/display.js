// A preference changes search order, never the nutrients on a saved entry.
export function displayOptions(value) {
  return {
    theme: ['light', 'dark'].includes(value?.theme) ? value.theme : 'system',
    preparation: ['raw', 'cooked', 'last'].includes(value?.preparation) ? value.preparation : 'all',
  };
}
