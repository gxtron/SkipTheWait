const DEMO_MINUTE_MS = 1800;
const CONFIRM_DELAY_MS = 3200;
const SERVE_BUFFER_MS = 2200;
const ORDER_SCHEMA_VERSION = 2;
const STORAGE_KEY = "skipTheWaitCurrentOrder";
const DEMO_FLAG_KEY = "skipTheWaitDemoState";
const USER_LOCATION = { lat: 52.52055, lng: 13.40145, label: "Dein Standort" };

const CUISINE_META = {
  Pizza: { color: "#ef6f49", icon: "\uD83C\uDF55" },
  Sushi: { color: "#2f9d72", icon: "\uD83C\uDF63" },
  Burger: { color: "#d17d2c", icon: "\uD83C\uDF54" },
  Indisch: { color: "#cf5c49", icon: "\uD83C\uDF5B" },
  Vegetarisch: { color: "#6e9743", icon: "\uD83E\uDD57" }
};

const PACE_MODES = {
  express: {
    label: "Express",
    note: "Getr\u00e4nke sofort, Hauptgang kurz nach Check-in."
  },
  balanced: {
    label: "Balanced",
    note: "Entspannter Flow mit klarem Abstand zwischen den G\u00e4ngen nach dem Setzen."
  },
  dinner: {
    label: "Dinner Flow",
    note: "L\u00e4nger sitzen, Hauptgang und Dessert auf Abruf."
  }
};

const PAYMENT_METHODS = [
  { id: "cash", label: "Bar" },
  { id: "apple-pay", label: "Apple Pay" },
  { id: "google-pay", label: "Google Pay" }
];

const FLOOR_TEMPLATE = [
  { id: "T1", x: 16, y: 22, zone: "Fenster", shape: "round" },
  { id: "T2", x: 34, y: 22, zone: "Fenster", shape: "round" },
  { id: "T3", x: 54, y: 20, zone: "Fenster", shape: "rect" },
  { id: "T4", x: 77, y: 22, zone: "Bar", shape: "round" },
  { id: "T5", x: 19, y: 45, zone: "Lounge", shape: "round" },
  { id: "T6", x: 42, y: 45, zone: "Lounge", shape: "rect" },
  { id: "T7", x: 64, y: 45, zone: "K\u00fcche", shape: "round" },
  { id: "T8", x: 84, y: 45, zone: "K\u00fcche", shape: "rect" },
  { id: "T9", x: 16, y: 72, zone: "Garden", shape: "rect" },
  { id: "T10", x: 39, y: 72, zone: "Garden", shape: "rect" },
  { id: "T11", x: 63, y: 72, zone: "Eingang", shape: "round" },
  { id: "T12", x: 84, y: 72, zone: "Eingang", shape: "rect" }
];

const FOOD_IMAGE_LIBRARY = {
  "blood-orange-soda": "assets/blood-orange-soda.jpg",
  "burrata-starter": "assets/burrata-starter.jpg",
  "spicy-salami": "assets/spicy-salami.jpg",
  "pilz-truffle-slice": "assets/pilz-truffle-slice.jpg",
  "matcha-lemon": "assets/matcha-lemon.jpg",
  "veggie-crunch-roll": "assets/veggie-crunch-roll.jpg",
  "salmon-signature-set": "assets/salmon-signature-set.jpg",
  "spicy-tuna-bowl": "assets/spicy-tuna-bowl.jpg",
  "ginger-cola": "assets/ginger-cola.jpg",
  "loaded-fries": "assets/loaded-fries.jpg",
  "smash-double": "assets/smash-double.jpg",
  "crispy-chicken": "assets/crispy-chicken.jpg",
  "tiramisu-cloud": "assets/tiramisu-cloud.jpg",
  "mochi-trio": "assets/mochi-trio.jpg",
  "chocolate-sundae": "assets/chocolate-sundae.jpg"
};

