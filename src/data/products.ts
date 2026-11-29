import type { CategorySlug, Product, ProductOption, Review, Variant } from "./types"

/** Build options + variants from rows: [sku, ...optionValues, priceCents, stock]. */
function grid(names: string[], rows: (string | number)[][]): { options: ProductOption[]; variants: Variant[] } {
  const options: ProductOption[] = names.map((name) => ({ name, values: [] }))
  const variants: Variant[] = rows.map((row) => {
    const opts: Record<string, string> = {}
    names.forEach((n, i) => {
      const val = row[i + 1] as string
      opts[n] = val
      const o = options[i]
      if (!o.values.includes(val)) o.values.push(val)
    })
    return { sku: row[0] as string, options: opts, price: row[names.length + 1] as number, stock: row[names.length + 2] as number }
  })
  return { options, variants }
}

type ReviewRow = [author: string, rating: 1 | 2 | 3 | 4 | 5, title: string, body: string, date: string]

function reviews(slug: string, rows: ReviewRow[]): Review[] {
  return rows.map(([author, rating, title, body, date], i) => ({ id: `${slug}-r${i + 1}`, author, rating, title, body, date }))
}

interface Spec {
  slug: string
  name: string
  category: CategorySlug
  tagline: string
  description: string
  details: string[]
  care: string
  names: string[]
  rows: (string | number)[][]
  rating: number
  reviewCount: number
  reviews: ReviewRow[]
  tags: string[]
  compareAtPrice?: number
  featured?: boolean
  isNew?: boolean
}

function product(s: Spec): Product {
  const { options, variants } = grid(s.names, s.rows)
  return {
    slug: s.slug,
    name: s.name,
    category: s.category,
    tagline: s.tagline,
    description: s.description,
    details: s.details,
    care: s.care,
    price: Math.min(...variants.map((v) => v.price)),
    ...(s.compareAtPrice ? { compareAtPrice: s.compareAtPrice } : {}),
    options,
    variants,
    image: `/images/products/${s.slug}.webp`,
    rating: s.rating,
    reviewCount: s.reviewCount,
    reviews: reviews(s.slug, s.reviews),
    tags: s.tags,
    ...(s.featured ? { featured: true } : {}),
    ...(s.isNew ? { isNew: true } : {}),
  }
}

