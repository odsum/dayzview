// Shipped artwork registry and offline preview only. Connected player panel uses server catalogue.
window.DZV = {
  "CITY": {
    "slug": "port-vale",
    "name": "Port Vale",
    "emoji": "🌃"
  },
  "DISTRICTS": [
    {
      "shortcut": 1,
      "slug": "downtown",
      "name": "Downtown",
      "emoji": "🏦",
      "security": 80
    },
    {
      "shortcut": 2,
      "slug": "market",
      "name": "Little Italy",
      "emoji": "🍝",
      "security": 50
    },
    {
      "shortcut": 3,
      "slug": "docks",
      "name": "The Docks",
      "emoji": "⚓",
      "security": 20
    },
    {
      "shortcut": 4,
      "slug": "industrial",
      "name": "The Foundry",
      "emoji": "🧪",
      "security": 35
    }
  ],
  "ITEMS": [
    {
      "shortcut": 1,
      "key": "coffee",
      "name": "Double Espresso",
      "emoji": "☕",
      "price": 10,
      "meta": {}
    },
    {
      "shortcut": 2,
      "key": "parts",
      "name": "Stolen Car Parts",
      "emoji": "🚗",
      "price": 30,
      "meta": {}
    },
    {
      "shortcut": 3,
      "key": "package",
      "name": "Dead Drop Parcel",
      "emoji": "📦",
      "price": 50,
      "meta": {}
    },
    {
      "shortcut": 4,
      "key": "medkit",
      "name": "Trauma Kit",
      "emoji": "🩹",
      "price": 40,
      "meta": {
        "heal": 50
      }
    },
    {
      "shortcut": 5,
      "key": "bat",
      "name": "Louisville Slugger",
      "emoji": "🏏",
      "price": 80,
      "meta": {
        "slot": "weapon",
        "attack": 6
      }
    },
    {
      "shortcut": 6,
      "key": "knife",
      "name": "Switchblade",
      "emoji": "🔪",
      "price": 120,
      "meta": {
        "slot": "weapon",
        "attack": 7
      }
    },
    {
      "shortcut": 7,
      "key": "baton",
      "name": "Tactical Baton",
      "emoji": "🔦",
      "price": 200,
      "meta": {
        "slot": "weapon",
        "attack": 8,
        "police": true
      }
    },
    {
      "shortcut": 8,
      "key": "pistol",
      "name": "Chrome 9mm",
      "emoji": "🔫",
      "price": 600,
      "meta": {
        "slot": "weapon",
        "attack": 10,
        "level": 4,
        "firearm": true,
        "licence": true
      }
    },
    {
      "shortcut": 9,
      "key": "shotgun",
      "name": "Sawed-Off Shotgun",
      "emoji": "💥",
      "price": 1400,
      "meta": {
        "slot": "weapon",
        "attack": 12,
        "level": 7,
        "firearm": true,
        "illegal": true
      }
    },
    {
      "shortcut": 10,
      "key": "jacket",
      "name": "Kevlar Trench",
      "emoji": "🧥",
      "price": 150,
      "meta": {
        "slot": "armour",
        "defence": 3
      }
    },
    {
      "shortcut": 11,
      "key": "vest",
      "name": "Ballistic Vest",
      "emoji": "🦺",
      "price": 700,
      "meta": {
        "slot": "armour",
        "defence": 6,
        "level": 4,
        "licence": true
      }
    },
    {
      "shortcut": 12,
      "key": "bluecaps",
      "name": "Xanax",
      "emoji": "💊",
      "price": 50,
      "meta": {
        "substance": true
      }
    },
    {
      "shortcut": 13,
      "key": "seeds",
      "name": "Kush Seeds",
      "emoji": "🌱",
      "price": 25,
      "meta": {
        "growSeed": true,
        "illegal": true,
        "level": 2
      }
    },
    {
      "shortcut": 14,
      "key": "greenleaf",
      "name": "Kush",
      "emoji": "🌿",
      "price": 40,
      "meta": {
        "substance": true,
        "illegal": true
      }
    },
    {
      "shortcut": 15,
      "key": "neon",
      "name": "Molly",
      "emoji": "🪩",
      "price": 90,
      "meta": {
        "substance": true,
        "illegal": true
      }
    },
    {
      "shortcut": 16,
      "key": "halo",
      "name": "Pepsi",
      "emoji": "❄️",
      "price": 160,
      "meta": {
        "substance": true,
        "illegal": true
      }
    },
    {
      "shortcut": 17,
      "key": "meth",
      "name": "Blue Sky Meth",
      "emoji": "🧪",
      "price": 220,
      "meta": {
        "substance": true,
        "illegal": true
      }
    },
    {
      "shortcut": 18,
      "key": "lockpick",
      "name": "Lockpick Set",
      "emoji": "🗝️",
      "price": 60,
      "meta": {}
    },
    {
      "shortcut": 19,
      "key": "burner",
      "name": "Burner Phone",
      "emoji": "📱",
      "price": 45,
      "meta": {
        "heatDrop": 18
      }
    },
    {
      "shortcut": 20,
      "key": "deli-wrap",
      "name": "Corner Deli Wrap",
      "emoji": "🥪",
      "price": 12,
      "meta": {
        "heal": 12,
        "rarity": "everyday"
      }
    },
    {
      "shortcut": 21,
      "key": "clinic-wrap",
      "name": "Clinic Dressing",
      "emoji": "🩹",
      "price": 25,
      "meta": {
        "heal": 30,
        "rarity": "everyday"
      }
    },
    {
      "shortcut": 22,
      "key": "blockguard-coat",
      "name": "Blockguard Coat",
      "emoji": "🧥",
      "price": 280,
      "meta": {
        "slot": "armour",
        "defence": 4,
        "level": 3,
        "rarity": "specialist",
        "kit": "blockguard"
      }
    },
    {
      "shortcut": 23,
      "key": "blockguard-wraps",
      "name": "Blockguard Wrist Wraps",
      "emoji": "🥊",
      "price": 95,
      "meta": {
        "slot": "accessory",
        "attack": 1,
        "level": 2,
        "rarity": "specialist",
        "kit": "blockguard"
      }
    },
    {
      "shortcut": 24,
      "key": "shiftline-bag",
      "name": "Shiftline Messenger Bag",
      "emoji": "🎒",
      "price": 100,
      "meta": {
        "slot": "utility",
        "level": 1,
        "rarity": "everyday",
        "kit": "shiftline"
      }
    },
    {
      "shortcut": 25,
      "key": "shiftline-boots",
      "name": "Shiftline Work Boots",
      "emoji": "🥾",
      "price": 120,
      "meta": {
        "slot": "accessory",
        "defence": 1,
        "level": 1,
        "rarity": "everyday",
        "kit": "shiftline"
      }
    },
    {
      "shortcut": 26,
      "key": "brass-regent",
      "name": "Brass Regent",
      "emoji": "🔫",
      "price": 550,
      "meta": {
        "slot": "weapon",
        "attack": 9,
        "level": 3,
        "firearm": true,
        "licence": true
      }
    },
    {
      "shortcut": 27,
      "key": "midnight-compact",
      "name": "Midnight Compact",
      "emoji": "🔫",
      "price": 850,
      "meta": {
        "slot": "weapon",
        "attack": 11,
        "level": 5,
        "firearm": true,
        "licence": true
      }
    },
    {
      "shortcut": 28,
      "key": "iron-sentinel",
      "name": "Iron Sentinel",
      "emoji": "🔫",
      "price": 1180,
      "meta": {
        "slot": "weapon",
        "attack": 12,
        "level": 6,
        "firearm": true,
        "licence": true
      }
    },
    {
      "shortcut": 29,
      "key": "nightwatch-carbine",
      "name": "Nightwatch Carbine",
      "emoji": "🔫",
      "price": 2100,
      "meta": {
        "slot": "weapon",
        "attack": 15,
        "level": 8,
        "firearm": true,
        "illegal": true
      }
    },
    {
      "shortcut": 30,
      "key": "steel-watch",
      "name": "Steel Watch",
      "emoji": "⌚",
      "price": 65,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "common"
      }
    },
    {
      "shortcut": 31,
      "key": "gold-watch",
      "name": "Gold Watch",
      "emoji": "⌚",
      "price": 380,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "rare"
      }
    },
    {
      "shortcut": 32,
      "key": "gold-chain",
      "name": "Gold Chain",
      "emoji": "📿",
      "price": 240,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "rare"
      }
    },
    {
      "shortcut": 33,
      "key": "signet-ring",
      "name": "Signet Ring",
      "emoji": "💍",
      "price": 125,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "common"
      }
    },
    {
      "shortcut": 34,
      "key": "leather-purse",
      "name": "Leather Purse",
      "emoji": "👛",
      "price": 90,
      "meta": {
        "slot": "utility",
        "valuable": true,
        "rarity": "common"
      }
    },
    {
      "shortcut": 35,
      "key": "designer-handbag",
      "name": "Designer Handbag",
      "emoji": "👜",
      "price": 520,
      "meta": {
        "slot": "utility",
        "valuable": true,
        "rarity": "epic"
      }
    },
    {
      "shortcut": 36,
      "key": "rush-energy",
      "name": "Rush Energy",
      "emoji": "⚡",
      "price": 12,
      "meta": {
        "energyDrink": true,
        "heal": 12,
        "crash": 5,
        "boostSeconds": 90
      }
    },
    {
      "shortcut": 37,
      "key": "street-burger",
      "name": "Street Burger",
      "emoji": "🍔",
      "price": 22,
      "meta": {
        "heal": 20
      }
    },
    {
      "shortcut": 38,
      "key": "orchard-apples",
      "name": "Orchard Apples",
      "emoji": "🍎",
      "price": 8,
      "meta": {
        "heal": 7
      }
    },
    {
      "shortcut": 39,
      "key": "chicken-sandwich",
      "name": "Chicken Sandwich",
      "emoji": "🥪",
      "price": 15,
      "meta": {
        "heal": 14
      }
    },
    {
      "shortcut": 40,
      "key": "pearl-necklace",
      "name": "Pearl Necklace",
      "emoji": "📿",
      "price": 180,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "rare"
      }
    },
    {
      "shortcut": 41,
      "key": "gemstone-earrings",
      "name": "Gemstone Earrings",
      "emoji": "💎",
      "price": 275,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "rare"
      }
    },
    {
      "shortcut": 42,
      "key": "silk-clutch",
      "name": "Silk Clutch",
      "emoji": "👝",
      "price": 220,
      "meta": {
        "slot": "utility",
        "valuable": true,
        "rarity": "rare"
      }
    },
    {
      "shortcut": 43,
      "key": "boutique-sunglasses",
      "name": "Boutique Sunglasses",
      "emoji": "🕶️",
      "price": 95,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "rarity": "common"
      }
    },
    {
      "shortcut": 60,
      "key": "city-compact",
      "name": "Civic Compact",
      "emoji": "🚗",
      "price": 900,
      "meta": {
        "vehicle": true,
        "security": 20,
        "level": 2
      }
    },
    {
      "shortcut": 61,
      "key": "city-suv",
      "name": "Irontrail SUV",
      "emoji": "🚗",
      "price": 1800,
      "meta": {
        "vehicle": true,
        "security": 35,
        "level": 3
      }
    },
    {
      "shortcut": 62,
      "key": "city-luxury",
      "name": "Regent Executive",
      "emoji": "🚗",
      "price": 4200,
      "meta": {
        "vehicle": true,
        "security": 65,
        "level": 5
      }
    },
    {
      "shortcut": 63,
      "key": "city-sport",
      "name": "Vortex GT",
      "emoji": "🚗",
      "price": 6500,
      "meta": {
        "vehicle": true,
        "security": 85,
        "level": 7
      }
    },
    {
      "shortcut": 64,
      "key": "heritage-revolver",
      "name": "Heritage Revolver",
      "emoji": "🛡️",
      "price": 360,
      "meta": {
        "slot": "weapon",
        "attack": 5,
        "firearm": true,
        "licence": true,
        "level": 4
      }
    },
    {
      "shortcut": 65,
      "key": "nightfall-compact",
      "name": "Nightfall Compact",
      "emoji": "🛡️",
      "price": 550,
      "meta": {
        "slot": "weapon",
        "attack": 7,
        "firearm": true,
        "illegal": true,
        "level": 5
      }
    },
    {
      "shortcut": 66,
      "key": "roadguard-helmet",
      "name": "Roadguard Helmet",
      "emoji": "🛡️",
      "price": 180,
      "meta": {
        "slot": "armour",
        "defence": 4,
        "level": 2
      }
    },
    {
      "shortcut": 67,
      "key": "metro-carrier",
      "name": "Metro Carrier",
      "emoji": "🛡️",
      "price": 145,
      "meta": {
        "slot": "utility",
        "carrier": true,
        "level": 2
      }
    },
    {
      "shortcut": 68,
      "key": "pearl-strand",
      "name": "Pearl Strand",
      "emoji": "💎",
      "price": 240,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "level": 2
      }
    },
    {
      "shortcut": 69,
      "key": "diamond-solitaire",
      "name": "Diamond Solitaire",
      "emoji": "💎",
      "price": 920,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "level": 4
      }
    },
    {
      "shortcut": 70,
      "key": "regent-watch",
      "name": "Regent Watch",
      "emoji": "💎",
      "price": 680,
      "meta": {
        "slot": "accessory",
        "valuable": true,
        "level": 3
      }
    }
  ],
  "BUSINESSES": [
    {
      "key": "street-market",
      "name": "Street Market",
      "emoji": "🛍️",
      "district": "downtown",
      "sells": []
    },
    {
      "key": "bank",
      "name": "First Vale Bank",
      "emoji": "🏦",
      "district": "downtown",
      "sells": []
    },
    {
      "key": "diner",
      "name": "Satriale's Diner",
      "emoji": "🍝",
      "district": "downtown",
      "sells": [
        "rush-energy",
        "street-burger",
        "chicken-sandwich"
      ]
    },
    {
      "key": "grocery",
      "name": "Sal's Bodega",
      "emoji": "🛒",
      "district": "market",
      "sells": [
        "coffee",
        "medkit",
        "bluecaps",
        "deli-wrap",
        "clinic-wrap",
        "rush-energy",
        "orchard-apples",
        "chicken-sandwich"
      ]
    },
    {
      "key": "hardware",
      "name": "Ironworks Supply",
      "emoji": "🔧",
      "district": "industrial",
      "sells": [
        "parts",
        "bat",
        "jacket",
        "shiftline-boots",
        "shiftline-bag"
      ]
    },
    {
      "key": "garage",
      "name": "Vince's Chop Shop",
      "emoji": "🏎️",
      "district": "docks",
      "sells": []
    },
    {
      "key": "pawn",
      "name": "Diamond Pawn",
      "emoji": "💎",
      "district": "docks",
      "sells": [
        "package",
        "lockpick",
        "knife",
        "burner"
      ]
    },
    {
      "key": "backroom",
      "name": "The Velvet Room",
      "emoji": "🕶️",
      "district": "industrial",
      "sells": [
        "seeds",
        "greenleaf",
        "neon",
        "halo",
        "meth"
      ]
    },
    {
      "key": "armory",
      "name": "Continental Armory",
      "emoji": "🎯",
      "district": "docks",
      "sells": [
        "pistol",
        "shotgun",
        "vest",
        "blockguard-coat",
        "blockguard-wraps",
        "brass-regent",
        "midnight-compact",
        "iron-sentinel",
        "nightwatch-carbine"
      ]
    },
    {
      "key": "gilded",
      "name": "Gilded Luxury",
      "emoji": "💎",
      "district": "downtown",
      "sells": [
        "steel-watch",
        "gold-watch",
        "gold-chain",
        "signet-ring",
        "leather-purse",
        "designer-handbag",
        "pearl-necklace",
        "gemstone-earrings",
        "silk-clutch",
        "boutique-sunglasses"
      ]
    },
    {
      "key": "dealership",
      "name": "Motor Row",
      "district": "downtown",
      "emoji": "🚗",
      "sells": []
    },
    {
      "key": "gym",
      "name": "Iron District Gym",
      "district": "downtown",
      "emoji": "💪",
      "sells": []
    }
  ],
  "JOBS": [
    {
      "key": "courier",
      "title": "Mule / Courier",
      "emoji": "🛵",
      "type": "contract",
      "pay": 40,
      "level": 1
    },
    {
      "key": "clerk",
      "title": "Front Cashier",
      "emoji": "🧾",
      "type": "shift",
      "pay": 50,
      "level": 1
    },
    {
      "key": "mechanic",
      "title": "Chop Shop Tech",
      "emoji": "🔩",
      "type": "hourly",
      "pay": 70,
      "level": 2
    },
    {
      "key": "teacher",
      "title": "Chem Professor",
      "emoji": "🧪",
      "type": "teacher",
      "pay": 80,
      "level": 3
    },
    {
      "key": "police",
      "title": "Dirty Beat Cop",
      "emoji": "🚓",
      "type": "police",
      "pay": 75,
      "level": 2
    },
    {
      "key": "dj",
      "title": "Club DJ",
      "emoji": "🎧",
      "type": "contract",
      "pay": 55,
      "level": 1
    },
    {
      "key": "designer",
      "title": "Graphic Designer",
      "emoji": "🎨",
      "type": "self_employed",
      "pay": 55,
      "level": 1
    },
    {
      "key": "reporter",
      "title": "City Reporter",
      "emoji": "📰",
      "type": "contract",
      "pay": 55,
      "level": 1
    },
    {
      "key": "chef",
      "title": "Kitchen Chef",
      "emoji": "🍳",
      "type": "shift",
      "pay": 55,
      "level": 1
    },
    {
      "key": "developer",
      "title": "Software Developer",
      "emoji": "💻",
      "type": "contract",
      "pay": 75,
      "level": 2
    },
    {
      "key": "medic",
      "title": "Community Medic",
      "emoji": "🩺",
      "type": "shift",
      "pay": 75,
      "level": 2
    },
    {
      "key": "entrepreneur",
      "title": "Small Business Manager",
      "emoji": "📊",
      "type": "self_employed",
      "pay": 75,
      "level": 2
    },
    {
      "key": "producer",
      "title": "Creative Producer",
      "emoji": "🎬",
      "type": "contract",
      "pay": 75,
      "level": 2
    },
    {
      "key": "politician",
      "title": "City Councillor",
      "emoji": "🏛️",
      "type": "appointment",
      "pay": 75,
      "level": 2
    },
    {
      "key": "dealer",
      "title": "Street Plug",
      "emoji": "💼",
      "type": "dealer",
      "pay": 0,
      "level": 2
    }
  ],
  "MISSIONS": [
    {
      "key": "coffee_run",
      "title": "Morning Sit-Down",
      "emoji": "☕",
      "boss": "Mama Rosalia",
      "item": "coffee",
      "quantity": 3,
      "to": "diner",
      "reward": 90,
      "xp": 60,
      "rep": 1,
      "level": 1,
      "minutes": 30,
      "heat": 0
    },
    {
      "key": "parts_drop",
      "title": "Midnight VIN Swap",
      "emoji": "🚗",
      "boss": "Vince \"The Wrench\"",
      "item": "parts",
      "quantity": 2,
      "to": "garage",
      "reward": 150,
      "xp": 90,
      "rep": 2,
      "level": 1,
      "minutes": 30,
      "heat": 0
    },
    {
      "key": "quiet_parcel",
      "title": "No-Name Courier",
      "emoji": "📦",
      "boss": "Gus \"The Broker\"",
      "item": "package",
      "quantity": 1,
      "to": "backroom",
      "reward": 260,
      "xp": 120,
      "rep": 3,
      "level": 2,
      "minutes": 15,
      "heat": 15
    },
    {
      "key": "night_market",
      "title": "After-Hours Pack",
      "emoji": "🌿",
      "boss": "Doc Heisenberg",
      "item": "greenleaf",
      "quantity": 3,
      "to": "pawn",
      "reward": 220,
      "xp": 110,
      "rep": 2,
      "level": 2,
      "minutes": 30,
      "heat": 12
    },
    {
      "key": "padding",
      "title": "Suit Up the Crew",
      "emoji": "🧥",
      "boss": "Mae \"The Tailor\"",
      "item": "jacket",
      "quantity": 1,
      "to": "garage",
      "reward": 240,
      "xp": 100,
      "rep": 2,
      "level": 2,
      "minutes": 30,
      "heat": 0
    },
    {
      "key": "poster",
      "title": "Block Party Poster",
      "emoji": "🎨",
      "boss": "Mae \"The Tailor\"",
      "item": null,
      "quantity": 1,
      "to": "pawn",
      "reward": 65,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "creative"
    },
    {
      "key": "dj_set",
      "title": "Diner DJ Set",
      "emoji": "🎧",
      "boss": "Mama Rosalia",
      "item": null,
      "quantity": 1,
      "to": "diner",
      "reward": 65,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "creative"
    },
    {
      "key": "city_story",
      "title": "Neighbourhood Feature",
      "emoji": "📰",
      "boss": "Sal the Clerk",
      "item": null,
      "quantity": 1,
      "to": "grocery",
      "reward": 60,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "communication"
    },
    {
      "key": "kitchen",
      "title": "Lunch Rush",
      "emoji": "🍳",
      "boss": "Mama Rosalia",
      "item": null,
      "quantity": 1,
      "to": "diner",
      "reward": 60,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "hospitality"
    },
    {
      "key": "tech_support",
      "title": "Fix the Till",
      "emoji": "💻",
      "boss": "Vince \"The Wrench\"",
      "item": null,
      "quantity": 1,
      "to": "garage",
      "reward": 90,
      "xp": 45,
      "rep": 1,
      "level": 2,
      "minutes": 15,
      "heat": 0,
      "skill": "technology"
    },
    {
      "key": "downtown_dispatch",
      "title": "Downtown Dispatch",
      "emoji": "🛵",
      "boss": "Dee the Mule",
      "item": null,
      "quantity": 1,
      "to": "diner",
      "reward": 60,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "logistics"
    },
    {
      "key": "office_errand",
      "title": "Office Errand",
      "emoji": "📋",
      "boss": "Dee the Mule",
      "item": null,
      "quantity": 1,
      "to": "bank",
      "reward": 55,
      "xp": 35,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "communication"
    },
    {
      "key": "inventory_check",
      "title": "Inventory Check",
      "emoji": "📦",
      "boss": "Gus \"The Broker\"",
      "item": null,
      "quantity": 1,
      "to": "hardware",
      "reward": 65,
      "xp": 40,
      "rep": 1,
      "level": 1,
      "minutes": 15,
      "heat": 0,
      "skill": "logistics"
    },
    {
      "key": "white_winter",
      "title": "White Christmas",
      "emoji": "❄️",
      "boss": "Gus \"The Broker\"",
      "item": "halo",
      "quantity": 2,
      "to": "diner",
      "reward": 540,
      "xp": 180,
      "rep": 5,
      "level": 3,
      "minutes": 20,
      "heat": 28
    },
    {
      "key": "crown_audience",
      "title": "The Crown’s Audience",
      "emoji": "♛",
      "boss": "Dante \"The Crown\" Moretti",
      "item": null,
      "quantity": 1,
      "to": "grocery",
      "reward": 220,
      "xp": 115,
      "rep": 4,
      "level": 5,
      "minutes": 15,
      "heat": 0,
      "skill": "communication"
    },
    {
      "key": "rey_accord",
      "title": "El Rey’s Accord",
      "emoji": "👑",
      "boss": "Rafael \"El Rey\" Varela",
      "item": null,
      "quantity": 1,
      "to": "garage",
      "reward": 300,
      "xp": 150,
      "rep": 5,
      "level": 7,
      "minutes": 15,
      "heat": 0,
      "skill": "communication"
    }
  ],
  "NPCS": [
    {
      "name": "Mama Rosalia",
      "emoji": "👵",
      "role": "boss",
      "district": "market",
      "level": 8
    },
    {
      "name": "Vince \"The Wrench\"",
      "emoji": "🛠️",
      "role": "boss",
      "district": "docks",
      "level": 10
    },
    {
      "name": "Gus \"The Broker\"",
      "emoji": "🕴️",
      "role": "boss",
      "district": "industrial",
      "level": 12
    },
    {
      "name": "Doc Heisenberg",
      "emoji": "🧪",
      "role": "boss",
      "district": "industrial",
      "level": 9
    },
    {
      "name": "Mae \"The Tailor\"",
      "emoji": "🕶️",
      "role": "boss",
      "district": "docks",
      "level": 11
    },
    {
      "name": "Detective Diaz",
      "emoji": "👮",
      "role": "police",
      "district": "downtown",
      "level": 5,
      "job": "police",
      "weapon": "baton"
    },
    {
      "name": "Officer Kline",
      "emoji": "🚔",
      "role": "police",
      "district": "market",
      "level": 4,
      "job": "police",
      "weapon": "baton"
    },
    {
      "name": "Slick Eddie",
      "emoji": "🎲",
      "role": "criminal",
      "district": "docks",
      "level": 2,
      "weapon": "knife"
    },
    {
      "name": "Nina \"Razor\"",
      "emoji": "🗡️",
      "role": "criminal",
      "district": "industrial",
      "level": 3,
      "weapon": "knife"
    },
    {
      "name": "Sal the Clerk",
      "emoji": "🧾",
      "role": "worker",
      "district": "market",
      "level": 1,
      "job": "clerk"
    },
    {
      "name": "Dee the Mule",
      "emoji": "🏍️",
      "role": "worker",
      "district": "downtown",
      "level": 1,
      "job": "courier"
    },
    {
      "name": "Tommy \"Two-Guns\"",
      "emoji": "🚬",
      "role": "criminal",
      "district": "downtown",
      "level": 4,
      "weapon": "pistol"
    },
    {
      "name": "Celeste \"The Ledger\"",
      "emoji": "📊",
      "role": "boss",
      "district": "downtown",
      "level": 8,
      "job": "entrepreneur",
      "artKey": "celeste-the-ledger"
    },
    {
      "name": "Elias Park",
      "emoji": "📰",
      "role": "worker",
      "district": "market",
      "level": 3,
      "job": "reporter",
      "artKey": "elias-park"
    },
    {
      "name": "Captain Vega",
      "emoji": "👮",
      "role": "police",
      "district": "industrial",
      "level": 6,
      "job": "police",
      "weapon": "baton",
      "artKey": "captain-vega"
    },
    {
      "name": "Rico \"Lucky\"",
      "emoji": "🎲",
      "role": "criminal",
      "district": "docks",
      "level": 4,
      "weapon": "brass-regent",
      "artKey": "rico-lucky"
    },
    {
      "name": "Dante \"The Crown\" Moretti",
      "emoji": "♛",
      "role": "kingpin",
      "district": "market",
      "level": 22,
      "weapon": "iron-sentinel",
      "artKey": "dante-the-crown-moretti",
      "crew": "The Crown Syndicate"
    },
    {
      "name": "Rafael \"El Rey\" Varela",
      "emoji": "👑",
      "role": "kingpin",
      "district": "docks",
      "level": 25,
      "weapon": "nightwatch-carbine",
      "artKey": "rafael-el-rey-varela",
      "crew": "Reyes International"
    }
  ],
  "PROPERTIES": [
    {
      "id": 1,
      "key": "market-loft",
      "name": "Market Loft",
      "district": "market",
      "price": 650,
      "rent": 24,
      "level": 2
    },
    {
      "id": 2,
      "key": "dock-lockup",
      "name": "Harbour Storage Unit",
      "district": "docks",
      "price": 950,
      "rent": 36,
      "level": 2
    },
    {
      "id": 3,
      "key": "downtown-suite",
      "name": "Civic Office Suite",
      "district": "downtown",
      "price": 1600,
      "rent": 60,
      "level": 3
    },
    {
      "id": 4,
      "key": "foundry-workshop",
      "name": "Foundry Workshop Unit",
      "district": "industrial",
      "price": 2300,
      "rent": 85,
      "level": 4
    }
  ]
};
