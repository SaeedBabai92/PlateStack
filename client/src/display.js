// A preference changes search order, never the nutrients on a saved entry.
export function displayOptions(value) {
  return {
    ...(value?.localOnly === true && { localOnly: true }),
    theme: ['light', 'dark'].includes(value?.theme) ? value.theme : 'system',
    preparation: ['raw', 'cooked', 'last'].includes(value?.preparation) ? value.preparation : 'all',
  };
}
