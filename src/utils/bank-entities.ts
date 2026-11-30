export const CONFIGURED_ENTITIES = [
  "Banco Pichincha",
  "Banco Guayaquil",
  "Banco del Pacífico",
  "PayPal",
  "PayPhone",
] as const;

export type ConfiguredEntity = (typeof CONFIGURED_ENTITIES)[number];