const specs: Spec[] = [
  // ───────────────────────── Tableware ─────────────────────────
  {
    slug: "pebble-mug",
    name: "Pebble Mug",
    category: "tableware",
    tagline: "Hand-glazed stoneware, three sizes",
    description:
      "Our best-selling mug, thrown in Portugal and dipped in a reactive glaze so no two are quite the same. The rounded base sits comfortably in two hands, and the thick walls keep coffee warm well past the second sip.",
    details: ["Stoneware with reactive glaze", "S 220 ml · M 330 ml · L 450 ml", "Dishwasher and microwave safe", "Made in Portugal"],
    care: "Dishwasher safe. Avoid sudden temperature changes, such as pouring boiling water into a cold mug.",
    names: ["Colour", "Size"],
    rows: [
      ["PEB-MUG-BLU-S", "Blue", "S", 1800, 24],
      ["PEB-MUG-BLU-M", "Blue", "M", 2000, 31],
      ["PEB-MUG-BLU-L", "Blue", "L", 2200, 0],
      ["PEB-MUG-SND-M", "Sand", "M", 2000, 12],
      ["PEB-MUG-MOS-M", "Moss", "M", 2000, 8],
    ],
    rating: 4.7,
    reviewCount: 214,
    reviews: [
      ["Hana K.", 5, "The one I always reach for", "Holds a proper amount of coffee and stays warm. The blue has flecks of green in daylight.", "2026-08-14"],
      ["Marcus T.", 5, "Feels handmade because it is", "Bought four in the medium. Each glaze pattern is slightly different, which I love. Handle fits two fingers easily.", "2026-06-02"],
      ["Elena R.", 4, "Lovely, but wish the large was back", "The medium is perfect for flat whites. I would have liked the large in blue for tea, it keeps selling out.", "2026-09-21"],
      ["Tom W.", 5, "Survived a year of daily use", "No chips, no staining, still looks new after dozens of dishwasher cycles.", "2026-03-11"],
    ],
    tags: ["mug", "coffee", "tea", "stoneware", "gift", "kitchen", "handmade", "dishwasher safe"],
    featured: true,
  },
  {
    slug: "coast-dinner-plate",
    name: "Coast Dinner Plate",
    category: "tableware",
    tagline: "A broad, matte-glazed plate with a quiet rim",
    description:
      "A generous plate with a softly raised rim that keeps sauces where they belong. The matte glaze pools slightly darker at the edge, showing the hand of the potter. Stacks neatly and goes from oven-warm to table without fuss.",
    details: ["Stoneware, matte glaze", "Dinner 27 cm · Side 21 cm", "Dishwasher, microwave and oven safe to 220°C", "Made in Portugal"],
    care: "Dishwasher safe. Matte glazes can show cutlery marks; a little bicarbonate of soda on a damp cloth lifts them.",
    names: ["Colour", "Size"],
    rows: [
      ["CST-PLT-SLT-D", "Slate", "Dinner", 3400, 40],
      ["CST-PLT-SLT-S", "Slate", "Side", 2600, 0],
      ["CST-PLT-CRM-D", "Cream", "Dinner", 3400, 26],
      ["CST-PLT-CRM-S", "Cream", "Side", 2600, 18],
    ],
    rating: 4.6,
    reviewCount: 142,
    reviews: [
      ["Priya N.", 5, "Exactly the colour in the photo", "The slate is a soft blue-grey that makes food look great. Salmon and greens look especially good on it.", "2026-05-19"],
      ["James O.", 4, "Solid and well made", "Heavier than I expected, which I like. The rim is a touch narrow for really saucy dishes.", "2026-07-03"],
      ["Sofia L.", 5, "Replaced our whole set", "Bought eight dinner plates in cream. They stack beautifully in a small cupboard.", "2026-02-27"],
      ["Daniel H.", 5, "Oven to table", "Reheated a pasta bake straight on the plate with no cracking. Cleans easily.", "2026-09-08"],
    ],
    tags: ["plate", "dinner", "stoneware", "matte", "dishwasher safe", "tableware", "hosting"],
  },
  {
    slug: "ridge-pasta-bowl",
    name: "Ridge Pasta Bowl",
    category: "tableware",
    tagline: "A wide, shallow bowl with a ribbed outer wall",
    description:
      "Wide enough for tagliatelle and deep enough for a ladle of broth. Fine ridges around the outside give your fingers somewhere to grip and catch the light across the glaze. Glazed inside and out for a smooth, easy-clean surface.",
    details: ["Stoneware, satin glaze", "22 cm diameter, 6 cm deep", "Holds 750 ml", "Dishwasher and microwave safe", "Made in Portugal"],
    care: "Dishwasher safe. Allow to cool before washing after oven use.",
    names: ["Colour"],
    rows: [
      ["RDG-BWL-SND", "Sand", 2800, 34],
      ["RDG-BWL-MOS", "Moss", 2800, 0],
      ["RDG-BWL-INK", "Ink", 2800, 15],
    ],
    rating: 4.8,
    reviewCount: 96,
    reviews: [
      ["Claire B.", 5, "My go-to for noodles", "The ridges look beautiful and the shape is perfect for ramen. Doesn't feel too heavy when full.", "2026-04-12"],
      ["Oliver S.", 5, "Great size", "Fits a proper portion of pasta without looking huge. The sand glaze is warmer in person.", "2026-06-30"],
      ["Noor A.", 4, "Wish moss was in stock", "I own the sand and wanted more in moss to mix. Quality is lovely.", "2026-10-02"],
    ],
    tags: ["bowl", "pasta", "noodles", "stoneware", "dishwasher safe", "tableware"],
  },
  {
    slug: "fluted-tumbler",
    name: "Fluted Tumbler",
    category: "tableware",
    tagline: "Heavy-based glass with a ribbed finish",
    description:
      "A short, weighty tumbler pressed in a vertical flute that catches the light and hides fingerprints. Equally at home with water at dinner or an evening negroni. Sold singly or as a set of four.",
    details: ["Pressed soda-lime glass", "300 ml capacity, 8.5 cm tall", "Dishwasher safe", "Made in Czechia"],
    care: "Dishwasher safe on a normal cycle. Hand wash if you want the ribbing to stay crystal clear for years.",
    names: ["Colour", "Size"],
    rows: [
      ["FLT-TMB-CLR-1", "Clear", "Single", 1400, 120],
      ["FLT-TMB-CLR-4", "Clear", "Set of 4", 4800, 44],
      ["FLT-TMB-SMK-1", "Smoke", "Single", 1600, 36],
      ["FLT-TMB-SMK-4", "Smoke", "Set of 4", 5600, 0],
    ],
    rating: 4.5,
    reviewCount: 187,
    reviews: [
      ["Adam F.", 5, "Perfect weight", "Feels substantial without being clunky. Ribbing is a lovely detail with a drink in it.", "2026-03-22"],
      ["Rachel M.", 4, "Beautiful, a little small", "Gorgeous glass. At 300 ml it is a bit smaller than I wanted for water, great for juice or wine.", "2026-08-05"],
      ["Ben C.", 5, "Smoke is stunning", "The smoke grey looks great on a dark tray. Bought the single to test and will order more.", "2026-09-17"],
      ["Isla P.", 5, "Excellent value for a set", "The set of four came well-wrapped and none arrived damaged.", "2026-05-29"],
    ],
    tags: ["glass", "tumbler", "water", "cocktail", "drinkware", "gift", "set"],
  },
  {
    slug: "washed-linen-napkins",
    name: "Washed Linen Napkins",
    category: "tableware",
    tagline: "Stone-washed linen that softens with every wash",
    description:
      "Cut generously at 45 cm square and stone-washed before they reach you, so they feel lived-in from the first use. The mitred corners lie flat and the weave is dense enough to be properly absorbent.",
    details: ["100% European flax linen", "45 × 45 cm", "Sold as a set of 2 or 4", "OEKO-TEX certified", "Made in Lithuania"],
    care: "Machine wash at 40°C. Tumble dry low or line dry; no need to iron.",
    names: ["Colour", "Size"],
    rows: [
      ["LIN-NAP-OAT-2", "Oat", "Set of 2", 1200, 90],
      ["LIN-NAP-OAT-4", "Oat", "Set of 4", 2200, 66],
      ["LIN-NAP-CLY-2", "Clay", "Set of 2", 1200, 58],
      ["LIN-NAP-CLY-4", "Clay", "Set of 4", 2200, 0],
      ["LIN-NAP-SGE-2", "Sage", "Set of 2", 1200, 41],
      ["LIN-NAP-SGE-4", "Sage", "Set of 4", 2200, 29],
    ],
    rating: 4.8,
    reviewCount: 261,
    reviews: [
      ["Grace D.", 5, "Soft right away", "No stiff new-linen phase at all. The oat colour goes with everything on our table.", "2026-04-04"],
      ["Henry J.", 5, "Good size", "Big enough to actually cover a lap. Washing has not shrunk them.", "2026-07-26"],
      ["Mei L.", 4, "Clay is more orange than expected", "Lovely napkins, though the clay is a warmer terracotta than the photo suggested. Still happy.", "2026-10-09"],
      ["Sam K.", 5, "Repeat purchase", "Ordered a second set after hosting. Guests asked where they were from.", "2026-01-30"],
    ],
    tags: ["napkins", "linen", "table linen", "hosting", "gift", "dinner", "set"],
  },
  {
    slug: "tidal-serving-platter",
    name: "Tidal Serving Platter",
    category: "tableware",
    tagline: "An oval platter with a gentle, wave-like lip",
    description:
      "Made for roast vegetables, a side of salmon or a long grazing spread. The shallow lip curves slightly like a wave breaking, and the glossy oyster glaze lets food take centre stage. Each is thrown and finished by hand.",
    details: ["Stoneware, gloss glaze", "Medium 38 × 24 cm · Large 46 × 29 cm", "Dishwasher, microwave and oven safe", "Made in Portugal"],
    care: "Dishwasher safe. Avoid thermal shock; let it come to room temperature before oven use.",
    names: ["Size"],
    rows: [
      ["TDL-PLT-M", "Medium", 5400, 22],
      ["TDL-PLT-L", "Large", 7200, 14],
    ],
    rating: 4.9,
    reviewCount: 38,
    reviews: [
      ["Charlotte E.", 5, "A showpiece", "We served a whole roast sea bass on the large and it looked like a restaurant. The glaze is beautifully glossy.", "2026-10-11"],
      ["Joel V.", 5, "Beautiful and practical", "The lip stops juices running off. Wide enough to carry without feeling precarious.", "2026-10-19"],
      ["Anika S.", 5, "Well packed, no flaws", "Arrived with no chips, and the oyster colour is very soft and neutral.", "2026-10-25"],
    ],
    tags: ["platter", "serving", "stoneware", "hosting", "oval", "gift", "new"],
    isNew: true,
  },
  {
    slug: "eddy-carafe",
    name: "Eddy Carafe",
    category: "tableware",
    tagline: "A mouth-blown carafe with a tumbler lid",
    description:
      "A soft-bellied carafe made for water, cold brew or a table wine. The inverted tumbler doubles as a stopper, so a glass is always at hand. Mouth-blown, so slight variations in shape are part of its character.",
    details: ["Mouth-blown borosilicate glass", "Holds 1 litre, 22 cm tall including tumbler", "Dishwasher safe", "Made in Poland"],
    care: "Dishwasher safe, top rack. For narrow-necked cleaning use a bottle brush or rice and warm water.",
    names: ["Colour"],
    rows: [
      ["EDY-CRF-CLR", "Clear", 3800, 37],
      ["EDY-CRF-SMK", "Smoke", 4200, 16],
    ],
    rating: 4.6,
    reviewCount: 64,
    reviews: [
      ["Louise G.", 5, "Beautiful on the bedside", "Water by the bed and a glass already there. Looks lovely in clear.", "2026-08-31"],
      ["Ravi P.", 4, "Elegant, slightly fiddly to clean", "Neck is narrow so use a brush. Otherwise perfect on a dinner table.", "2026-09-15"],
      ["Tess W.", 5, "Wonderful gift", "Bought as a housewarming gift and was told it lives on the kitchen island now.", "2026-10-06"],
    ],
    tags: ["carafe", "glass", "water", "jug", "bedside", "gift", "hosting", "new"],
    isNew: true,
  },

  // ───────────────────────── Kitchen ─────────────────────────
  {
    slug: "oak-chopping-board",
    name: "Oak Chopping Board",
    category: "kitchen",
    tagline: "End-grain-edged oak, oiled by hand",
    description:
      "A thick board of sustainably sourced European oak, sanded smooth and finished with food-safe oil. Heavy enough not to slide and kind to knife edges. A leather loop lets you hang it, though most people leave it out on the counter.",
    details: ["Solid European oak, FSC certified", "S 30 × 20 cm · M 40 × 28 cm · L 50 × 34 cm, all 3 cm thick", "Food-safe oil finish", "Made in Poland"],
    care: "Hand wash only and dry upright. Re-oil every few months with food-safe oil or board butter.",
    names: ["Size"],
    rows: [
      ["OAK-CHB-S", "S", 3800, 52],
      ["OAK-CHB-M", "M", 5600, 38],
      ["OAK-CHB-L", "L", 7800, 0],
    ],
    rating: 4.8,
    reviewCount: 203,
    reviews: [
      ["Nathan R.", 5, "A real chopping board", "Thick, stable, and my knives love it. The medium covers all my prep.", "2026-02-14"],
      ["Amelie T.", 5, "Looks gorgeous on the counter", "Bought it for the grain and ended up using it every day. Oiled it once, still perfect.", "2026-05-06"],
      ["Greg M.", 4, "Heavy, in a good way", "Substantial and doesn't move. It is a lot to lift when it is wet though.", "2026-07-18"],
      ["Yuki H.", 5, "Beautiful wood", "No cracks after six months in a heated kitchen. Great packaging too.", "2026-09-27"],
    ],
    tags: ["chopping board", "oak", "wood", "kitchen", "gift", "serving"],
    featured: true,
  },
  {
    slug: "enamel-milk-pan",
    name: "Enamel Milk Pan",
    category: "kitchen",
    tagline: "Steel-core enamel with a pouring lip",
    description:
      "Two sizes of the pan you will use every morning: hot chocolate, porridge, a small sauce. Enamel over steel heats quickly and evenly, and the beechwood handle stays cool. The black rim is hand-dipped.",
    details: ["Enamelled carbon steel with beechwood handle", "14 cm (1 L) · 18 cm (1.8 L)", "Suitable for gas, electric, ceramic and induction hobs", "Made in Germany"],
    care: "Hand wash. Do not use metal scourers. Avoid heating empty.",
    names: ["Colour", "Size"],
    rows: [
      ["ENM-PAN-CRM-14", "Cream", "14 cm", 5200, 27],
      ["ENM-PAN-CRM-18", "Cream", "18 cm", 6800, 19],
      ["ENM-PAN-INK-14", "Ink", "14 cm", 5200, 0],
      ["ENM-PAN-INK-18", "Ink", "18 cm", 6800, 9],
    ],
    rating: 4.7,
    reviewCount: 88,
    reviews: [
      ["Philippa D.", 5, "Perfect small pan", "Heats evenly and pours cleanly. Cream colour is lovely against a white hob.", "2026-01-25"],
      ["Andre B.", 5, "Works on induction", "Induction heats up quickly. The handle stays cool, which matters with a small pan.", "2026-04-29"],
      ["Joanna K.", 4, "Careful with the enamel", "Great pan, but I chipped a bit with a metal spoon. Use wood or silicone.", "2026-08-12"],
    ],
    tags: ["pan", "saucepan", "enamel", "milk", "induction", "kitchen", "cookware"],
  },
  {
    slug: "brass-measuring-spoons",
    name: "Brass Measuring Spoons",
    category: "kitchen",
    tagline: "Five nesting spoons on a ring",
    description:
      "Solid brass spoons stamped with their measures and held together by a stainless ring. The deep, narrow bowls fit into spice jars, and the brass develops a soft patina with use.",
    details: ["Solid brass with stainless steel ring", "Five spoons: 1/4 tsp, 1/2 tsp, 1 tsp, 1/2 tbsp, 1 tbsp", "Engraved metric and imperial measures", "Made in India"],
    care: "Hand wash and dry promptly. Polish with a soft cloth if you want to keep the shine; otherwise let it age.",
    names: ["Finish"],
    rows: [
      ["BRS-SPN-BRU", "Brushed", 2800, 63],
      ["BRS-SPN-POL", "Polished", 3200, 28],
    ],
    rating: 4.5,
    reviewCount: 74,
    reviews: [
      ["Fiona C.", 5, "Beautiful and useful", "Hang by the hob and use daily. Substantial feel and accurate measures.", "2026-03-15"],
      ["Chris L.", 4, "Great, but not dishwasher safe", "I forgot and put them through the dishwasher, which dulled the finish. Hand wash!", "2026-06-11"],
      ["Mara Z.", 5, "A lovely gift", "Gave these to my sister who bakes. She says they are better than any plastic set.", "2026-10-14"],
    ],
    tags: ["measuring spoons", "brass", "baking", "kitchen", "gift", "spices"],
  },
  {
    slug: "ceramic-utensil-crock",
    name: "Stoneware Utensil Crock",
    category: "kitchen",
    tagline: "Tall, weighty and impossible to knock over",
    description:
      "A hand-thrown crock with a wide base, sized to hold every spoon, whisk and spatula you reach for daily. The speckled matte glaze hides splashes, and a drainage-free interior makes it easy to wipe clean.",
    details: ["Stoneware, matte glaze", "14 cm diameter, 17 cm tall", "Weighs 1.1 kg", "Dishwasher safe", "Made in Portugal"],
    care: "Dishwasher safe. Wipe dry before filling with utensils to avoid water marks.",
    names: ["Colour"],
    rows: [
      ["CRK-UTN-OAT", "Oat", 2900, 45],
      ["CRK-UTN-CHR", "Charcoal", 2900, 33],
    ],
    rating: 4.7,
    reviewCount: 59,
    reviews: [
      ["Beth A.", 5, "Finally, one that holds everything", "My spatulas, wooden spoons and whisks all fit and it never tips.", "2026-05-23"],
      ["Dmitri V.", 5, "Looks great next to the hob", "The charcoal is more of a deep grey. Matte finish is lovely and easy to clean.", "2026-08-02"],
      ["Wendy S.", 4, "Heavy but stable", "Weighs a fair bit, which is the point. Would like a lid for wiping.", "2026-09-30"],
    ],
    tags: ["utensil holder", "crock", "stoneware", "kitchen", "storage", "countertop"],
  },
  {
    slug: "beechwood-spoon-set",
    name: "Beechwood Spoon Set",
    category: "kitchen",
    tagline: "Carved cooking spoons in a pale, smooth wood",
    description:
      "Carved from European beech, a hardwood that stays smooth and won't scratch non-stick or enamel. The three shapes cover stirring, serving and scraping, and each is oiled and sanded by hand.",
    details: ["Solid European beechwood", "Set of 3: 30, 32 and 35 cm, or set of 5 with spatula and slotted spoon", "Food-safe oil finish", "Made in Slovakia"],
    care: "Hand wash and dry immediately. Rub with a little food-safe oil when the wood looks dry.",
    names: ["Size"],
    rows: [
      ["BCH-SPN-3", "Set of 3", 2200, 70],
      ["BCH-SPN-5", "Set of 5", 3400, 25],
    ],
    compareAtPrice: 2800,
    rating: 4.4,
    reviewCount: 112,
    reviews: [
      ["Karen P.", 5, "Smooth and sturdy", "No splinters, no staining even after chilli. The big spoon is great for stews.", "2026-04-17"],
      ["Leo M.", 4, "Good, wish they were darker", "Lovely quality. The beech is paler than I thought but it darkens with oil.", "2026-07-09"],
      ["Sara J.", 4, "Great for non-stick", "Replaced my old plastic ones with no regrets. Comfortable handles.", "2026-10-01"],
      ["Tobias R.", 5, "Excellent value", "The set of 5 is a good price for solid hardwood.", "2026-10-29"],
    ],
    tags: ["spoon", "wooden spoons", "beech", "cooking", "utensils", "kitchen", "sale"],
  },
  {
    slug: "linen-apron",
    name: "Studio Linen Apron",
    category: "kitchen",
    tagline: "A cross-back apron with deep pockets",
    description:
      "Cut from heavy washed linen that gets softer and better with every wash. Cross-back straps spread weight off the neck, and the adjustable fit suits most sizes. Deep front pockets take a tea towel and a phone.",
    details: ["100% washed linen, 220 gsm", "One size, adjustable straps; 85 cm long", "Two front pockets", "Made in Lithuania"],
    care: "Machine wash at 40°C. Tumble dry low. Iron while damp if you like a crisp finish.",
    names: ["Colour"],
    rows: [
      ["APR-LIN-FLX", "Flax", 6800, 31],
      ["APR-LIN-CHR", "Charcoal", 6800, 22],
      ["APR-LIN-RST", "Rust", 6800, 0],
    ],
    rating: 4.6,
    reviewCount: 57,
    reviews: [
      ["Jules A.", 5, "Cross-back is the right call", "Comfortable even after three hours of baking. Pockets are properly deep.", "2026-06-14"],
      ["Helen T.", 4, "Wrinkles easily", "Which is the nature of linen. Washes well and gets softer.", "2026-08-21"],
      ["Matteo G.", 5, "Bought one for my wife", "She wears it daily and it still looks great after a month of heavy use.", "2026-09-04"],
    ],
    tags: ["apron", "linen", "cooking", "baking", "gift", "kitchen textiles"],
  },
  {
    slug: "storage-jars",
    name: "Borosilicate Storage Jars",
    category: "kitchen",
    tagline: "Clear glass jars with oak lids",
    description:
      "Airtight enough for flour, oats and coffee, and good-looking enough to leave on open shelves. The silicone seal sits inside a turned oak lid, and the wide mouth fits a scoop or a hand.",
    details: ["Borosilicate glass with oak lid and silicone seal", "0.5 L · 1 L · 1.8 L", "Glass is dishwasher safe; lid hand wash only", "Made in Germany"],
    care: "Dishwasher safe for the glass. Wipe the oak lid with a damp cloth and dry immediately.",
    names: ["Size"],
    rows: [
      ["JAR-STR-05", "0.5 L", 1800, 80],
      ["JAR-STR-10", "1 L", 2400, 61],
      ["JAR-STR-18", "1.8 L", 3200, 39],
    ],
    rating: 4.6,
    reviewCount: 130,
    reviews: [
      ["Rosa P.", 5, "Pantry transformed", "Matching jars for flour, oats and rice. The lids fit tightly.", "2026-02-09"],
      ["Henrik B.", 4, "Great, but check the lid fit", "My 1.8 L lid was slightly loose until the seal settled. Fine now.", "2026-05-31"],
      ["Alice N.", 5, "Beautiful on open shelves", "Looks like a shop display. Great for coffee beans.", "2026-08-27"],
      ["Marta S.", 5, "Solid glass", "Heavier than I expected. No complaints.", "2026-10-10"],
    ],
    tags: ["jars", "storage", "glass", "pantry", "oak", "kitchen", "organisation"],
  },

  // ───────────────────────── Living ─────────────────────────
  {
    slug: "merino-throw",
    name: "Fell Merino Throw",
    category: "living",
    tagline: "A dense herringbone throw in fine merino",
    description:
      "Woven from extra-fine merino in a herringbone twill with fringed ends. It is warm without being heavy and soft enough to wear against skin. Big enough for a sofa, small enough to take on a train.",
    details: ["100% merino wool", "130 × 180 cm", "Herringbone weave with twisted fringe", "Made in Scotland"],
    care: "Dry clean or hand wash cold with wool detergent. Dry flat. Pilling in the first weeks is normal.",
    names: ["Colour"],
    rows: [
      ["MRN-THR-OAT", "Oat", 14800, 18],
      ["MRN-THR-HTH", "Heather", 14800, 11],
      ["MRN-THR-MOS", "Moss", 14800, 0],
    ],
    rating: 4.9,
    reviewCount: 119,
    reviews: [
      ["Eleanor V.", 5, "Warm and weightless", "I wrap up in it every evening. The oat is a lovely creamy colour with no scratchiness.", "2026-10-22"],
      ["Patrick H.", 5, "Worth the price", "The weave is beautiful and it feels like real wool. Fringe is neat.", "2026-10-29"],
      ["Sunita R.", 5, "A heirloom piece", "Heavy enough to stay on shoulders. Used it at the cabin all October.", "2026-10-30"],
      ["Frank D.", 4, "Sheds a little", "Fluff in the first week, then it settled. Otherwise gorgeous.", "2026-09-12"],
    ],
    tags: ["throw", "blanket", "merino", "wool", "sofa", "gift", "cosy", "autumn"],
    featured: true,
  },
  {
    slug: "slub-linen-cushion",
    name: "Slub Linen Cushion",
    category: "living",
    tagline: "A relaxed cushion cover in textured linen",
    description:
      "Slubbed linen with a slightly uneven, tactile weave that gets softer with every wash. An envelope closure keeps the back clean, and the cover fits a standard feather or hollow-fibre insert.",
    details: ["100% linen cover", "45 × 45 cm or 50 × 50 cm", "Envelope closure, insert not included", "Made in Lithuania"],
    care: "Machine wash at 30°C. Line dry and press while damp if preferred.",
    names: ["Colour", "Size"],
    rows: [
      ["CSH-LIN-FLX-45", "Flax", "45 cm", 4800, 60],
      ["CSH-LIN-FLX-50", "Flax", "50 cm", 5600, 44],
      ["CSH-LIN-CLY-45", "Clay", "45 cm", 4800, 35],
      ["CSH-LIN-CLY-50", "Clay", "50 cm", 5600, 0],
      ["CSH-LIN-SGE-45", "Sage", "45 cm", 4800, 28],
      ["CSH-LIN-SGE-50", "Sage", "50 cm", 5600, 20],
    ],
    compareAtPrice: 5800,
    rating: 4.5,
    reviewCount: 173,
    reviews: [
      ["Imogen W.", 5, "Looks expensive", "The texture is gorgeous and the sage is a soft, grown-up green.", "2026-03-05"],
      ["Ahmed Q.", 4, "Check your insert size", "Cover is snug on a 45 cm insert, which gives a plump look. Order 50 cm insert for the 45 cm cover.", "2026-06-20"],
      ["Liv S.", 5, "Washes beautifully", "Washed twice and softer each time. No colour bleed.", "2026-08-16"],
      ["Chloe M.", 4, "Nice but wrinkles", "Linen wrinkles, as expected. I like the lived-in look.", "2026-09-29"],
    ],
    tags: ["cushion", "pillow", "linen", "sofa", "living room", "sale", "textiles"],
  },
  {
    slug: "hollow-vase",
    name: "Hollow Vase",
    category: "living",
    tagline: "A round, sculptural vase for a single stem",
    description:
      "A hollow sphere on a soft foot with a narrow neck, glazed in matte bone. It is happiest holding one or two dried or fresh stems, but is beautiful empty. Watertight, thrown and trimmed by hand.",
    details: ["Stoneware, matte glaze, watertight", "Small 18 cm tall · Large 30 cm tall", "Opening 3.5 cm", "Made in Portugal"],
    care: "Hand wash. Do not leave water standing for long periods to avoid limescale.",
    names: ["Colour", "Size"],
    rows: [
      ["HLW-VAS-BON-S", "Bone", "Small", 4200, 33],
      ["HLW-VAS-BON-L", "Bone", "Large", 7400, 17],
      ["HLW-VAS-SMK-S", "Smoke", "Small", 4200, 21],
      ["HLW-VAS-SMK-L", "Smoke", "Large", 7400, 8],
    ],
    rating: 4.7,
    reviewCount: 82,
    reviews: [
      ["Zoe H.", 5, "Looks great empty", "I have it with a single olive branch and it is striking.", "2026-05-12"],
      ["Mike E.", 5, "Beautiful finish", "Matte bone glaze is silky to the touch. Large size is a statement.", "2026-07-22"],
      ["Natalia F.", 4, "Narrow opening", "Beautiful, but only thin stems fit. Plan accordingly.", "2026-09-06"],
    ],
    tags: ["vase", "stoneware", "dried flowers", "decor", "shelf", "gift", "living room"],
  },
  {
    slug: "orchard-side-table",
    name: "Orchard Side Table",
    category: "living",
    tagline: "A small round table in solid oak",
    description:
      "A compact tabletop with three angled legs, sized for a lamp, a book and a mug next to a sofa or bed. Built from solid oak with mortise-and-tenon joints and finished with a hard-wax oil that lets the grain show.",
    details: ["Solid European oak, hard-wax oil", "Ø 42 cm, 48 cm high", "Weighs 4.8 kg", "Assembly: legs screw into the top", "Made in Poland"],
    care: "Wipe with a damp cloth. Use coasters for hot mugs. Refresh with hard-wax oil once a year.",
    names: ["Finish"],
    rows: [
      ["ORC-TBL-NAT", "Natural Oak", 22000, 14],
      ["ORC-TBL-SMK", "Smoked Oak", 24000, 7],
    ],
    rating: 4.8,
    reviewCount: 51,
    reviews: [
      ["Lena B.", 5, "Solid and stable", "Doesn't wobble, and the grain is beautiful. Assembly took two minutes.", "2026-06-08"],
      ["Colm R.", 5, "Perfect beside the sofa", "Just the right height for a lamp and a drink.", "2026-08-19"],
      ["Esther P.", 4, "Light-coloured, marks show", "Water ring from a glass without a coaster. Wax oil fixed it.", "2026-10-03"],
    ],
    tags: ["side table", "oak", "furniture", "living room", "bedroom", "solid wood"],
  },
  {
    slug: "ashby-lounge-chair",
    name: "Ashby Lounge Chair",
    category: "living",
    tagline: "A low, curved chair on a solid oak frame",
    description:
      "A generous low-slung seat with a gently curved back, upholstered in a dense woven wool blend. The frame is solid oak, joined by hand, and the seat is built on webbing with high-resilience foam so it stays supportive for years.",
    details: ["Solid oak frame, wool-blend upholstery (70% wool, 30% polyester)", "W 78 × D 80 × H 74 cm, seat height 38 cm", "Weighs 14 kg", "Made in Denmark"],
    care: "Vacuum with a soft brush attachment. Spot clean with a damp cloth; professional cleaning for stains.",
    names: ["Colour"],
    rows: [
      ["ASH-CHR-OAT", "Oat", 48000, 6],
      ["ASH-CHR-MOS", "Moss", 48000, 4],
      ["ASH-CHR-CHR", "Charcoal", 48000, 0],
    ],
    rating: 4.9,
    reviewCount: 36,
    reviews: [
      ["Georgina L.", 5, "The best chair we've bought", "Supportive and deeply comfortable. The oat fabric has a lovely texture.", "2026-09-02"],
      ["Rob K.", 5, "Beautifully made", "The joinery is excellent. Delivery was careful and it arrived fully assembled.", "2026-09-24"],
      ["Aisha M.", 5, "Reading chair sorted", "Low and cosy; I curl up in it. Moss is a rich, deep green.", "2026-10-15"],
      ["Paul D.", 4, "Low seat", "The seat is low, which is great if you're short and trickier for tall guests.", "2026-10-28"],
    ],
    tags: ["lounge chair", "armchair", "oak", "wool", "furniture", "living room", "reading"],
    featured: true,
  },
  {
    slug: "harbour-jute-rug",
    name: "Harbour Jute Rug",
    category: "living",
    tagline: "A chunky, hand-braided natural jute rug",
    description:
      "Braided from natural jute in a chunky, flat weave that anchors a room without competing with it. The fibres soften underfoot with use, and the warm natural tone sits easily alongside oak, linen and stoneware.",
    details: ["100% natural jute", "120 × 180 cm · 160 × 230 cm · 200 × 300 cm", "Flat weave, 12 mm pile height", "Handwoven in India"],
    care: "Vacuum regularly without a beater bar. Spot clean with a dry cloth. Keep away from damp.",
    names: ["Size"],
    rows: [
      ["JUT-RUG-120", "120 × 180", 12800, 16],
      ["JUT-RUG-160", "160 × 230", 19800, 12],
      ["JUT-RUG-200", "200 × 300", 28800, 5],
    ],
    rating: 4.4,
    reviewCount: 94,
    reviews: [
      ["Dana F.", 5, "Warm, natural look", "Makes the whole room feel finished. Sheds a little at first.", "2026-03-09"],
      ["Simon G.", 4, "Rough on bare feet at first", "It softens, but expect a slightly coarse feel in the first weeks.", "2026-05-18"],
      ["Kirsten L.", 5, "Great texture", "The big size sits under our dining table beautifully.", "2026-07-30"],
      ["Omar H.", 4, "Beautiful but smells earthy", "Slight jute smell on arrival. Aired out within a few days.", "2026-09-19"],
    ],
    tags: ["rug", "jute", "natural", "floor", "living room", "dining room", "textiles"],
  },
  {
    slug: "hearth-candle",
    name: "Hearth Soy Candle",
    category: "living",
    tagline: "Slow-burning soy wax in a stoneware vessel",
    description:
      "Hand-poured soy wax with a cotton wick, scented with essential and natural oils in three seasonal blends. The matte stoneware vessel is yours to keep once the candle is done; reuse it for pens, cotton pads or plants.",
    details: ["Soy wax, cotton wick, stoneware vessel", "220 g, approx. 45 hours burn time", "Cedar: cedarwood, vetiver, black pepper. Sea Salt: sage, driftwood, ozone. Fig: green fig, bergamot, tonka", "Made in the UK"],
    care: "Trim wick to 5 mm before each burn. Burn for at least 2 hours to avoid tunnelling. Never leave unattended.",
    names: ["Scent"],
    rows: [
      ["HRT-CDL-CDR", "Cedar", 3800, 76],
      ["HRT-CDL-SEA", "Sea Salt", 3800, 54],
      ["HRT-CDL-FIG", "Fig", 3800, 0],
    ],
    rating: 4.7,
    reviewCount: 308,
    reviews: [
      ["Ruth A.", 5, "Smells like a forest walk", "The cedar is warm and woody without being overpowering.", "2026-01-17"],
      ["Tariq B.", 5, "Burns evenly", "Got a full melt pool in two hours and no soot.", "2026-04-08"],
      ["Gemma S.", 4, "Sea Salt is subtle", "A gentle, clean scent. I would have liked a bit more throw.", "2026-07-14"],
      ["Colin J.", 5, "Perfect gift", "Gave the fig to my mum. She is already asking for a refill.", "2026-10-20"],
    ],
    tags: ["candle", "soy", "scented", "gift", "home fragrance", "stoneware", "cosy"],
  },

  // ───────────────────────── Bed & Bath ─────────────────────────
  {
    slug: "washed-linen-duvet",
    name: "Washed Linen Duvet Cover",
    category: "bed-bath",
    tagline: "Stone-washed linen that is soft from night one",
    description:
      "Woven from European flax and washed with stones to remove stiffness before it ever reaches your bed. The result is relaxed, breathable and temperature-regulating: cool in summer, cosy in winter. Finished with horn-effect buttons and corner ties.",
    details: ["100% European linen, 170 gsm", "Double 200 × 200 cm · King 225 × 220 cm · Super King 260 × 220 cm", "Button closure, internal corner ties", "OEKO-TEX Standard 100", "Made in Lithuania"],
    care: "Machine wash at 40°C. Tumble dry low or line dry. Do not bleach. Embrace the wrinkles.",
    names: ["Colour", "Size"],
    rows: [
      ["DUV-LIN-OAT-D", "Oat", "Double", 18800, 20],
      ["DUV-LIN-OAT-K", "Oat", "King", 21800, 17],
      ["DUV-LIN-OAT-S", "Oat", "Super King", 24800, 0],
      ["DUV-LIN-FOG-D", "Fog", "Double", 18800, 14],
      ["DUV-LIN-FOG-K", "Fog", "King", 21800, 12],
      ["DUV-LIN-CLY-K", "Clay", "King", 21800, 8],
    ],
    rating: 4.9,
    reviewCount: 247,
    reviews: [
      ["Beatrice N.", 5, "Sleep better in this", "Never too hot, never too cold. Soft immediately and gets better with washing.", "2026-06-25"],
      ["Jack L.", 5, "Worth every penny", "Fit our king duvet perfectly. The oat is a gentle, creamy colour.", "2026-08-09"],
      ["Marit E.", 5, "Looks lovely unmade", "Rumples beautifully. The ties keep the duvet in place.", "2026-09-14"],
      ["Duncan W.", 4, "Pricey but great", "Quality is clear. Only wish the super king in oat was still available.", "2026-10-26"],
    ],
    tags: ["duvet", "bedding", "linen", "bedroom", "gift", "summer", "washed linen"],
    featured: true,
  },
  {
    slug: "linen-pillowcases",
    name: "Linen Pillowcases",
    category: "bed-bath",
    tagline: "A pair of washed linen cases with a wide flange",
    description:
      "Stone-washed linen pillowcases sold in pairs, finished with a wide flanged border and an envelope back so pillows stay put. They breathe well, wick moisture and soften with every wash.",
    details: ["100% European linen, 170 gsm", "Sold as a pair", "Standard 50 × 75 cm · Super 50 × 90 cm", "OEKO-TEX Standard 100", "Made in Lithuania"],
    care: "Machine wash at 40°C. Tumble dry low. No need to iron.",
    names: ["Colour", "Size"],
    rows: [
      ["PLW-LIN-OAT-ST", "Oat", "Standard", 6400, 54],
      ["PLW-LIN-OAT-SU", "Oat", "Super", 7200, 30],
      ["PLW-LIN-FOG-ST", "Fog", "Standard", 6400, 37],
      ["PLW-LIN-FOG-SU", "Fog", "Super", 7200, 0],
      ["PLW-LIN-CLY-ST", "Clay", "Standard", 6400, 25],
    ],
    rating: 4.7,
    reviewCount: 156,
    reviews: [
      ["Ines C.", 5, "Skin and hair friendly", "Less frizz in the morning and they feel cool. Super soft.", "2026-02-23"],
      ["Walter B.", 4, "A little thin in the envelope", "Overlap is fine, but I would like a deeper flap. Otherwise great.", "2026-05-27"],
      ["Poppy R.", 5, "Matches the duvet cover", "Same oat as the duvet. A perfect set.", "2026-08-14"],
    ],
    tags: ["pillowcase", "bedding", "linen", "bedroom", "gift", "set"],
  },
  {
    slug: "bath-towel",
    name: "Heavyweight Bath Towel",
    category: "bed-bath",
    tagline: "Thick, looped cotton that dries properly",
    description:
      "A towel built to last: long-staple cotton spun into dense loops at 600 gsm, so it is plush when you step out and absorbent when you need it. A woven border and hanging loop keep it neat.",
    details: ["100% long-staple cotton, 600 gsm", "Hand 50 × 90 cm · Bath 70 × 140 cm · Sheet 100 × 180 cm", "Hanging loop", "OEKO-TEX Standard 100", "Made in Portugal"],
    care: "Wash at 40°C with like colours. Skip fabric softener and tumble dry low to keep towels absorbent.",
    names: ["Colour", "Size"],
    rows: [
      ["TWL-BTH-STN-H", "Stone", "Hand", 2400, 90],
      ["TWL-BTH-STN-B", "Stone", "Bath", 4200, 72],
      ["TWL-BTH-STN-S", "Stone", "Sheet", 6800, 22],
      ["TWL-BTH-MOS-B", "Moss", "Bath", 4200, 40],
      ["TWL-BTH-INK-B", "Ink", "Bath", 4200, 0],
    ],
    rating: 4.8,
    reviewCount: 288,
    reviews: [
      ["Alexis D.", 5, "Hotel-quality", "Thick and soft without being slow to dry. The stone colour is lovely.", "2026-01-20"],
      ["Raj P.", 5, "Absorbent", "Dries me in one go. No linting after a few washes.", "2026-04-22"],
      ["Frances O.", 4, "Heavy when wet", "Quality is superb, though it takes a while to dry on the line.", "2026-07-07"],
      ["Tom H.", 5, "The sheet is enormous", "Used as a beach towel too. Washes well.", "2026-08-28"],
    ],
    tags: ["towel", "bath", "cotton", "bathroom", "gift", "plush"],
    featured: true,
  },
  {
    slug: "waffle-robe",
    name: "Waffle Cotton Robe",
    category: "bed-bath",
    tagline: "A light, quick-drying robe with a shawl collar",
    description:
      "Woven in a honeycomb waffle that is lighter than terry and dries in a fraction of the time. A shawl collar, two deep pockets and a generous belt make it as good for slow mornings as for a spa trip.",
    details: ["100% cotton waffle weave, 320 gsm", "S/M fits UK 8–14 · L/XL fits UK 14–20", "Length 118 cm, belt loops, two pockets", "Made in Turkey"],
    care: "Machine wash at 40°C. Tumble dry low. Wash dark colours separately the first time.",
    names: ["Colour", "Size"],
    rows: [
      ["ROB-WFL-OAT-SM", "Oat", "S/M", 9800, 21],
      ["ROB-WFL-OAT-LX", "Oat", "L/XL", 9800, 15],
      ["ROB-WFL-INK-SM", "Ink", "S/M", 9800, 9],
      ["ROB-WFL-INK-LX", "Ink", "L/XL", 9800, 0],
    ],
    rating: 4.6,
    reviewCount: 41,
    reviews: [
      ["Camille V.", 5, "My favourite thing to wear", "Light but warm. Doesn't hold water like terry.", "2026-10-07"],
      ["Neil A.", 4, "Runs generous", "L/XL is roomy on me at 5'10. Fine for a robe.", "2026-10-18"],
      ["Sabine T.", 5, "Perfect weight", "Great for summer mornings, and it dries overnight.", "2026-10-27"],
    ],
    tags: ["robe", "bathrobe", "cotton", "waffle", "bathroom", "gift", "new"],
    isNew: true,
  },
  {
    slug: "tufted-bath-mat",
    name: "Tufted Bath Mat",
    category: "bed-bath",
    tagline: "A thick cotton mat with a ribbed pattern",
    description:
      "Densely tufted in cotton with a non-slip latex-free backing, so it stays put on wet tiles. The ribbed surface is soft underfoot and dries quickly between uses.",
    details: ["100% cotton tufts with natural-latex-free backing", "50 × 80 cm", "Weighs 1.1 kg", "Machine washable", "Made in Portugal"],
    care: "Machine wash at 30°C. Tumble dry on low. Hang to dry between uses.",
    names: ["Colour"],
    rows: [
      ["MAT-TUF-OAT", "Oat", 5400, 48],
      ["MAT-TUF-CHR", "Charcoal", 5400, 31],
    ],
    rating: 4.5,
    reviewCount: 79,
    reviews: [
      ["Hilary J.", 5, "Soft underfoot", "Doesn't slip, and washes well. Oat looks beautiful in a white bathroom.", "2026-03-30"],
      ["Isaac L.", 4, "Takes a while to dry", "Thick, so allow time to dry fully. Hang it up.", "2026-06-17"],
      ["Petra N.", 5, "Perfect size", "Fits in front of the shower with room to spare.", "2026-09-23"],
    ],
    tags: ["bath mat", "cotton", "bathroom", "non-slip", "textiles"],
  },
  {
    slug: "stoneware-soap-dish",
    name: "Stoneware Soap Dish",
    category: "bed-bath",
    tagline: "A raised ridge keeps your soap dry",
    description:
      "A small, weighty dish with a raised central ridge so soap sits above the drain-off, extending its life. The matte glaze is smooth on the surface and the unglazed base protects counters.",
    details: ["Stoneware, matte glaze", "12 × 9 cm, 2.5 cm tall", "Dishwasher safe", "Made in Portugal"],
    care: "Dishwasher safe. Tip out standing water after use.",
    names: ["Colour"],
    rows: [
      ["SOP-DSH-SND", "Sand", 2200, 85],
      ["SOP-DSH-SLT", "Slate", 2200, 62],
    ],
    rating: 4.6,
    reviewCount: 67,
    reviews: [
      ["Alma R.", 5, "Soap lasts longer", "Water drains away and the bar stays firm.", "2026-04-26"],
      ["Gavin M.", 4, "Compact", "Fits a standard bar. Larger bars overhang.", "2026-07-12"],
      ["Tilly C.", 5, "Prettier than expected", "The glaze has tiny speckles that look lovely.", "2026-09-01"],
    ],
    tags: ["soap dish", "stoneware", "bathroom", "gift", "kitchen sink"],
  },
  {
    slug: "linen-fitted-sheet",
    name: "Washed Linen Fitted Sheet",
    category: "bed-bath",
    tagline: "Deep-pocket linen with all-round elastic",
    description:
      "A fitted sheet with a 35 cm deep pocket and full-perimeter elastic, so it stays on even thick mattresses. The same stone-washed linen as our duvet covers, so the two feel like they belong together.",
    details: ["100% European linen, 170 gsm", "Double 140 × 200 cm · King 150 × 200 cm", "35 cm pocket depth", "OEKO-TEX Standard 100", "Made in Lithuania"],
    care: "Machine wash at 40°C. Tumble dry low or line dry.",
    names: ["Colour", "Size"],
    rows: [
      ["FIT-LIN-OAT-D", "Oat", "Double", 12800, 24],
      ["FIT-LIN-OAT-K", "Oat", "King", 14800, 18],
      ["FIT-LIN-FOG-D", "Fog", "Double", 12800, 11],
      ["FIT-LIN-FOG-K", "Fog", "King", 14800, 0],
    ],
    rating: 4.7,
    reviewCount: 33,
    reviews: [
      ["Marguerite O.", 5, "Stays in place", "Doesn't pop off the corners. Sleeps cool.", "2026-10-13"],
      ["Elliot S.", 5, "Matches the duvet", "Same quality and colour. Great fit on our deep mattress.", "2026-10-24"],
      ["Roisin H.", 4, "Wrinkles", "Linen being linen. Wonderful all the same.", "2026-10-29"],
    ],
    tags: ["fitted sheet", "bedding", "linen", "bedroom", "new"],
    isNew: true,
  },

  // ───────────────────────── Lighting ─────────────────────────
  {
    slug: "dune-table-lamp",
    name: "Dune Table Lamp",
    category: "lighting",
    tagline: "A soft, sculpted ceramic base under a linen shade",
    description:
      "A gently curved ceramic base glazed in a matte, sand-like finish, topped with a drum shade of lined linen. It gives off a warm, diffused glow ideal for reading corners and bedsides.",
    details: ["Stoneware base, linen shade, fabric cord", "H 42 cm, shade Ø 28 cm", "E27 fitting, bulb not included (warm white recommended)", "Inline rocker switch, 2 m cord", "Made in Portugal"],
    care: "Dust with a soft cloth. Wipe the base with a damp cloth. Do not immerse.",
    names: ["Colour"],
    rows: [
      ["DUN-LMP-SND", "Sand", 9800, 24],
      ["DUN-LMP-SLT", "Slate", 9800, 17],
    ],
    rating: 4.8,
    reviewCount: 124,
    reviews: [
      ["Harriet M.", 5, "Beautiful, warm light", "Looks like a sculpture and gives off a gentle glow. Perfect for the bedside.", "2026-02-05"],
      ["Sven L.", 5, "Excellent quality", "Weighty base and a lovely shade. Cable is a nice length.", "2026-06-06"],
      ["Roxanne T.", 4, "Shade is a little small", "Light is lovely but I would have liked a slightly bigger shade.", "2026-08-24"],
      ["Ibrahim K.", 5, "Perfect for reading", "Warm bulb makes it relaxing. Switch is well-placed.", "2026-10-04"],
    ],
    tags: ["lamp", "table lamp", "ceramic", "bedside", "warm light", "linen shade", "lighting"],
    featured: true,
  },
  {
    slug: "arc-wall-sconce",
    name: "Arc Wall Sconce",
    category: "lighting",
    tagline: "A slender brass arm with an opal glass shade",
    description:
      "A single curved arm in solid brass that swings a small opal glass globe out from the wall, casting a soft, glare-free wash. Hard-wired to a standard junction box, so installation by a qualified electrician is required.",
    details: ["Solid brass with opal glass shade", "Projection 24 cm, height 30 cm", "G9 fitting, max 25 W LED (not included)", "Hardwired, installation by a qualified electrician", "Made in Italy"],
    care: "Dust with a soft cloth. Brass will develop a patina; polish if you prefer it bright.",
    names: ["Finish"],
    rows: [
      ["ARC-SCN-BRS", "Brass", 12400, 13],
      ["ARC-SCN-BLK", "Black", 12400, 0],
    ],
    rating: 4.7,
    reviewCount: 46,
    reviews: [
      ["Verity A.", 5, "Beautiful over the bed", "A pair on each side of the bed gives a lovely light.", "2026-05-03"],
      ["Jonas H.", 5, "Well finished", "Solid brass and the opal glass diffuses the light perfectly.", "2026-07-27"],
      ["Charlie P.", 4, "Needs an electrician", "Be aware it is hardwired. The instructions were clear.", "2026-09-18"],
    ],
    tags: ["wall light", "sconce", "brass", "glass", "bedroom", "hallway", "lighting"],
  },
  {
    slug: "washi-pendant",
    name: "Washi Pendant Shade",
    category: "lighting",
    tagline: "A ribbed paper globe that glows like daylight",
    description:
      "A lantern-like globe in washi paper stretched over a steel frame, finished with a black braided cord. It filters light into a warm, even glow and weighs almost nothing. Comes with a ceiling rose and 1.5 m cable.",
    details: ["Washi paper on steel frame, braided cord", "Ø 40 cm or Ø 60 cm", "E27 fitting, max 40 W (LED recommended)", "1.5 m cord, adjustable", "Made in Japan"],
    care: "Dust gently with a soft brush. Do not use water or damp cloths.",
    names: ["Size"],
    rows: [
      ["WSH-PND-40", "40 cm", 6800, 29],
      ["WSH-PND-60", "60 cm", 9800, 16],
    ],
    rating: 4.6,
    reviewCount: 105,
    reviews: [
      ["Lotte B.", 5, "Soft glow", "Hangs above our dining table and diffuses beautifully.", "2026-03-24"],
      ["Rhys D.", 4, "Fragile in transit", "Arrived in good shape, but handle carefully while hanging.", "2026-06-29"],
      ["Gabriela F.", 5, "Light as a feather", "Easy to hang and looks great in a high-ceilinged room.", "2026-09-10"],
    ],
    tags: ["pendant", "ceiling light", "paper", "washi", "dining room", "lighting", "japanese"],
  },
  {
    slug: "opal-dome-lamp",
    name: "Opal Dome Lamp",
    category: "lighting",
    tagline: "A glowing glass dome on a brushed brass stem",
    description:
      "An opal glass dome that sits like a small moon on a slim brass stem and weighted foot. The glass gives a creamy, glare-free light, and the dimmer switch lets you set the mood.",
    details: ["Opal glass, solid brass", "H 38 cm, dome Ø 20 cm", "Integrated dimmable LED, warm white 2700K", "USB-C power, 1.8 m cable included", "Made in Italy"],
    care: "Dust with a soft cloth. Clean glass with a damp microfibre cloth. Do not immerse.",
    names: ["Colour"],
    rows: [
      ["OPL-DOM-OPL", "Opal", 14800, 19],
      ["OPL-DOM-SMK", "Smoke", 15800, 8],
    ],
    rating: 4.7,
    reviewCount: 52,
    reviews: [
      ["Beth R.", 5, "Lovely dimmer", "Warm and subtle, ideal for the evenings.", "2026-04-02"],
      ["Marc G.", 5, "Looks expensive", "Brass finish is excellent. Light is gentle.", "2026-07-05"],
      ["Linh T.", 4, "A bit pricey", "But genuinely well made and gives a lovely light.", "2026-09-26"],
    ],
    tags: ["lamp", "table lamp", "opal glass", "brass", "dimmable", "lighting", "LED"],
  },
  {
    slug: "oak-floor-lamp",
    name: "Tripod Floor Lamp",
    category: "lighting",
    tagline: "Three slender oak legs under a linen drum",
    description:
      "A tall, airy floor lamp on three tapered oak legs, topped with an oat linen drum shade. It gives a warm, upward-and-downward glow that suits a reading chair or the corner of a living room.",
    details: ["Solid oak legs, linen shade, steel hardware", "H 150 cm, shade Ø 38 cm", "E27 fitting, max 40 W (LED recommended)", "Foot switch, 2.2 m cord", "Made in Denmark"],
    care: "Dust with a soft cloth. Spot clean the shade with a lint roller. Re-oil legs once a year if desired.",
    names: ["Shade"],
    rows: [
      ["TRI-FLR-OAT", "Oat linen", 21800, 10],
      ["TRI-FLR-INK", "Ink linen", 21800, 6],
    ],
    rating: 4.8,
    reviewCount: 22,
    reviews: [
      ["Pia N.", 5, "Elegant", "Sits well next to the lounge chair. Light is lovely and warm.", "2026-10-14"],
      ["Doug E.", 5, "Stable", "The tripod base is stable. Assembly is simple.", "2026-10-21"],
      ["Marianne F.", 4, "Foot switch takes getting used to", "Great lamp though, and the oak is lovely.", "2026-10-29"],
    ],
    tags: ["floor lamp", "oak", "linen", "tripod", "living room", "lighting", "new"],
    isNew: true,
  },
  {
    slug: "ember-lamp",
    name: "Ember Portable Lamp",
    category: "lighting",
    tagline: "A rechargeable lamp you can carry anywhere",
    description:
      "A small rechargeable table lamp with a frosted glass dome and a carry handle. It runs for up to 24 hours on a charge at low brightness, dims by touch and has a warm 2200K light that suits dinners on the terrace as much as a bedside.",
    details: ["Powder-coated steel, frosted glass", "H 22 cm", "USB-C rechargeable, up to 24 hours", "Touch dimmer, IP44 splash resistant", "Made in the Netherlands"],
    care: "Wipe with a damp cloth. Do not submerge. Charge fully before first use.",
    names: ["Colour"],
    rows: [
      ["EMB-LMP-SND", "Sand", 7900, 52],
      ["EMB-LMP-OLV", "Olive", 7900, 33],
      ["EMB-LMP-BLK", "Black", 7900, 0],
    ],
    compareAtPrice: 8900,
    rating: 4.6,
    reviewCount: 179,
    reviews: [
      ["Katya L.", 5, "Terrace essential", "Brilliant on the table for supper outside. Stays charged for days.", "2026-07-20"],
      ["Aaron B.", 5, "Soft and warm", "A lovely light and easy to move from room to room.", "2026-08-30"],
      ["Rita M.", 4, "Charging cable short", "Lamp is great. Wish the cable were longer.", "2026-09-22"],
      ["Josh C.", 5, "Bought a second", "One for the kitchen, one for the bedroom.", "2026-10-12"],
    ],
    tags: ["lamp", "portable", "rechargeable", "cordless", "outdoor", "lighting", "sale"],
  },

  // ───────────────────────── Outdoor ─────────────────────────
  {
    slug: "terracotta-planter",
    name: "Terracotta Planter",
    category: "outdoor",
    tagline: "Frost-fired clay pots with matching saucers",
    description:
      "Thrown in Tuscany from local clay and fired at high heat, so they survive winter frosts. The wide lip is hand-rolled, and the porous walls let roots breathe. Each includes a matching saucer to protect your surfaces.",
    details: ["Frost-resistant terracotta, saucer included", "S Ø 18 cm · M Ø 26 cm · L Ø 36 cm", "Drainage hole", "Made in Italy"],
    care: "Soak new pots before planting. Terracotta will age and develop a patina; scrub with a stiff brush to clean.",
    names: ["Colour", "Size"],
    rows: [
      ["TRC-PLN-TER-S", "Terracotta", "S", 2400, 100],
      ["TRC-PLN-TER-M", "Terracotta", "M", 4200, 68],
      ["TRC-PLN-TER-L", "Terracotta", "L", 6800, 31],
      ["TRC-PLN-CHK-M", "Chalk", "M", 4800, 22],
      ["TRC-PLN-CHK-L", "Chalk", "L", 7600, 0],
    ],
    rating: 4.8,
    reviewCount: 215,
    reviews: [
      ["Maeve O.", 5, "Beautiful clay", "Great weight and colour, and survived a frost.", "2026-04-30"],
      ["Stefan K.", 5, "Perfect for herbs", "Bought three small for the kitchen windowsill.", "2026-05-25"],
      ["Joy T.", 4, "Saucer chips easily", "Pot is excellent. Saucer chipped in transport on one order.", "2026-07-16"],
      ["Arun B.", 5, "My olive tree loves it", "Large with the chalk finish looks superb on the balcony.", "2026-09-05"],
    ],
    tags: ["planter", "pot", "terracotta", "plants", "garden", "balcony", "outdoor"],
    featured: true,
  },
  {
    slug: "zinc-watering-can",
    name: "Zinc Watering Can",
    category: "outdoor",
    tagline: "A galvanised can with a long, calm spout",
    description:
      "A traditional watering can in galvanised steel with a long spout that reaches into the back of a border. The detachable brass-effect rose gives a gentle shower for seedlings, and the balanced handle makes pouring easy.",
    details: ["Galvanised steel", "5 L · 9 L", "Detachable rose", "Made in Poland"],
    care: "Empty and dry after use to keep the finish looking its best. Zinc will weather to a soft grey.",
    names: ["Size"],
    rows: [
      ["ZNC-WTR-5", "5 L", 4800, 39],
      ["ZNC-WTR-9", "9 L", 6200, 21],
    ],
    rating: 4.7,
    reviewCount: 83,
    reviews: [
      ["Ellis G.", 5, "Beautifully balanced", "Pours softly and the long spout reaches everywhere.", "2026-05-14"],
      ["Susanna R.", 5, "Looks timeless", "Looks good even left in the garden.", "2026-06-23"],
      ["Bruno P.", 4, "Handle gets hot in sun", "Great can. Careful in direct summer sun.", "2026-08-08"],
    ],
    tags: ["watering can", "galvanised", "zinc", "garden", "plants", "outdoor"],
  },
  {
    slug: "teak-bistro-chair",
    name: "Teak Bistro Chair",
    category: "outdoor",
    tagline: "Slatted teak that weathers to a soft silver",
    description:
      "A classic bistro chair made from sustainably grown teak, a wood naturally rich in oils that resists rot and insects. The slatted back flexes slightly for comfort. Left untreated it weathers to silver grey; oil it annually to keep the golden tone.",
    details: ["FSC-certified solid teak", "W 46 × D 52 × H 84 cm, seat height 45 cm", "Weighs 5.2 kg", "Stackable", "Supplied assembled"],
    care: "Wipe clean with soapy water. Apply teak oil annually for a golden finish, or leave to silver naturally.",
    names: ["Finish"],
    rows: [
      ["TEK-BST-NAT", "Natural", 23800, 12],
      ["TEK-BST-SLV", "Silver", 23800, 5],
    ],
    rating: 4.7,
    reviewCount: 48,
    reviews: [
      ["Imran Z.", 5, "Comfortable and sturdy", "Four of these on a balcony. Excellent build quality.", "2026-06-18"],
      ["Clara V.", 5, "Beautiful teak", "The wood grain is lovely. Left outside all summer.", "2026-08-25"],
      ["Henry B.", 4, "Seat is firm", "Not cushioned, so add a pad for longer sits.", "2026-09-28"],
    ],
    tags: ["chair", "teak", "bistro", "garden furniture", "balcony", "outdoor", "wood"],
  },
  {
    slug: "garden-tool-set",
    name: "Garden Hand Tool Set",
    category: "outdoor",
    tagline: "Stainless steel heads on oiled oak handles",
    description:
      "A trowel, hand fork and cultivator forged from a single piece of stainless steel and fitted with oak handles. They slice through compacted soil and won't rust. A cotton roll comes with the five-piece set to keep them tidy.",
    details: ["Stainless steel heads, oiled oak handles", "3-piece: trowel, fork, cultivator · 5-piece adds pruners and twine", "Overall length 32 cm", "Made in Sheffield, UK"],
    care: "Wipe clean and dry after use. Oil the handles once a year with linseed oil.",
    names: ["Set"],
    rows: [
      ["GRD-TLS-3", "3-piece", 7400, 28],
      ["GRD-TLS-5", "5-piece", 10400, 14],
    ],
    rating: 4.8,
    reviewCount: 61,
    reviews: [
      ["Ginny S.", 5, "The trowel is great", "Strong and sharp. Doesn't flex in clay soil.", "2026-04-19"],
      ["Walt P.", 5, "Outlast anything", "Beautiful and built to last. The set of five is well worth it.", "2026-06-12"],
      ["Rowan A.", 4, "A little pricey", "But the weight and balance are unmatched.", "2026-08-18"],
    ],
    tags: ["garden tools", "trowel", "stainless steel", "oak", "gardening", "gift", "outdoor"],
  },
  {
    slug: "woven-outdoor-cushion",
    name: "Woven Outdoor Cushion",
    category: "outdoor",
    tagline: "Weatherproof basketweave with a piped edge",
    description:
      "A cushion made from solution-dyed fabric that resists sun fading and shrugs off rain. The basketweave looks like cotton but dries in minutes. Sold with a quick-drying insert that doesn't hold water.",
    details: ["Solution-dyed polyester, UV resistant", "45 × 45 cm or 60 × 60 cm", "Quick-dry hollow-fibre insert included", "Zip closure, removable cover", "Made in Belgium"],
    care: "Wipe clean or machine wash cover at 30°C. Air dry fully before storing.",
    names: ["Colour", "Size"],
    rows: [
      ["OCS-WVN-SND-45", "Sand", "45 cm", 4400, 55],
      ["OCS-WVN-SND-60", "Sand", "60 cm", 5400, 42],
      ["OCS-WVN-MOS-45", "Moss", "45 cm", 4400, 30],
      ["OCS-WVN-CLY-45", "Clay", "45 cm", 4400, 0],
    ],
    compareAtPrice: 5200,
    rating: 4.4,
    reviewCount: 70,
    reviews: [
      ["Dawn M.", 5, "Survived a wet summer", "Left out in the rain and dried quickly. No fading.", "2026-08-11"],
      ["Greta F.", 4, "Nice texture", "Softer than I expected from an outdoor fabric.", "2026-09-03"],
      ["Ollie H.", 4, "Insert is firm", "I like it but it is firmer than an indoor cushion.", "2026-09-30"],
    ],
    tags: ["cushion", "outdoor", "weatherproof", "garden", "balcony", "sale", "textiles"],
  },
  {
    slug: "cast-stone-bird-bath",
    name: "Cast Stone Bird Bath",
    category: "outdoor",
    tagline: "A shallow stone basin on a low pedestal",
    description:
      "A hand-cast bowl in reconstituted stone with a gently dished basin, shallow enough for small birds to bathe safely. The pale grey surface weathers naturally with moss and lichen. Place it in the open, away from cover where cats could hide.",
    details: ["Cast reconstituted stone", "Ø 40 cm, H 50 cm, weighs 14 kg", "Basin depth 4 cm", "Frost-resistant", "Made in the UK"],
    care: "Empty and scrub weekly with a stiff brush and hot water; no detergents. Change water daily.",
    names: ["Colour"],
    rows: [
      ["BRD-BTH-GRY", "Grey", 12800, 11],
      ["BRD-BTH-SND", "Sand", 12800, 7],
    ],
    rating: 4.9,
    reviewCount: 17,
    reviews: [
      ["Maud T.", 5, "Visited within a day", "Blue tits found it by the afternoon. Looks lovely in the border.", "2026-10-16"],
      ["Rufus L.", 5, "Solid and weighty", "Doesn't tip. Has a beautiful hand-finished texture.", "2026-10-23"],
      ["Alison W.", 5, "Pretty, and the birds love it", "Basin is the right depth for small birds.", "2026-10-29"],
    ],
    tags: ["bird bath", "stone", "garden", "wildlife", "gift", "outdoor", "new"],
    isNew: true,
  },
]

export const products: Product[] = specs.map(product)
