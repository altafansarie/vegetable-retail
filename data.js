// Ansari Vegetable's — Product Catalog (INR ₹), Categories, Content Library & Partner Data

const CONTENT_LIBRARY_PHOTOS = [
  { src: "./content/images/hero-produce.jpg", caption: "Morning Harvest Bowl" },
  { src: "./content/images/sale-crate.jpg", caption: "Cedar Harvest Crate" },
  { src: "./content/images/tomatoes.jpg", caption: "Vine Tomatoes" },
  { src: "./content/images/carrots.jpg", caption: "Rainbow Carrots" },
  { src: "./content/images/kale.jpg", caption: "Tuscan Kale & Spinach" },
  { src: "./content/images/broccoli.jpg", caption: "Broccoli Crowns" },
  { src: "./content/images/avocado.jpg", caption: "Hass Avocados" },
  { src: "./content/images/bell-peppers.jpg", caption: "Tri-Color Peppers" },
  { src: "./content/images/mushrooms.jpg", caption: "Oyster & Cremini" },
  { src: "./content/images/herbs-garlic.jpg", caption: "Herbs & Garlic" },
  { src: "./content/images/potatoes-onions.jpg", caption: "Fingerlings & Onions" },
  { src: "./content/images/cucumbers.jpg", caption: "Cucumbers & Zucchini" }
];

const CATEGORY_META = [
  { id: "all", label: "All Produce", photo: "./content/images/hero-produce.jpg", tagline: "Full morning harvest" },
  { id: "sale", label: "On Sale", photo: "./content/images/sale-crate.jpg", tagline: "Up to 31% off" },
  { id: "leafy", label: "Leafy Greens", photo: "./content/images/kale.jpg", tagline: "Crisp & hydro-cooled" },
  { id: "roots", label: "Roots & Tubers", photo: "./content/images/carrots.jpg", tagline: "Soil-grown sweetness" },
  { id: "nightshades", label: "Vine & Fruit Veg", photo: "./content/images/tomatoes.jpg", tagline: "Sun-ripened daily" },
  { id: "herbs", label: "Herbs & Aromatics", photo: "./content/images/herbs-garlic.jpg", tagline: "Fresh cut bundles" },
  { id: "mushrooms", label: "Mushrooms", photo: "./content/images/mushrooms.jpg", tagline: "Small-batch fungi" },
  { id: "crates", label: "Harvest Crates", photo: "./content/images/sale-crate.jpg", tagline: "Family value boxes" }
];

