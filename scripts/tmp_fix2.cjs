const fs = require('fs');
const p = 'src/scenes/GameScene.ts';
let s = fs.readFileSync(p, 'utf8');

const old = `  private sellSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    const res = sellProduct(this.state, this.selectedProduct, 1);
    if (!res.ok) { this.setFeedback(\`Cannot sell: \${res.error}.\`); soundManager.play("blocked"); return; }
    this.commitState(res.state);
    soundManager.play("sell_product");
    this.setFeedback(\`Sold \${PRODUCT_DEFINITIONS[this.selectedProduct].label} for $\${PRODUCT_DEFINITIONS[this.selectedProduct].sellPrice}.\`);
    this.renderAll();
  }

  private sellAllSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    const res = sellProduct(this.state, this.selectedProduct, count);
    if (!res.ok) { this.setFeedback(\`Cannot sell: \${res.error}.\`); soundManager.play("blocked"); return; }
    this.commitState(res.state);
    soundManager.play("sell_product");
    this.setFeedback(\`Sold \${count}x \${PRODUCT_DEFINITIONS[this.selectedProduct].label}.\`);
    this.renderAll();
  }`;

const neu = `  private sellSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    const res = sellProduct(this.state, this.selectedProduct);
    if (!res.ok) { this.setFeedback("Cannot sell: " + res.error + "."); soundManager.play("blocked"); return; }
    this.commitState(res.state);
    soundManager.play("sell_product");
    this.setFeedback("Sold " + PRODUCT_DEFINITIONS[this.selectedProduct].label + " for $" + PRODUCT_DEFINITIONS[this.selectedProduct].sellPrice + ".");
    this.renderAll();
  }

  private sellAllSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    let next = this.state;
    let sold = 0;
    for (let i = 0; i < count; i++) {
      const res = sellProduct(next, this.selectedProduct);
      if (!res.ok) break;
      next = res.state;
      sold++;
    }
    if (sold === 0) { this.setFeedback("Cannot sell."); soundManager.play("blocked"); return; }
    this.commitState(next);
    soundManager.play("sell_product");
    this.setFeedback("Sold " + sold + "x " + PRODUCT_DEFINITIONS[this.selectedProduct].label + ".");
    this.renderAll();
  }`;

if (!s.includes(old)) { console.log('NOT FOUND'); process.exit(2); }
s = s.replace(old, neu);

const old2 = `  private buySeedAction(seed: SeedId): void {
    const res = buySeed(this.state, seed, 1);
    if (!res.ok) {
      this.setFeedback(res.error === "insufficient_funds" ? "Not enough money." : \`Cannot buy: \${res.error}.\`);
      soundManager.play("blocked");
      return;
    }
    this.commitState(res.state);
    soundManager.play("buy_seed");
    this.setFeedback(\`Bought 1 \${SEED_DEFINITIONS[seed].label} seed.\`);
  }`;
const neu2 = `  private buySeedAction(seed: SeedId): void {
    const res = buySeed(this.state, seed);
    if (!res.ok) {
      this.setFeedback(res.error === "insufficient_funds" ? "Not enough money." : "Cannot buy: " + res.error + ".");
      soundManager.play("blocked");
      return;
    }
    this.commitState(res.state);
    soundManager.play("buy_seed");
    this.setFeedback("Bought 1 " + SEED_DEFINITIONS[seed].label + " seed.");
  }`;
if (!s.includes(old2)) { console.log('NOT FOUND 2'); process.exit(3); }
s = s.replace(old2, neu2);

fs.writeFileSync(p, s);
console.log('ok');
