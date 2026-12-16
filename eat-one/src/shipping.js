const SOUTH_STATES = ["andhra pradesh", "andra pradesh", "goa", "kerala", "tamil nadu", "telangana", "puducherry", "pondicherry"];
const BANGALORE_CITIES = ["bengaluru", "bangalore", "banglore", "blr"];
const NORTH_METROS = ["ahmedabad", "amdavad", "delhi", "new delhi", "kolkata", "calcutta", "mumbai", "navi mumbai", "bombay", "pune"];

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

function zoneFromPincode(pincode) {
  const pin = String(pincode || "").trim();
  if (!/^[1-9]\d{5}$/.test(pin)) return null;
  const prefix3 = Number(pin.slice(0, 3));
  if (prefix3 === 560) return "bangalore";
  if (prefix3 >= 561 && prefix3 <= 591) return "karnataka";
  if (
    prefix3 === 403 ||
    (prefix3 >= 500 && prefix3 <= 535) ||
    (prefix3 >= 600 && prefix3 <= 643) ||
    (prefix3 >= 670 && prefix3 <= 695)
  ) {
    return "south";
  }
  if ([110, 380, 400, 411, 700].includes(prefix3)) return "northMetro";
  return null;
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
  const pinZone = zoneFromPincode(address.pincode);
  if (BANGALORE_CITIES.includes(city) || pinZone === "bangalore") return "bangalore";
  if (state === "karnataka" || pinZone === "karnataka") return "karnataka";
  if (SOUTH_STATES.includes(state) || pinZone === "south") return "south";
  if (NORTH_METROS.includes(city) || state === "delhi" || pinZone === "northMetro") return "northMetro";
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
