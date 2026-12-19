import {
  SEED_DEFINITIONS,
  PRODUCT_DEFINITIONS,
  STARTING_MONEY,
  productItemId,
  seedItemId,
  type EconomyState,
  type GameState,
  type Inventory,
  type ProductId,
  type SeedId,
} from "./types.ts";

export type EconomyError =
  | "invalid_amount"
  | "insufficient_funds"
  | "unknown_seed"
  | "unknown_product"
  | "missing_item"
  | "insufficient_item";

export interface EconomyResult {
  readonly ok: true;
  readonly state: GameState;
}

export interface EconomyFailure {
  readonly ok: false;
  readonly error: EconomyError;
}

export type EconomyOutcome = EconomyResult | EconomyFailure;

function isNonNegativeInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function createInitialEconomy(): EconomyState {
  return { money: STARTING_MONEY };
}

export function createInitialInventory(): Inventory {
  return { items: {} };
}

export function getItemCount(inventory: Inventory, itemId: string): number {
  const value = inventory.items[itemId as keyof typeof inventory.items];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function addItem(
  inventory: Inventory,
  itemId: string,
  amount: number,
): Inventory {
  if (!isPositiveInteger(amount)) {
    return inventory;
  }
  const nextCount = getItemCount(inventory, itemId) + amount;
  return { items: { ...inventory.items, [itemId]: nextCount } };
}

export function removeItem(
  inventory: Inventory,
  itemId: string,
  amount: number,
): Inventory | null {
  if (!isPositiveInteger(amount)) {
    return null;
  }
  const current = getItemCount(inventory, itemId);
  if (current < amount) {
    return null;
  }
  const nextCount = current - amount;
  const nextItems: Record<string, number> = { ...inventory.items };
  if (nextCount === 0) {
    delete nextItems[itemId];
  } else {
    nextItems[itemId] = nextCount;
  }
  return { items: nextItems };
}

export function canAfford(state: GameState, amount: number): boolean {
  return isNonNegativeInteger(amount) && state.economy.money >= amount;
}

export function spendMoney(state: GameState, amount: number): EconomyOutcome {
  if (!isNonNegativeInteger(amount)) {
    return { ok: false, error: "invalid_amount" };
  }
  if (state.economy.money < amount) {
    return { ok: false, error: "insufficient_funds" };
  }
  return {
    ok: true,
    state: {
      ...state,
      economy: { money: state.economy.money - amount },
    },
  };
}

export function earnMoney(state: GameState, amount: number): EconomyOutcome {
  if (!isNonNegativeInteger(amount)) {
    return { ok: false, error: "invalid_amount" };
  }
  return {
    ok: true,
    state: {
      ...state,
      economy: { money: state.economy.money + amount },
    },
  };
}

/** Buy one seed using the canonical seed definition price. */
export function buySeed(state: GameState, seedId: SeedId): EconomyOutcome {
  const def = SEED_DEFINITIONS[seedId];
  if (!def) {
    return { ok: false, error: "unknown_seed" };
  }
  const spent = spendMoney(state, def.seedCost);
  if (!spent.ok) {
    return spent;
  }
  return {
    ok: true,
    state: {
      ...spent.state,
      inventory: addItem(spent.state.inventory, seedItemId(seedId), 1),
    },
  };
}

/** Sell one harvested product using the canonical product definition price. */
export function sellProduct(state: GameState, productId: ProductId): EconomyOutcome {
  const def = PRODUCT_DEFINITIONS[productId];
  if (!def) {
    return { ok: false, error: "unknown_product" };
  }
  const item = productItemId(productId);
  const current = getItemCount(state.inventory, item);
  if (current <= 0) {
    return { ok: false, error: "missing_item" };
  }
  const nextInventory = removeItem(state.inventory, item, 1);
  if (nextInventory === null) {
    return { ok: false, error: "insufficient_item" };
  }
  const earned = earnMoney(
    { ...state, inventory: nextInventory },
    def.sellPrice,
  );
  return earned;
}

export function getTotalSeedCount(inventory: Inventory): number {
  let total = 0;
  for (const seedId of Object.keys(SEED_DEFINITIONS) as SeedId[]) {
    total += getItemCount(inventory, seedItemId(seedId));
  }
  return total;
}
