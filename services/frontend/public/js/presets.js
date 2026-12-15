// Vorlagen für typische Getränke (Richtwerte, Koffein in mg pro Standardmenge).
export const DRINK_TYPES = [
  { id: 'coffee', label: 'Kaffee', ml: 200, mg: 95 },
  { id: 'espresso', label: 'Espresso', ml: 30, mg: 64 },
  { id: 'energy', label: 'Energy Drink', ml: 250, mg: 80 },
  { id: 'cola', label: 'Cola', ml: 330, mg: 32 },
  { id: 'tea', label: 'Tee', ml: 250, mg: 40 },
  { id: 'custom', label: 'Eigenes', ml: 250, mg: 0 },
];

export const typeById = (id) => DRINK_TYPES.find((t) => t.id === id) || DRINK_TYPES[DRINK_TYPES.length - 1];
