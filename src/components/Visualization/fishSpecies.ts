// Older endpoints assigned Random by hashing their ID into this exact list.
const originalSpecies = [
  "clownfish", "blueTang", "yellowTang", "butterflyfish", "royalGramma",
] as const;
export const species = [
  ...originalSpecies,
  "pufferfish", "angelfish", "lionfish", "parrotfish", "firefish",
] as const;
export type Species = (typeof species)[number];

export type FishType = "random" | Species;

const speciesLabels: Record<Species, string> = {
  clownfish: "Clownfish",
  blueTang: "Blue tang",
  yellowTang: "Yellow tang",
  butterflyfish: "Butterflyfish",
  royalGramma: "Royal gramma",
  pufferfish: "Pufferfish",
  angelfish: "Angelfish",
  lionfish: "Lionfish",
  parrotfish: "Parrotfish",
  firefish: "Firefish",
};

export const fishTypeOptions: readonly { value: FishType; label: string }[] = [
  { value: "random", label: "Random" },
  ...species.map(value => ({ value, label: speciesLabels[value] })),
];

export function seedFor(id: string) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

// New endpoints remember this choice even when more species are added later.
export function assignRandomSpecies(id: string): Species {
  return species[seedFor(id) % species.length];
}

export function speciesFor(id: string, fishType: FishType = "random", randomSpecies?: Species): Species {
  if (fishType !== "random") return fishType;
  return randomSpecies ?? originalSpecies[seedFor(id) % originalSpecies.length];
}
