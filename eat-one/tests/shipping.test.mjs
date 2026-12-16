import test from "node:test";
import assert from "node:assert/strict";
import { calculateShipping, productWeightGrams } from "../src/shipping.js";

const item = (weight, quantity = 1) => ({ name: "Snack", weight, quantity });

test("parses product pack weights", () => {
  assert.equal(productWeightGrams("250 g"), 250);
  assert.equal(productWeightGrams("1.5 kg"), 1500);
});

test("uses every supplied Bangalore shipping tier", () => {
  const address = { city: "Bengaluru", state: "Karnataka" };
  assert.equal(calculateShipping([item("500 g")], address).fee, 6500);
  assert.equal(calculateShipping([item("1 kg")], address).fee, 7500);
  assert.equal(calculateShipping([item("1.5 kg")], address).fee, 12000);
  assert.equal(calculateShipping([item("2 kg")], address).fee, 16000);
  assert.equal(calculateShipping([item("2.5 kg")], address).fee, 20000);
  assert.equal(calculateShipping([item("3 kg")], address).fee, 24000);
  assert.equal(calculateShipping([item("6 kg")], address).fee, 33000);
});

test("uses destination-specific rates and rejects more than 10 kg", () => {
  assert.equal(calculateShipping([item("500 g")], { city: "Mysuru", state: "Karnataka" }).fee, 8000);
  assert.equal(calculateShipping([item("500 g")], { city: "Kochi", state: "Kerala" }).fee, 10500);
  assert.equal(calculateShipping([item("6 kg")], { city: "Mumbai", state: "Maharashtra" }).fee, 66000);
  assert.equal(calculateShipping([item("6 kg")], { city: "Jaipur", state: "Rajasthan" }).fee, 75000);
  assert.throws(() => calculateShipping([item("10.5 kg")], { city: "Delhi", state: "Delhi" }), /above 10 kg/);
});

test("calculates by total quantity weight and resolves zones via PIN code & city aliases", () => {
  // 2 x 500 g + 1 x 750 g = 1750 g (1.5 kg - 2 kg tier)
  const multi = [item("500 g", 2), item("750 g", 1)];
  assert.equal(calculateShipping(multi, { city: "Whitefield", state: "Karnataka", pincode: "560066" }).fee, 16000);
  assert.equal(calculateShipping(multi, { city: "Mysuru", state: "Karnataka", pincode: "570001" }).fee, 20500);
  assert.equal(calculateShipping(multi, { city: "Hyderabad", state: "Telangana", pincode: "500001" }).fee, 24000);
  assert.equal(calculateShipping(multi, { city: "New Delhi", state: "Delhi", pincode: "110001" }).fee, 28000);

  // 5 kg vs >5 kg boundary per Excel rate card
  assert.equal(calculateShipping([item("500 g", 10)], { city: "Bengaluru", state: "Karnataka", pincode: "560001" }).fee, 40000);
  assert.equal(calculateShipping([item("500 g", 11)], { city: "Bengaluru", state: "Karnataka", pincode: "560001" }).fee, 33000);
  assert.equal(calculateShipping([item("1 kg", 6)], { city: "New Delhi", state: "Delhi", pincode: "110001" }).fee, 66000);
  assert.equal(calculateShipping([item("1 kg", 6)], { city: "Jaipur", state: "Rajasthan", pincode: "302001" }).fee, 75000);
});
