/** Base canvas / design resolution. */
export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;

/** Seed types (buyable in Terminal). */
export type SeedId = "neon" | "cyber";

/** Products harvested from crops (sellable). */
export type ProductId =
  | "apple"
  | "grape"
  | "strawberries"
  | "xmas_boots"
  | "tree"
  | "candy_cane";

export type ItemId = `seed:${SeedId}` | `product:${ProductId}`;

export type PlotState = "empty" | "growing" | "ready";

export interface ProductDefinition {
  readonly id: ProductId;
  readonly label: string;
  readonly sellPrice: number;
  readonly seedId: SeedId;
}

export interface SeedDefinition {
  readonly id: SeedId;
  readonly label: string;
  readonly seedCost: number;
  readonly drops: readonly ProductId[];
}

/** Canonical source of truth: products. */
export const PRODUCT_DEFINITIONS: Readonly<Record<ProductId, ProductDefinition>> = {
  apple: { id: "apple", label: "Apple", sellPrice: 1, seedId: "neon" },
  grape: { id: "grape", label: "Grape", sellPrice: 2, seedId: "neon" },
  strawberries: { id: "strawberries", label: "Strawberries", sellPrice: 5, seedId: "neon" },
  xmas_boots: { id: "xmas_boots", label: "Xmas Boots", sellPrice: 7, seedId: "cyber" },
  tree: { id: "tree", label: "Tree", sellPrice: 15, seedId: "cyber" },
  candy_cane: { id: "candy_cane", label: "Candy Cane", sellPrice: 25, seedId: "cyber" },
};

/** Canonical source of truth: seeds. */
export const SEED_DEFINITIONS: Readonly<Record<SeedId, SeedDefinition>> = {
  neon: {
    id: "neon",
    label: "Neon Seed",
    seedCost: 1,
    drops: ["apple", "grape", "strawberries"],
  },
  cyber: {
    id: "cyber",
    label: "Cyber Seed",
    seedCost: 10,
    drops: ["xmas_boots", "tree", "candy_cane"],
  },
};

export const SEED_IDS = Object.keys(SEED_DEFINITIONS) as SeedId[];
export const PRODUCT_IDS = Object.keys(PRODUCT_DEFINITIONS) as ProductId[];

/** Initial state V2 (business rules). */
export const STARTING_MONEY = 10;
export const STARTING_ENERGY = 100;
export const MAX_ENERGY = 100;
export const ENERGY_PER_STEP = 0.15; // legacy (T3 movement); T9 uses time drain
export const ENERGY_DRAIN_PER_TICK = 0.10;
export const ENERGY_DRAIN_INTERVAL_MS = 1000;
export const ZERO_MONEY_RESCUE_AMOUNT = 1;
export const STARTING_SEEDS: Readonly<Record<SeedId, number>> = {
  neon: 10,
  cyber: 0,
};

export const GAME_STATE_VERSION = 2;
export const DEFAULT_PLOT_COUNT = 6;
export const GRID_COLS = 180;
export const GRID_ROWS = 180;

export interface PlotCoord {
  readonly col: number;
  readonly row: number;
}

export interface Plot {
  readonly id: string;
  readonly state: PlotState;
  readonly cropId: SeedId | null;
  /** Growth stage: 0 = just planted, 1 = intermediate, 2 = ready. */
  readonly stage: 0 | 1 | 2;
  /** Whether the plot was watered during the current day. */
  readonly watered: boolean;
}

export interface Inventory {
  readonly items: Readonly<Partial<Record<ItemId, number>>>;
}

export interface EconomyState {
  readonly money: number;
}

export interface EnergyState {
  readonly current: number;
  readonly max: number;
}

export interface GameState {
  readonly version: number;
  readonly day: number;
  readonly economy: EconomyState;
  readonly energy: EnergyState;
  readonly inventory: Inventory;
  readonly plots: readonly Plot[];
  /** Last tick timestamp (ms since epoch) for UI/clock reconciliation. */
  readonly lastTickMs: number;
}

export type EnergyStatus = "green" | "yellow" | "red";

export function getEnergyStatus(energy: EnergyState): EnergyStatus {
  if (energy.current > 60) return "green";
  if (energy.current > 20) return "yellow";
  return "red";
}

export function seedItemId(seedId: SeedId): ItemId {
  return `seed:${seedId}`;
}

export function productItemId(productId: ProductId): ItemId {
  return `product:${productId}`;
}

export function isSeedId(value: unknown): value is SeedId {
  return typeof value === "string" && Object.hasOwn(SEED_DEFINITIONS, value);
}

export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" && Object.hasOwn(PRODUCT_DEFINITIONS, value);
}

export function getSeedDefinition(seedId: SeedId): SeedDefinition {
  return SEED_DEFINITIONS[seedId];
}

export function getProductDefinition(productId: ProductId): ProductDefinition {
  return PRODUCT_DEFINITIONS[productId];
}
