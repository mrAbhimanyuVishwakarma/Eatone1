const SOUTH_STATES = ["andhra pradesh", "goa", "kerala", "tamil nadu", "telangana"];
const NORTH_METROS = ["ahmedabad", "delhi", "kolkata", "mumbai", "pune"];

const RATES = {
  bangalore: { upto2500: [65, 75, 120, 160, 200], extra500: 40, over5PerKg: 55 },
  karnataka: { upto2500: [80, 115, 155, 205, 255], extra500: 50, over5PerKg: 70 },
  south: { upto2500: [105, 140, 180, 240, 280], extra500: 50, over5PerKg: 85 },
  northMetro: { upto2500: [100, 140, 210, 280, 350], extra500: 80, over5PerKg: 110 },
  north: { upto2500: [100, 140, 210, 280, 350], extra500: 80, over5PerKg: 125 },
};

function normalized(value) {
  return String(value || "").trim().toLowerCase();
}

export function productWeightGrams(weight) {
  const text = normalized(weight).replace(/,/g, "");
  const match = text.match(/([0-9]+(?:\.[0-9]+)?)\s*(kg|kgs|kilogram|kilograms|g|gm|gms|gram|grams)\b/);
  if (!match) return null;
  const amount = Number(match[1]);
  return Math.round(amount * (match[2].startsWith("k") ? 1000 : 1));
}

export function shippingZone(address = {}) {
  const city = normalized(address.city);
  const state = normalized(address.state);
  if (["bengaluru", "bangalore"].includes(city)) return "bangalore";
  if (state === "karnataka") return "karnataka";
  if (SOUTH_STATES.includes(state)) return "south";
  if (NORTH_METROS.includes(city)) return "northMetro";
  return "north";
}

export function calculateShipping(items, address) {
  let grams = 0;
  for (const item of items) {
    const unitGrams = productWeightGrams(item.weight);
    if (!unitGrams) throw new Error(`${item.name || "An item"} needs a valid pack weight before checkout.`);
    grams += unitGrams * Number(item.quantity || 0);
  }
  if (!grams) return { fee: 0, grams: 0, zone: shippingZone(address) };
  if (grams > 10000) throw new Error("Orders above 10 kg need a custom shipping quote. Please contact EatOne.");
  const zone = shippingZone(address);
  const rate = RATES[zone];
  let fee;
  if (grams <= 2500) fee = rate.upto2500[Math.max(0, Math.ceil(grams / 500) - 1)];
  else if (grams <= 5000) fee = rate.upto2500[4] + Math.ceil((grams - 2500) / 500) * rate.extra500;
  else fee = Math.ceil(grams / 1000) * rate.over5PerKg;
  return { fee: fee * 100, grams, zone };
}