const DEFAULT_PRODUCTS = [
  {
    id: "v-tomatoes",
    name: "Heirloom Vine Tomatoes",
    category: "nightshades",
    farm: "Solstice Valley Farm",
    origin: "Nashik Highlands",
    price: 45,
    originalPrice: 65,
    unit: "500g",
    weightOptions: [
      { label: "500g", mult: 1 },
      { label: "1kg", mult: 1.9 },
      { label: "3kg Box", mult: 5.2 }
    ],
    badge: "Picked Today",
    organic: true,
    onSale: true,
    rating: 4.9,
    reviews: 128,
    freshness: "Harvested 6 hrs ago",
    calories: "18 kcal / 100g",
    shelfLife: "5–7 days cool",
    description:
      "Sun-ripened red, amber, and burgundy heirloom tomatoes still attached to aromatic vines. Balanced sweetness with low acidity—ideal for salads, sabzi, or rustic sauces.",
    photos: [
      { src: "./content/images/tomatoes.jpg", caption: "Vine-ripened cluster" },
      { src: "./content/images/sale-crate.jpg", caption: "Packed in harvest crate" },
      { src: "./content/images/hero-produce.jpg", caption: "Morning kitchen table" }
    ]
  },
  {
    id: "v-carrots",
    name: "Organic Rainbow Carrots",
    category: "roots",
    farm: "Meadowbrook Organic",
    origin: "Ooty Terrace",
    price: 55,
    originalPrice: 75,
    unit: "500g",
    weightOptions: [
      { label: "500g", mult: 1 },
      { label: "1kg", mult: 1.9 },
      { label: "2.5kg Sack", mult: 4.4 }
    ],
    badge: "Farm Direct",
    organic: true,
    onSale: true,
    rating: 4.8,
    reviews: 94,
    freshness: "Harvested this morning",
    calories: "41 kcal / 100g",
    shelfLife: "10–14 days chilled",
    description:
      "Crisp orange, purple, and golden heirloom carrots tied with their feathery greens. Soil-grown for earthy sweetness and a clean snap.",
    photos: [
      { src: "./content/images/carrots.jpg", caption: "Bunched with twine" },
      { src: "./content/images/hero-produce.jpg", caption: "Paired with greens" },
      { src: "./content/images/potatoes-onions.jpg", caption: "Root cellar pairing" }
    ]
  },
  {
    id: "v-kale",
    name: "Tuscan Kale & Baby Spinach",
    category: "leafy",
    farm: "Northwind Greens",
    origin: "Nilgiri Hills",
    price: 60,
    originalPrice: null,
    unit: "300g",
    weightOptions: [
      { label: "300g", mult: 1 },
      { label: "600g", mult: 1.85 },
      { label: "1.5kg Pack", mult: 4.3 }
    ],
    badge: "Hydro-Cooled",
    organic: true,
    onSale: false,
    rating: 4.9,
    reviews: 152,
    freshness: "Harvested 4 hrs ago",
    calories: "35 kcal / 100g",
    shelfLife: "5–6 days chilled",
    description:
      "Dark lacinato kale leaves paired with tender baby spinach, triple-rinsed in cold spring water and packed breathable for crisp longevity.",
    photos: [
      { src: "./content/images/kale.jpg", caption: "Crisp morning leaves" },
      { src: "./content/images/hero-produce.jpg", caption: "Market bowl styling" },
      { src: "./content/images/broccoli.jpg", caption: "Green harvest duo" }
    ]
  },
  {
    id: "v-crate",
    name: "Weekly Harvest Sale Box",
    category: "crates",
    farm: "Ansari Vegetable's Co-op",
    origin: "Multi-Farm Select",
    price: 449,
    originalPrice: 649,
    unit: "5kg Crate",
    weightOptions: [
      { label: "5kg Crate", mult: 1 },
      { label: "8kg Family", mult: 1.5 },
      { label: "12kg Bulk", mult: 2.15 }
    ],
    badge: "Best Value",
    organic: true,
    onSale: true,
    rating: 5.0,
    reviews: 311,
    freshness: "Curated daily at dawn",
    calories: "Mixed seasonal",
    shelfLife: "7–10 days cool",
    description:
      "Our signature zero-plastic cedar crate filled with 10+ seasonal vegetables picked at peak ripeness: vine tomatoes, rainbow carrots, radishes, cucumbers, greens, and herbs.",
    photos: [
      { src: "./content/images/sale-crate.jpg", caption: "Full cedar harvest box" },
      { src: "./content/images/hero-produce.jpg", caption: "Unboxed assortment" },
      { src: "./content/images/tomatoes.jpg", caption: "Inside: vine tomatoes" },
      { src: "./content/images/carrots.jpg", caption: "Inside: rainbow carrots" }
    ]
  },
  {
    id: "v-broccoli",
    name: "Crown Organic Broccoli",
    category: "leafy",
    farm: "Greenridge Collective",
    origin: "Kodaikanal",
    price: 70,
    originalPrice: 95,
    unit: "500g",
    weightOptions: [
      { label: "500g", mult: 1 },
      { label: "1kg", mult: 1.85 },
      { label: "3kg Bulk", mult: 5.1 }
    ],
    badge: "Fresh Cut",
    organic: true,
    onSale: true,
    rating: 4.7,
    reviews: 76,
    freshness: "Harvested 8 hrs ago",
    calories: "34 kcal / 100g",
    shelfLife: "6–8 days chilled",
    description:
      "Tightly beaded jade-green florets with sweet, tender stems. Grown in high-altitude mist for extra crunch and rich phytonutrients.",
    photos: [
      { src: "./content/images/broccoli.jpg", caption: "Whole trimmed crowns" },
      { src: "./content/images/kale.jpg", caption: "Paired leafy greens" },
      { src: "./content/images/sale-crate.jpg", caption: "Packed in harvest crate" }
    ]
  },
  {
    id: "v-avocado",
    name: "Creamy Hass Avocados",
    category: "nightshades",
    farm: "Sunline Orchards",
    origin: "Coorg Valley",
    price: 180,
    originalPrice: null,
    unit: "2 pcs",
    weightOptions: [
      { label: "2 pcs", mult: 1 },
      { label: "4 pcs", mult: 1.85 },
      { label: "10 pcs Crate", mult: 4.2 }
    ],
    badge: "Ready to Eat",
    organic: true,
    onSale: false,
    rating: 4.9,
    reviews: 204,
    freshness: "Hand-selected ripe",
    calories: "160 kcal / 100g",
    shelfLife: "3–5 days counter",
    description:
      "Rich, buttery Hass avocados with velvety pale-green flesh and nutty undertones. Checked individually for ideal ripeness.",
    photos: [
      { src: "./content/images/avocado.jpg", caption: "Whole & halved view" },
      { src: "./content/images/hero-produce.jpg", caption: "Morning bowl pairing" },
      { src: "./content/images/cucumbers.jpg", caption: "Salad pairing" }
    ]
  },
  {
    id: "v-peppers",
    name: "Tri-Color Bell Peppers",
    category: "nightshades",
    farm: "Solstice Valley Farm",
    origin: "Pune Greenhouse",
    price: 85,
    originalPrice: 120,
    unit: "500g",
    weightOptions: [
      { label: "500g", mult: 1 },
      { label: "1kg", mult: 1.85 },
      { label: "3kg Pack", mult: 5.0 }
    ],
    badge: "Crisp & Sweet",
    organic: false,
    onSale: true,
    rating: 4.8,
    reviews: 63,
    freshness: "Picked yesterday",
    calories: "26 kcal / 100g",
    shelfLife: "8–10 days chilled",
    description:
      "Glossy thick-walled crimson, golden yellow, and emerald capsicum peppers. Naturally sweet when raw and deeply caramelized when charred.",
    photos: [
      { src: "./content/images/bell-peppers.jpg", caption: "Three-color trio" },
      { src: "./content/images/tomatoes.jpg", caption: "Nightshade pairing" },
      { src: "./content/images/sale-crate.jpg", caption: "Market box assortment" }
    ]
  },
  {
    id: "v-mushrooms",
    name: "Wild Oyster & Cremini Mix",
    category: "mushrooms",
    farm: "Canopy Fungi Studio",
    origin: "Mahabaleshwar",
    price: 130,
    originalPrice: 165,
    unit: "250g",
    weightOptions: [
      { label: "250g", mult: 1 },
      { label: "500g", mult: 1.85 },
      { label: "1kg Chef", mult: 3.4 }
    ],
    badge: "Small Batch",
    organic: true,
    onSale: true,
    rating: 4.9,
    reviews: 89,
    freshness: "Cut at dawn",
    calories: "22 kcal / 100g",
    shelfLife: "4–5 days paper bag",
    description:
      "Indoor-foraged oyster petals and earthy baby cremini mushrooms grown on oak sawdust. Clean, velvety texture with deep umami flavor.",
    photos: [
      { src: "./content/images/mushrooms.jpg", caption: "Ceramic bowl harvest" },
      { src: "./content/images/herbs-garlic.jpg", caption: "Cooking aromatics" },
      { src: "./content/images/potatoes-onions.jpg", caption: "Skillet pairing" }
    ]
  },
  {
    id: "v-herbs",
    name: "Kitchen Herbs & Garlic Bundle",
    category: "herbs",
    farm: "Quiet Acre Herbs",
    origin: "Dehradun Valley",
    price: 40,
    originalPrice: null,
    unit: "Bundle",
    weightOptions: [
      { label: "1 Bundle", mult: 1 },
      { label: "2 Bundles", mult: 1.8 },
      { label: "Chef Pack", mult: 3.5 }
    ],
    badge: "Aromatic",
    organic: true,
    onSale: false,
    rating: 4.8,
    reviews: 112,
    freshness: "Cut 3 hrs ago",
    calories: "Low calorie",
    shelfLife: "7 days damp wrap",
    description:
      "A fragrant starter kit of papery organic garlic bulbs, rosemary sprigs, sweet Genovese basil, and crisp garden scallions.",
    photos: [
      { src: "./content/images/herbs-garlic.jpg", caption: "Flat-lay bundle" },
      { src: "./content/images/mushrooms.jpg", caption: "Pairs with fungi" },
      { src: "./content/images/tomatoes.jpg", caption: "Sauce essentials" }
    ]
  },
  {
    id: "v-potatoes",
    name: "Golden Fingerlings & Red Onions",
    category: "roots",
    farm: "Meadowbrook Organic",
    origin: "Himachal Foothills",
    price: 65,
    originalPrice: 85,
    unit: "1kg",
    weightOptions: [
      { label: "1kg", mult: 1 },
      { label: "2kg", mult: 1.85 },
      { label: "5kg Sack", mult: 4.3 }
    ],
    badge: "Cellar Fresh",
    organic: true,
    onSale: true,
    rating: 4.7,
    reviews: 57,
    freshness: "Dry-cured naturally",
    calories: "77 kcal / 100g",
    shelfLife: "3 weeks cool dark",
    description:
      "Waxy thin-skinned golden fingerling potatoes matched with sharp-sweet heirloom red onions—Indian kitchen staples with elevated flavor.",
    photos: [
      { src: "./content/images/potatoes-onions.jpg", caption: "Washed & cured" },
      { src: "./content/images/carrots.jpg", caption: "Root collection" },
      { src: "./content/images/herbs-garlic.jpg", caption: "Roasting companions" }
    ]
  },
  {
    id: "v-cucumbers",
    name: "Persian Cucumbers & Zucchini",
    category: "nightshades",
    farm: "Greenridge Collective",
    origin: "Alibaug Coast",
    price: 50,
    originalPrice: null,
    unit: "500g",
    weightOptions: [
      { label: "500g", mult: 1 },
      { label: "1kg", mult: 1.8 },
      { label: "2.5kg Box", mult: 4.2 }
    ],
    badge: "Thin Skin",
    organic: true,
    onSale: false,
    rating: 4.8,
    reviews: 81,
    freshness: "Picked this morning",
    calories: "15 kcal / 100g",
    shelfLife: "6–8 days chilled",
    description:
      "Seedless, snap-crisp Persian cucumbers alongside glossy young courgettes. Zero waxing, refreshing bite straight from the farm.",
    photos: [
      { src: "./content/images/cucumbers.jpg", caption: "Diagonal studio cut" },
      { src: "./content/images/sale-crate.jpg", caption: "Inside harvest box" },
      { src: "./content/images/avocado.jpg", caption: "Green salad pairing" }
    ]
  },
  {
    id: "v-essential-box",
    name: "Daily Greens Essential Box",
    category: "crates",
    farm: "Ansari Vegetable's Co-op",
    origin: "Farm Co-op",
    price: 299,
    originalPrice: 399,
    unit: "3kg Box",
    weightOptions: [
      { label: "3kg Box", mult: 1 },
      { label: "6kg Box", mult: 1.85 }
    ],
    badge: "Weekly Deal",
    organic: true,
    onSale: true,
    rating: 4.9,
    reviews: 145,
    freshness: "Packed to order",
    calories: "Mixed greens",
    shelfLife: "6–7 days chilled",
    description:
      "A minimalist mid-week refill box packed with Tuscan kale, broccoli crowns, avocados, Persian cucumbers, and fresh aromatic herbs.",
    photos: [
      { src: "./content/images/hero-produce.jpg", caption: "Styled box contents" },
      { src: "./content/images/kale.jpg", caption: "Kale & spinach" },
      { src: "./content/images/avocado.jpg", caption: "Hass avocados" },
      { src: "./content/images/cucumbers.jpg", caption: "Crisp cucumbers" }
    ]
  }
];

const WHOLESALE_TIERS = [
  { qty: 3, label: "3 Packs (Bundle)", discount: 0.12 },
  { qty: 5, label: "5 Packs (Family)", discount: 0.18 },
  { qty: 10, label: "10 Packs (Retail/Café)", discount: 0.25 }
];
