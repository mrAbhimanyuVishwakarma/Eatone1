export const commonProductDefaults = {
  category: "Nutrition laddoos",
  genre: "Everyday snacking",
  mrp: 0,
  weight: "500 g",
  stock: 25,
  nutrition: JSON.stringify({}),
  shelf_life: "Please see the pack for the latest best-before date.",
  storage:
    "Store in a cool, dry place in an airtight container. Refrigerate after opening if advised on the pack.",
  status: "live",
  badge: "",
  pieces: "",
  highlights: "",
  images: [],
};

export const catalogProducts = [
  {
    name: "Multi-Nutrition Ladoos",
    slug: "multi-nutritional-ladoo",
    description:
      "A wholesome blend of seeds, nuts, dates and pure ghee for everyday nutrition.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 69900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 69900, mrp: 69900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 104900, mrp: 104900, pieces: "51–54 pieces" },
      { weight: "1 kg", price: 134900, mrp: 134900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/multi-nutrition-ladoo.png",
    images: [
      "/images/products/multi-nutrition-ladoo.png",
      "/images/products/multi-nutrition-ladoo-2.jpg",
    ],
    ingredients:
      "Flax seeds, pumpkin seeds, watermelon seeds, sunflower seeds, almonds, cashews, dates, pure ghee.",
    allergens:
      "Contains milk (ghee), almonds and cashews. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nHandmade in small batches\n33–35 pieces (500 g) · 51–54 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 1,
  },
  {
    name: "Multi-Nutrition Ladoos with Additional Dry Fruits",
    slug: "multi-nutrition-ladoo-additional-dry-fruits",
    description:
      "A premium blend enriched with extra dry fruits for enhanced nutrition and taste.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 79900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 79900, mrp: 79900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 119900, mrp: 119900, pieces: "51–54 pieces" },
      { weight: "1 kg", price: 154900, mrp: 154900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/pcod-multi-nutrition-ladoo.png",
    images: [
      "/images/products/pcod-multi-nutrition-ladoo.png",
      "/images/products/pcod-multi-nutrition-ladoo-2.jpg",
    ],
    ingredients:
      "Flax seeds, sesame seeds, pumpkin seeds, watermelon seeds, sunflower seeds, almonds, cashews, dates, walnuts, pistachios, makhana (fox nuts), pure ghee.",
    allergens:
      "Contains milk (ghee), almonds, cashews, walnuts, pistachios and sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nEnriched with extra dry fruits & makhana\n33–35 pieces (500 g) · 51–54 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 0,
  },
  {
    name: "Chocolate Hazelnut Sugar-Free Ladoos",
    slug: "choco-hazelnut-ladoo",
    description:
      "Rich chocolate ladoos made with premium hazelnuts and unsweetened cocoa powder.",
    category: "Nutrition laddoos",
    genre: "Gifting",
    price: 94900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 94900, mrp: 94900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 142400, mrp: 142400, pieces: "52–55 pieces" },
      { weight: "1 kg", price: 179900, mrp: 179900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/choco-hazelnut-ladoo.png",
    images: [
      "/images/products/choco-hazelnut-ladoo.png",
      "/images/products/choco-hazelnut-ladoo-2.jpg",
    ],
    ingredients:
      "Cashews, almonds, flax seeds, sunflower seeds, pumpkin seeds, watermelon seeds, walnuts, pistachios, sesame seeds, unsweetened cocoa powder, dates, hazelnuts.",
    allergens:
      "Contains cashews, almonds, walnuts, pistachios, hazelnuts and sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nMade with hazelnuts & unsweetened cocoa powder\n33–35 pieces (500 g) · 52–55 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 1,
  },
  {
    name: "Gond & Poppy Seed Ladoos",
    slug: "gond-poppy-seeds-ladoo",
    description:
      "A traditional, nutrient-rich recipe crafted for strength and nourishment.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 89900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 89900, mrp: 89900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 129900, mrp: 129900, pieces: "51–54 pieces" },
      { weight: "1 kg", price: 169900, mrp: 169900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/gond-poppy-ladoo.png",
    images: [
      "/images/products/gond-poppy-ladoo.png",
      "/images/products/gond-poppy-ladoo-2.jpg",
    ],
    ingredients:
      "Gond (edible gum), cashews, almonds, walnuts, pistachios, makhana (fox nuts), dates, sesame seeds, flax seeds, pumpkin seeds, watermelon seeds, poppy seeds (khus khus), raisins, pure ghee.",
    allergens:
      "Contains milk (ghee), cashews, almonds, walnuts, pistachios, sesame seeds and poppy seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nTraditional gond & poppy-seed recipe\n33–35 pieces (500 g) · 51–54 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 0,
  },
  {
    name: "Hair Care Aliv Seed Ladoos",
    slug: "hair-growth-ladoos",
    description:
      "Made with nutrient-rich ingredients traditionally associated with hair health and overall nourishment.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 79900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 79900, mrp: 79900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 119900, mrp: 119900, pieces: "51–54 pieces" },
      { weight: "1 kg", price: 154900, mrp: 154900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/hair-growth-ladoo.png",
    images: [
      "/images/products/hair-growth-ladoo.png",
      "/images/products/hair-growth-ladoo-2.jpg",
    ],
    ingredients:
      "Aliv seeds (garden cress seeds), flax seeds, sunflower seeds, watermelon seeds, pumpkin seeds, white sesame seeds, fenugreek seeds, dates, pure ghee, almonds, walnuts, edible gum (gond), cardamom powder, dry ginger powder.",
    allergens:
      "Contains milk (ghee), almonds, walnuts and white sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nWith aliv (garden cress) seeds & warming spices\n33–35 pieces (500 g) · 51–54 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 0,
  },
  {
    name: "Biotin Powder",
    slug: "biotin-powder",
    description:
      "A wholesome blend of premium nuts, seeds and dry fruits for daily nutrition.",
    category: "Nuts & seeds",
    genre: "Breakfast ritual",
    price: 89900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 89900, mrp: 89900 },
      { weight: "750 g", price: 134900, mrp: 134900 },
      { weight: "1 kg", price: 174900, mrp: 174900 },
    ],
    image: "/images/products/biotin-powder.png",
    images: [
      "/images/products/biotin-powder.png",
      "/images/products/biotin-powder-2.jpg",
    ],
    ingredients:
      "Pumpkin seeds, watermelon seeds, flax seeds, sunflower seeds, almonds, cashews, walnuts, pistachios, aliv (garden cress) seeds, sesame seeds, dry dates, makhana (fox nuts).",
    allergens:
      "Contains almonds, cashews, walnuts, pistachios and sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nFinely ground nut, seed & dry-fruit blend",
    featured: 0,
  },
  {
    name: "Thyroid Wellness Ladoos",
    slug: "brazil-nuts-ladoos",
    description:
      "A thoughtfully crafted blend of nutrient-rich ingredients, including Brazil nuts, for overall nourishment as part of a balanced diet. Handcrafted in small batches using premium ingredients for daily nourishment and healthy snacking.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 89900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 89900, mrp: 89900 },
      { weight: "750 g", price: 134900, mrp: 134900 },
      { weight: "1 kg", price: 169900, mrp: 169900 },
    ],
    image: "/images/products/brazil-nut-ladoo.png",
    images: [
      "/images/products/brazil-nut-ladoo.png",
      "/images/products/brazil-nut-ladoo-2.jpg",
    ],
    ingredients:
      "Brazil nuts, flax seeds, pumpkin seeds, sunflower seeds, white sesame seeds, watermelon seeds, almonds, walnuts, makhana (fox nuts), aliv (garden cress) seeds, dates, cardamom powder, dry ginger powder.",
    allergens:
      "Contains Brazil nuts, almonds, walnuts and white sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\nHandcrafted in small batches with Brazil nuts",
    featured: 0,
  },
  {
    name: "Weight-Management Granola",
    slug: "granola-for-healthy-breakfast",
    description:
      "Homemade granola, a delicious blend of wholesome oats, seeds, nuts and honey — perfect for a balanced breakfast or a satisfying snack. Enjoy it with milk, curd, yogurt or your favourite smoothie bowl!",
    category: "Granola",
    genre: "Breakfast ritual",
    price: 69900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 69900, mrp: 69900 },
      { weight: "750 g", price: 104900, mrp: 104900 },
      { weight: "1 kg", price: 134900, mrp: 134900 },
    ],
    image: "/images/products/granola.png",
    images: [
      "/images/products/granola.png",
      "/images/products/granola-2.jpg",
    ],
    ingredients:
      "Rolled oats, sunflower seeds, pumpkin seeds, watermelon seeds, flax seeds, almonds, walnuts, black raisins, honey, cinnamon powder.",
    allergens:
      "Contains oats, almonds, walnuts and honey. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added refined sugar or preservatives\nHandmade in small batches\nEnjoy with milk, curd, yogurt or smoothie bowls",
    featured: 1,
  },
  {
    name: "Wedding Glow Ladoos",
    slug: "wedding-glow-ladoos",
    description:
      "A nourishing blend of traditional seeds, nuts and wholesome ingredients.",
    category: "Nutrition laddoos",
    genre: "Gifting",
    price: 89900,
    weight: "500 g",
    variants: [
      { weight: "500 g", price: 89900, mrp: 89900, pieces: "33–35 pieces" },
      { weight: "750 g", price: 134900, mrp: 134900, pieces: "51–54 pieces" },
      { weight: "1 kg", price: 169900, mrp: 169900, pieces: "66–70 pieces" },
    ],
    image: "/images/products/wedding-glow-ladoo.png",
    images: [
      "/images/products/wedding-glow-ladoo.png",
      "/images/products/wedding-glow-ladoo-2.jpg",
    ],
    ingredients:
      "Aliv seeds, flax seeds, black sesame seeds, pumpkin seeds, watermelon seeds, sunflower seeds, fenugreek seeds, makhana (fox nuts), almonds, walnuts, dates, cardamom powder, ginger powder.",
    allergens:
      "Contains almonds, walnuts and black sesame seeds. Please ask EatOne about possible cross-contamination before ordering.",
    benefits:
      "No added sugar or jaggery\nNo preservatives\n33–35 pieces (500 g) · 51–54 pieces (750 g) · 66–70 pieces (1 kg)",
    featured: 0,
  },
];

export const archivedSlugs = ["flax-pumpkin-sesame-ladoo"];

export const catalogGalleryBySlug = new Map(
  catalogProducts.map((item) => [item.slug, item.images || [item.image]]),
);