function createFoodImage(title, emoji, topColor, bottomColor) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${topColor}" />
          <stop offset="100%" stop-color="${bottomColor}" />
        </linearGradient>
      </defs>
      <rect width="320" height="220" rx="30" fill="url(#bg)"/>
      <circle cx="254" cy="56" r="52" fill="rgba(255,255,255,0.16)"/>
      <circle cx="68" cy="170" r="68" fill="rgba(255,255,255,0.10)"/>
      <text x="28" y="80" font-size="72">${emoji}</text>
      <text x="28" y="154" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="white">${title}</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getFoodImage(key, title, emoji, topColor, bottomColor) {
  return FOOD_IMAGE_LIBRARY[key] || createFoodImage(title, emoji, topColor, bottomColor);
}

function withFloorLayout(tables) {
  return tables.map((table, index) => ({
    ...FLOOR_TEMPLATE[index],
    ...table
  }));
}

function buildRestaurants() {
  return [
    {
      id: "forno-alto",
      name: "Forno Alto",
      cuisine: "Pizza",
      rating: 4.8,
      price: "$$",
      prepMinutes: 14,
      availability: true,
      etaHint: "5-10 Min vor Ankunft",
      timeSaved: 28,
      queueMins: 21,
      kitchenLoad: 62,
      seatAvailability: 7,
      nextRush: "19:15 - 20:00",
      coordinates: [52.5219, 13.4047],
      description: "Steinofenpizza mit schneller Vorbereitungslogik f\u00fcr Lunch und Pre-Order-Service.",
      banner: "linear-gradient(135deg, #d96445, #f1a65f)",
      combo: {
        label: "Investor Story Combo",
        items: ["Blood Orange Soda", "Burrata Starter", "Spicy Salami", "Tiramisu Cloud"],
        note: "Zeigt Sofort-Gang, Vorspeise, Hauptgang und ein Dessert auf Abruf."
      },
      menu: [
        { id: "fa-1", name: "Blood Orange Soda", description: "Hausgemachte Soda mit Rosmarin.", price: 4.8, allergens: "-", course: "drink", image: getFoodImage("blood-orange-soda", "Blood Orange Soda", "\uD83E\uDD64", "#f07e56", "#b5412f") },
        { id: "fa-2", name: "Burrata Starter", description: "Tomaten, Burrata, Basilikum\u00f6l, Crostini.", price: 9.5, allergens: "G, M", course: "starter", image: getFoodImage("burrata-starter", "Burrata Starter", "\uD83E\uDD57", "#f3c26a", "#d56247") },
        { id: "fa-3", name: "Spicy Salami", description: "Fenchelsalami, Chili-Honig, Pecorino.", price: 14.5, allergens: "G, M", course: "main", image: getFoodImage("spicy-salami", "Spicy Salami", "\uD83C\uDF55", "#d45f47", "#7c2c22") },
        { id: "fa-4", name: "Pilz Truffle Slice", description: "Waldpilze, Tr\u00fcffelcreme, Rucola.", price: 15.0, allergens: "G, M", course: "main", image: getFoodImage("pilz-truffle-slice", "Pilz Truffle Slice", "\uD83C\uDF55", "#7c6a50", "#2f241d") },
        { id: "fa-5", name: "Tiramisu Cloud", description: "Mascarponecreme, Espresso-Biskuit, Kakaostaub.", price: 7.4, allergens: "G, M, E", course: "dessert", image: getFoodImage("tiramisu-cloud", "Tiramisu Cloud", "\uD83C\uDF70", "#8d5c49", "#3b241d") }
      ],
      tables: withFloorLayout([
        { id: "T1", capacity: 2, status: "available" },
        { id: "T2", capacity: 2, status: "reserved" },
        { id: "T3", capacity: 4, status: "occupied" },
        { id: "T4", capacity: 2, status: "available" },
        { id: "T5", capacity: 2, status: "available" },
        { id: "T6", capacity: 6, status: "reserved" },
        { id: "T7", capacity: 2, status: "available" },
        { id: "T8", capacity: 4, status: "occupied" },
        { id: "T9", capacity: 4, status: "available" },
        { id: "T10", capacity: 6, status: "available" },
        { id: "T11", capacity: 2, status: "reserved" },
        { id: "T12", capacity: 4, status: "available" }
      ])
    },
    {
      id: "mizu-atelier",
      name: "Mizu Atelier",
      cuisine: "Sushi",
      rating: 4.7,
      price: "$$$",
      prepMinutes: 18,
      availability: true,
      etaHint: "10-15 Min vor Ankunft",
      timeSaved: 23,
      queueMins: 18,
      kitchenLoad: 55,
      seatAvailability: 5,
      nextRush: "20:00 - 21:00",
      coordinates: [52.5198, 13.3968],
      description: "Pr\u00e4zises Sushi-Konzept mit klarer Taktung und elegantem Dine-in-Flow.",
      banner: "linear-gradient(135deg, #267d69, #7ad7b5)",
      combo: {
        label: "Date Night Pace",
        items: ["Matcha Lemon", "Veggie Crunch Roll", "Salmon Signature Set", "Mochi Trio"],
        note: "Demonstriert einen weicheren Ablauf mit anschlie\u00dfendem Hauptgang und Dessert."
      },
      menu: [
        { id: "ma-1", name: "Matcha Lemon", description: "Hausgemachte Matcha-Limo.", price: 5.2, allergens: "-", course: "drink", image: getFoodImage("matcha-lemon", "Matcha Lemon", "\uD83E\uDD64", "#86d6a5", "#2e6551") },
        { id: "ma-2", name: "Veggie Crunch Roll", description: "Avocado, Gurke, Tempura-Onion.", price: 13.5, allergens: "G, S", course: "starter", image: getFoodImage("veggie-crunch-roll", "Veggie Crunch Roll", "\uD83C\uDF63", "#5fc39d", "#235f53") },
        { id: "ma-3", name: "Salmon Signature Set", description: "8 Nigiri, 6 Maki, Yuzu-Mayo.", price: 18.9, allergens: "F, S, E", course: "main", image: getFoodImage("salmon-signature-set", "Salmon Signature Set", "\uD83C\uDF63", "#f48b67", "#275c63") },
        { id: "ma-4", name: "Spicy Tuna Bowl", description: "Sushi-Reis, Tuna, Edamame, Sesam.", price: 16.8, allergens: "F, S", course: "main", image: getFoodImage("spicy-tuna-bowl", "Spicy Tuna Bowl", "\uD83C\uDF5A", "#e26760", "#2d3e58") },
        { id: "ma-5", name: "Mochi Trio", description: "Yuzu, schwarze Sesamcreme und Himbeer-Mochi.", price: 8.2, allergens: "M, S", course: "dessert", image: getFoodImage("mochi-trio", "Mochi Trio", "\uD83C\uDF61", "#d7a4c8", "#6d436e") }
      ],
      tables: withFloorLayout([
        { id: "T1", capacity: 2, status: "reserved" },
        { id: "T2", capacity: 2, status: "available" },
        { id: "T3", capacity: 4, status: "available" },
        { id: "T4", capacity: 4, status: "occupied" },
        { id: "T5", capacity: 2, status: "available" },
        { id: "T6", capacity: 6, status: "occupied" },
        { id: "T7", capacity: 2, status: "available" },
        { id: "T8", capacity: 4, status: "reserved" },
        { id: "T9", capacity: 4, status: "available" },
        { id: "T10", capacity: 6, status: "available" },
        { id: "T11", capacity: 2, status: "reserved" },
        { id: "T12", capacity: 4, status: "available" }
      ])
    },
    {
      id: "grillwerk-mitte",
      name: "Grillwerk Mitte",
      cuisine: "Burger",
      rating: 4.5,
      price: "$$",
      prepMinutes: 12,
      availability: true,
      etaHint: "5 Min vor Ankunft",
      timeSaved: 31,
      queueMins: 24,
      kitchenLoad: 68,
      seatAvailability: 9,
      nextRush: "18:30 - 19:20",
      coordinates: [52.5249, 13.3972],
      description: "Schneller Casual-Dining-Flow mit hoher Frequenz und perfektem Express-Use-Case.",
      banner: "linear-gradient(135deg, #8b4f2d, #dc9a4e)",
      combo: {
        label: "Express Combo",
        items: ["Ginger Cola", "Loaded Fries", "Smash Double", "Chocolate Sundae"],
        note: "Maximiert Zeitersparnis mit direktem Getr\u00e4nk und optionalem Dessert nach dem Hauptgang."
      },
      menu: [
        { id: "gm-1", name: "Ginger Cola", description: "Cola mit Ingwer und Limette.", price: 4.6, allergens: "-", course: "drink", image: getFoodImage("ginger-cola", "Ginger Cola", "\uD83E\uDD64", "#e18c42", "#56301b") },
        { id: "gm-2", name: "Loaded Fries", description: "Parmesan, Aioli, Fr\u00fchlingslauch.", price: 5.9, allergens: "M, E", course: "starter", image: getFoodImage("loaded-fries", "Loaded Fries", "\uD83C\uDF5F", "#edc265", "#bc5b2e") },
        { id: "gm-3", name: "Smash Double", description: "Dry-aged Beef, Cheddar, Zwiebeljam.", price: 13.9, allergens: "G, M", course: "main", image: getFoodImage("smash-double", "Smash Double", "\uD83C\uDF54", "#b45d2f", "#43251b") },
        { id: "gm-4", name: "Crispy Chicken", description: "Buttermilk Chicken, Pickles, Ranch.", price: 12.9, allergens: "G, M, E", course: "main", image: getFoodImage("crispy-chicken", "Crispy Chicken", "\uD83C\uDF57", "#d99646", "#6b381d") },
        { id: "gm-5", name: "Chocolate Sundae", description: "Vanilleeis, Brownie-Crumble, Salzkaramell und Schokosauce.", price: 6.8, allergens: "M, E, G", course: "dessert", image: getFoodImage("chocolate-sundae", "Chocolate Sundae", "\uD83C\uDF68", "#7c4a31", "#26150f") }
      ],
      tables: withFloorLayout([
        { id: "T1", capacity: 2, status: "available" },
        { id: "T2", capacity: 2, status: "available" },
        { id: "T3", capacity: 4, status: "available" },
        { id: "T4", capacity: 4, status: "reserved" },
        { id: "T5", capacity: 2, status: "occupied" },
        { id: "T6", capacity: 6, status: "available" },
        { id: "T7", capacity: 2, status: "reserved" },
        { id: "T8", capacity: 4, status: "available" },
        { id: "T9", capacity: 4, status: "occupied" },
        { id: "T10", capacity: 6, status: "available" },
        { id: "T11", capacity: 2, status: "available" },
        { id: "T12", capacity: 4, status: "available" }
      ])
    }
  ];
}

