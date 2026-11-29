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