const RESTAURANTS = buildRestaurants();

function formatPrice(value) {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(value);
}

function formatCountdown(ms) {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const seconds = String(safe % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function getRestaurantById(id) {
  return RESTAURANTS.find((restaurant) => restaurant.id === id) || null;
}

function getCourseLabel(course) {
  return {
    drink: "Getr\u00e4nk",
    starter: "Vorspeise",
    main: "Hauptgang",
    dessert: "Dessert"
  }[course] || "Gang";
}

function getCourseIcon(course) {
  return {
    drink: "\u2615",
    starter: "\uD83E\uDD57",
    main: "\uD83C\uDF7D",
    dessert: "\uD83C\uDF6E"
  }[course] || "\u2022";
}

function getPlanOptions(course) {
  if (course === "drink") {
    return [
      { value: "now", label: "Sofort servieren" },
      { value: "arrival", label: "Beim Check-in" },
      { value: "plus5", label: "5 Min nach Check-in" }
    ];
  }

  if (course === "starter") {
    return [
      { value: "arrival", label: "Direkt nach Check-in" },
      { value: "plus5", label: "5 Min nach Check-in" },
      { value: "request", label: "Auf Abruf" }
    ];
  }

  return [
    { value: "arrival", label: "Nach Check-in starten" },
    { value: "plus5", label: "5 Min nach Check-in" },
    { value: "request", label: "Auf Abruf" }
  ];
}

function getDefaultPlan(course, paceMode) {
  if (paceMode === "express") {
    if (course === "drink") return "now";
    if (course === "starter") return "arrival";
    return "plus5";
  }

  if (paceMode === "dinner") {
    if (course === "drink") return "arrival";
    if (course === "starter") return "plus5";
    return "request";
  }

  if (course === "drink") return "now";
  if (course === "starter") return "arrival";
  return "plus5";
}

function getPlanLabel(course, plan) {
  const option = getPlanOptions(course).find((entry) => entry.value === plan);
  return option ? option.label : "Geplant";
}

function getPaymentLabel(id) {
  const payment = PAYMENT_METHODS.find((entry) => entry.id === id);
  return payment ? payment.label : "Unbekannt";
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function haversineKm(from, to) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildRouteToRestaurant(restaurant) {
  const target = { lat: restaurant.coordinates[0], lng: restaurant.coordinates[1] };
  const distanceKm = haversineKm(USER_LOCATION, target);
  const walkMinutes = Math.max(3, Math.round(distanceKm * 13));
  const bikeMinutes = Math.max(2, Math.round(distanceKm * 4.5));
  const useBike = distanceKm > 0.9;
  const timeMinutes = useBike ? bikeMinutes : walkMinutes;
  const modeLabel = useBike ? "mit dem Rad" : "zu Fu\u00df";

  const viaOne = [
    USER_LOCATION.lat + (target.lat - USER_LOCATION.lat) * 0.32,
    USER_LOCATION.lng + 0.0014
  ];
  const viaTwo = [
    USER_LOCATION.lat + (target.lat - USER_LOCATION.lat) * 0.68,
    target.lng - 0.0009
  ];

  return {
    distanceKm: Number(distanceKm.toFixed(1)),
    timeMinutes,
    modeLabel,
    label: `Schnellste Route: ${timeMinutes} Min ${modeLabel}`,
    path: [
      [USER_LOCATION.lat, USER_LOCATION.lng],
      viaOne,
      viaTwo,
      restaurant.coordinates
    ]
  };
}

function createInitialOrderDraft() {
  return {
    version: ORDER_SCHEMA_VERSION,
    restaurantId: null,
    createdAt: null,
    etaMinutes: null,
    arrivalTimestamp: null,
    checkedInAt: null,
    paymentMethod: "cash",
    paceMode: "balanced",
    reservation: null,
    items: [],
    courseRequests: null,
    route: null,
    statusNote: "Noch nicht aufgegeben"
  };
}

function buildOrderItemId(itemId) {
  return `${itemId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createOrderItem(itemId, quantity, plan, overrides = {}) {
  return {
    id: overrides.id || buildOrderItemId(itemId),
    itemId,
    quantity: Math.max(1, Number(quantity) || 1),
    plan: plan || "arrival",
    addedAt: overrides.addedAt || Date.now(),
    releasedAt: overrides.releasedAt || null
  };
}

function getLegacyReleaseAt(order, itemId) {
  if (!order || !order.courseRequests) return null;
  const restaurant = getRestaurantById(order.restaurantId);
  const menuItem = restaurant ? restaurant.menu.find((item) => item.id === itemId) : null;
  if (!menuItem) return null;
  if (menuItem.course === "dessert") return order.courseRequests.dessert || null;
  if (menuItem.course === "main") return order.courseRequests.main || null;
  return null;
}

function normalizeOrder(order) {
  if (!order || typeof order !== "object") return null;

  const draft = createInitialOrderDraft();
  const normalized = {
    ...draft,
    ...order
  };

  normalized.version = ORDER_SCHEMA_VERSION;
  normalized.items = Array.isArray(order.items)
    ? order.items
      .filter((entry) => entry && entry.itemId)
      .map((entry) => createOrderItem(
        entry.itemId,
        entry.quantity,
        entry.plan,
        {
          id: entry.id,
          addedAt: entry.addedAt || order.createdAt,
          releasedAt: entry.releasedAt || (entry.plan === "request" ? getLegacyReleaseAt(order, entry.itemId) : null)
        }
      ))
    : [];
  normalized.courseRequests = null;

  return normalized;
}

function saveOrder(order) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeOrder(order)));
}

function loadOrder() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return normalizeOrder(JSON.parse(raw));
  } catch (error) {
    return null;
  }
}

function clearOrder() {
  localStorage.removeItem(STORAGE_KEY);
}

function saveDemoFlag(data) {
  localStorage.setItem(DEMO_FLAG_KEY, JSON.stringify(data));
}

function loadDemoFlag() {
  const raw = localStorage.getItem(DEMO_FLAG_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function clearDemoFlag() {
  localStorage.removeItem(DEMO_FLAG_KEY);
}

function getItemPrepMs(item, restaurant) {
  const factor = {
    drink: 0.2,
    starter: 0.45,
    main: 0.92,
    dessert: 0.5
  }[item.course] || 0.5;
  return Math.max(2200, Math.round(restaurant.prepMinutes * factor * DEMO_MINUTE_MS));
}

function getArrivalReference(order) {
  return order.arrivalTimestamp || null;
}

function getServiceStartReference(order) {
  return order.checkedInAt || null;
}

function getItemTriggerAt(order, entry) {
  const serviceStartAt = getServiceStartReference(order);

  if (entry.plan === "now") {
    return order.createdAt ? order.createdAt + CONFIRM_DELAY_MS : null;
  }

  if (entry.plan === "arrival") {
    return serviceStartAt;
  }

  if (entry.plan === "plus5") {
    return serviceStartAt ? serviceStartAt + 5 * DEMO_MINUTE_MS : null;
  }

  if (entry.plan === "request") {
    return serviceStartAt ? entry.releasedAt || null : null;
  }

  return null;
}

function buildOrderFlow(order) {
  const restaurant = getRestaurantById(order.restaurantId);
  if (!restaurant) {
    return {
      restaurant: null,
      items: [],
      statuses: [],
      nextMilestone: null,
      headline: "Keine aktive Bestellung",
      canRequestMain: false,
      canRequestDessert: false
    };
  }

  const now = Date.now();
  const confirmAt = order.createdAt ? order.createdAt + CONFIRM_DELAY_MS : null;
  const arrivalAt = getArrivalReference(order);

  const items = order.items.map((entry) => {
    const menuItem = restaurant.menu.find((item) => item.id === entry.itemId);
    if (!menuItem) {
      return null;
    }

    const triggerAt = getItemTriggerAt(order, entry);
    const prepMs = getItemPrepMs(menuItem, restaurant);
    const readyAt = triggerAt ? triggerAt + prepMs : null;
    const servedAt = readyAt ? readyAt + SERVE_BUFFER_MS : null;
    const started = Boolean(triggerAt && now >= triggerAt);
    const locked = Boolean(started || (servedAt && now >= servedAt));

    let status = "Wartet";
    let tone = "waiting";
    if (confirmAt && now < confirmAt) {
      status = "Bestellung wird angenommen";
      tone = "pending";
    } else if (!triggerAt) {
      status = entry.plan === "request"
        ? (order.checkedInAt ? "Wartet auf Abruf" : "Check-in fehlt")
        : (order.checkedInAt ? "Wartet auf Startfenster" : "Wartet auf Check-in");
      tone = "waiting";
    } else if (now < triggerAt) {
      status = "Eingeplant";
      tone = "planned";
    } else if (readyAt && now < readyAt) {
      status = "In Zubereitung";
      tone = "active";
    } else if (servedAt && now < servedAt) {
      status = "Bereit zum Servieren";
      tone = "ready";
    } else if (servedAt && now >= servedAt) {
      status = "Am Tisch";
      tone = "done";
    }

    return {
      ...entry,
      ...menuItem,
      orderItemId: entry.id,
      triggerAt,
      readyAt,
      servedAt,
      status,
      tone,
      started,
      locked
    };
  }).filter(Boolean);

  const startedCount = items.filter((item) => item.started).length;
  const activeCount = items.filter((item) => item.tone === "active").length;
  const readyToServeCount = items.filter((item) => item.tone === "ready").length;
  const servedCount = items.filter((item) => item.tone === "done").length;
  const readyCount = readyToServeCount + servedCount;
  const pendingRequestCounts = {
    main: items.filter((item) => item.course === "main" && item.plan === "request" && !item.releasedAt).length,
    dessert: items.filter((item) => item.course === "dessert" && item.plan === "request" && !item.releasedAt).length
  };
  const pendingRequestTotal = pendingRequestCounts.main + pendingRequestCounts.dessert;

  const nextMilestones = [];
  if (confirmAt && now < confirmAt) {
    nextMilestones.push({ label: "Bestellung best\u00e4tigt", at: confirmAt });
  }
  if (order.arrivalTimestamp && !order.checkedInAt && now < order.arrivalTimestamp) {
    nextMilestones.push({ label: "Ankunft", at: arrivalAt });
  }
  items.forEach((item) => {
    if (item.triggerAt && now < item.triggerAt) {
      nextMilestones.push({ label: `${item.name} startet`, at: item.triggerAt });
    }
    if (item.readyAt && now < item.readyAt) {
      nextMilestones.push({ label: `${item.name} bereit`, at: item.readyAt });
    }
    if (item.servedAt && now < item.servedAt) {
      nextMilestones.push({ label: `${item.name} am Tisch`, at: item.servedAt });
    }
  });
  nextMilestones.sort((left, right) => left.at - right.at);

  const canRequestMain = Boolean(order.checkedInAt && pendingRequestCounts.main);
  const canRequestDessert = Boolean(order.checkedInAt && pendingRequestCounts.dessert);

  const statuses = [
    {
      title: "Bestellung best\u00e4tigt",
      done: Boolean(confirmAt && now >= confirmAt),
      active: Boolean(order.createdAt && confirmAt && now < confirmAt),
      label: confirmAt && now >= confirmAt ? "Restaurant hat Timing akzeptiert" : "Restaurant pr\u00fcft Timing und Tisch"
    },
    {
      title: "ETA geplant",
      done: Boolean(order.arrivalTimestamp),
      active: Boolean(order.createdAt && !order.arrivalTimestamp),
      label: order.arrivalTimestamp
        ? (order.checkedInAt ? "Ankunft war geplant, Gast ist bereits da" : `${order.etaMinutes} Min bis Ankunft`)
        : "Noch keine ETA"
    },
    {
      title: "Check-in",
      done: Boolean(order.checkedInAt),
      active: Boolean(confirmAt && now >= confirmAt && !order.checkedInAt),
      label: order.checkedInAt ? "Gast ist vor Ort und Service kann live reagieren" : "Vor Ort den Besuch best\u00e4tigen"
    },
    {
      title: "K\u00fcche l\u00e4uft",
      done: startedCount > 0,
      active: Boolean(order.checkedInAt && startedCount === 0 && items.length > 0),
      label: startedCount
        ? `${startedCount}/${items.length} Positionen gestartet`
        : pendingRequestTotal
          ? `${pendingRequestTotal} Positionen warten auf Freigabe`
          : order.checkedInAt
            ? "Startet jetzt nach Gang-Timing"
            : "Wartet auf Check-in"
    },
    {
      title: "Servierbereit",
      done: readyCount > 0,
      active: Boolean(startedCount > 0 && readyCount === 0),
      label: readyCount ? `${readyCount}/${items.length} bereit oder bereits serviert` : "Noch nichts servierbereit"
    },
    {
      title: "Alles am Tisch",
      done: servedCount === items.length && items.length > 0,
      active: servedCount > 0 && servedCount < items.length,
      label: items.length ? `${servedCount}/${items.length} serviert` : "Keine Positionen"
    }
  ];

  const completedSteps = statuses.filter((status) => status.done).length;
  const activeSteps = statuses.filter((status) => status.active).length;
  const progressPercent = Math.min(
    100,
    Math.round(((completedSteps + activeSteps * 0.45) / statuses.length) * 100)
  );

  let headline = "Noch nicht aufgegeben";
  if (order.createdAt) {
    headline = "Unterwegs";
  }
  if (order.checkedInAt) {
    headline = "Vor Ort";
  }
  if (activeCount > 0) {
    headline = "In Zubereitung";
  }
  if (readyToServeCount > 0) {
    headline = "Bereit zum Servieren";
  }
  if (servedCount === items.length && items.length > 0) {
    headline = "Komplett serviert";
  }

  return {
    restaurant,
    items,
    statuses,
    nextMilestone: nextMilestones[0] || null,
    headline,
    progressPercent,
    readyCount,
    activeCount,
    readyToServeCount,
    servedCount,
    startedCount,
    pendingRequestCounts,
    pendingRequestTotal,
    canRequestMain,
    canRequestDessert,
    now
  };
}
