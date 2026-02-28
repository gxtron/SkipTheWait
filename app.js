const state = {
  filters: {
    search: "",
    cuisine: "Alle",
    minRating: 0,
    onlyAvailable: false,
    sort: "recommended"
  },
  selectedRestaurantId: null,
  cart: {},
  itemPlans: {},
  paceMode: "balanced",
  reservation: null,
  partySize: 2,
  bookingTime: "In 15 Minuten",
  seatPreference: "Fenster",
  etaMinutes: null,
  paymentMethod: null,
  demo: {
    running: false,
    token: 0,
    timers: [],
    collapsed: false
  }
};

const seatPreferences = ["Fenster", "Ruhig", "Bar", "Schneller Exit"];
const timeOptions = ["In 15 Minuten", "In 30 Minuten", "Heute 19:00", "Heute 19:30"];

const dom = {
  heroMetrics: document.getElementById("hero-metrics"),
  searchInput: document.getElementById("search-input"),
  cuisineFilter: document.getElementById("cuisine-filter"),
  ratingFilter: document.getElementById("rating-filter"),
  sortFilter: document.getElementById("sort-filter"),
  availabilityFilter: document.getElementById("availability-filter"),
  resultsBadge: document.getElementById("results-badge"),
  restaurantList: document.getElementById("restaurant-list"),
  restaurantPanel: document.getElementById("restaurant-panel"),
  reservationPanel: document.getElementById("reservation-panel"),
  checkoutPanel: document.getElementById("checkout-panel-inner"),
  routeOverlay: document.getElementById("route-overlay"),
  mapFallback: document.getElementById("map-fallback"),
  demoDock: document.getElementById("demo-dock"),
  demoToggle: document.getElementById("demo-toggle"),
  demoStatus: document.getElementById("demo-status"),
  demoStart: document.getElementById("demo-start"),
  demoStop: document.getElementById("demo-stop"),
  demoReset: document.getElementById("demo-reset"),
  toast: document.getElementById("toast"),
  demoCursor: document.getElementById("demo-cursor"),
  demoRipple: document.getElementById("demo-ripple")
};

let map = null;
let restaurantMarkers = [];
let routeLine = null;
let userMarker = null;

function getSelectedRestaurant() {
  return getRestaurantById(state.selectedRestaurantId);
}

function setDemoDockCollapsed(collapsed) {
  state.demo.collapsed = collapsed;
  dom.demoDock.classList.toggle("is-collapsed", collapsed);
  dom.demoToggle.textContent = collapsed ? "Erweitern" : "Minimieren";
  dom.demoToggle.setAttribute("aria-expanded", String(!collapsed));
}

function clearDemoTimers() {
  state.demo.timers.forEach((timerId) => clearTimeout(timerId));
  state.demo.timers = [];
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timerId = setTimeout(resolve, ms);
    state.demo.timers.push(timerId);
  });
}

function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("show");
  clearTimeout(dom.toast.hideTimer);
  dom.toast.hideTimer = setTimeout(() => dom.toast.classList.remove("show"), 2200);
}

function filteredRestaurants() {
  const search = state.filters.search.trim().toLowerCase();
  return RESTAURANTS
    .filter((restaurant) => {
      const matchCuisine = state.filters.cuisine === "Alle" || restaurant.cuisine === state.filters.cuisine;
      const matchRating = restaurant.rating >= state.filters.minRating;
      const matchAvailability = !state.filters.onlyAvailable || restaurant.availability;
      const matchSearch = !search
        || restaurant.name.toLowerCase().includes(search)
        || restaurant.cuisine.toLowerCase().includes(search)
        || restaurant.menu.some((item) => item.name.toLowerCase().includes(search));

      return matchCuisine && matchRating && matchAvailability && matchSearch;
    })
    .sort((left, right) => {
      if (state.filters.sort === "timeSaved") return right.timeSaved - left.timeSaved;
      if (state.filters.sort === "prep") return left.prepMinutes - right.prepMinutes;
      if (state.filters.sort === "rating") return right.rating - left.rating;
      return (right.rating * 12 + right.timeSaved) - (left.rating * 12 + left.timeSaved);
    });
}

function getCartItems(restaurant) {
  if (!restaurant) return [];
  return restaurant.menu
    .map((item) => ({
      ...item,
      quantity: state.cart[item.id] || 0,
      plan: state.itemPlans[item.id] || getDefaultPlan(item.course, state.paceMode)
    }))
    .filter((item) => item.quantity > 0);
}

function getCartTotal(restaurant) {
  return getCartItems(restaurant).reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function showDemoCursor(visible) {
  dom.demoCursor.classList.toggle("visible", visible);
  dom.demoRipple.classList.toggle("visible", visible);
}

function moveDemoCursorTo(x, y) {
  dom.demoCursor.style.left = `${x}px`;
  dom.demoCursor.style.top = `${y}px`;
  dom.demoRipple.style.left = `${x}px`;
  dom.demoRipple.style.top = `${y}px`;
}

function clickDemoCursor() {
  dom.demoCursor.classList.remove("clicking");
  dom.demoRipple.classList.remove("clicking");
  void dom.demoCursor.offsetWidth;
  dom.demoCursor.classList.add("clicking");
  dom.demoRipple.classList.add("clicking");
}

async function focusDemoTarget(selector) {
  for (let attempt = 0; attempt < 18; attempt += 1) {
    const element = document.querySelector(selector);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      await sleep(800);
      const rect = element.getBoundingClientRect();
      moveDemoCursorTo(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await sleep(750);
      return element;
    }
    await sleep(180);
  }
  return null;
}

function renderHeroMetrics(list) {
  const avgSaved = list.length ? Math.round(list.reduce((sum, restaurant) => sum + restaurant.timeSaved, 0) / list.length) : 0;
  const freeTables = list.reduce((sum, restaurant) => sum + restaurant.tables.filter((table) => table.status === "available").length, 0);
  const readyMenus = list.reduce((sum, restaurant) => sum + restaurant.menu.length, 0);

  dom.heroMetrics.innerHTML = `
    <div class="hero-metric">
      <span>Durchschnittliche Zeitersparnis</span>
      <strong>${avgSaved} Min</strong>
      <span>gegen&uuml;ber klassischem Bestellablauf</span>
    </div>
    <div class="hero-metric">
      <span>Freie Tische jetzt</span>
      <strong>${freeTables}</strong>
      <span>mit Sitzlagen wie Fenster, Bar oder Lounge</span>
    </div>
    <div class="hero-metric">
      <span>Gerichte mit Timing</span>
      <strong>${readyMenus}</strong>
      <span>Gang f&uuml;r Gang takbar statt nur als Gesamtbestellung</span>
    </div>
  `;
}

function renderCuisineOptions() {
  const cuisines = ["Alle"].concat(Object.keys(CUISINE_META));
  dom.cuisineFilter.innerHTML = cuisines.map((cuisine) => `<option value="${cuisine}">${cuisine}</option>`).join("");
}

function renderRestaurantList(restaurants) {
  if (!restaurants.length) {
    dom.restaurantList.innerHTML = `<div class="empty-card"><div><strong>Keine Treffer</strong><p>Bitte Filter anpassen.</p></div></div>`;
    dom.resultsBadge.textContent = "0 Treffer";
    return;
  }
  dom.resultsBadge.textContent = `${restaurants.length} Treffer`;
  dom.restaurantList.innerHTML = restaurants.map((restaurant) => {
    const route = buildRouteToRestaurant(restaurant);
    const meta = CUISINE_META[restaurant.cuisine];
    return `
      <article class="restaurant-card ${restaurant.id === state.selectedRestaurantId ? "active" : ""}" data-restaurant-id="${restaurant.id}">
        <div class="restaurant-head">
          <div style="display:flex; gap:14px; align-items:center;">
            <div class="kitchen-icon" style="background:${meta.color}">${meta.icon}</div>
            <div>
              <h3>${restaurant.name}</h3>
              <div class="list-meta">
                <span>${restaurant.cuisine}</span>
                <span>${restaurant.price}</span>
                <span>${restaurant.rating.toFixed(1)} Sterne</span>
              </div>
            </div>
          </div>
          <div class="badge ${restaurant.availability ? "positive" : "warning"}">${route.timeMinutes} Min ${route.modeLabel}</div>
        </div>
        <div class="list-badges">
          <span class="badge positive">${restaurant.timeSaved} Min schneller</span>
          <span class="badge">${restaurant.prepMinutes} Min Prep</span>
          <span class="badge warning">${route.distanceKm} km Route</span>
        </div>
      </article>
    `;
  }).join("");

  dom.restaurantList.querySelectorAll("[data-restaurant-id]").forEach((card) => {
    card.addEventListener("click", () => selectRestaurant(card.dataset.restaurantId));
  });
}

function renderRestaurantPanel() {
  const restaurant = getSelectedRestaurant();
  if (!restaurant) {
    dom.routeOverlay.innerHTML = `
      <strong>Noch kein Restaurant gew&auml;hlt</strong>
      <span>Klicke links auf einen Eintrag, um Route und Details zu sehen.</span>
    `;
    dom.restaurantPanel.innerHTML = `<div class="empty-card"><div><strong>Kein Restaurant aktiv</strong><p>W&auml;hle links ein Restaurant aus.</p></div></div>`;
    return;
  }

  const route = buildRouteToRestaurant(restaurant);
  dom.routeOverlay.innerHTML = `
    <strong>${route.label}</strong>
    <span>${route.distanceKm} km \u2022 Start bei ${USER_LOCATION.label}</span>
  `;

  dom.restaurantPanel.innerHTML = `
    <div class="detail-content">
      <div class="detail-banner" style="background:${restaurant.banner}">
        <div class="tag-row">
          <span class="tag">${restaurant.cuisine}</span>
          <span class="tag">${restaurant.price}</span>
          <span class="tag">${restaurant.rating.toFixed(1)} Sterne</span>
        </div>
        <div>
          <div class="eyebrow" style="color:rgba(255,255,255,0.76)">Restaurant Detail</div>
          <h2>${restaurant.name}</h2>
          <p class="banner-copy">${restaurant.description}</p>
        </div>
        <div class="detail-meta">
          <span>${route.label}</span>
          <span>${restaurant.prepMinutes} Min Vorbereitung</span>
          <span>${restaurant.etaHint}</span>
        </div>
      </div>

      <div class="insight-grid">
        <div class="insight-card">
          <div class="eyebrow">Schnellste Route</div>
          <strong>${route.timeMinutes} Min</strong>
          <p>${route.modeLabel} ab deinem Demo-Standort.</p>
        </div>
        <div class="insight-card">
          <div class="eyebrow">Service-Nutzen</div>
          <strong>${restaurant.timeSaved} Min schneller</strong>
          <p>Vom Setzen bis zum ersten Gericht.</p>
        </div>
        <div class="insight-card">
          <div class="eyebrow">N&auml;chster Rush</div>
          <strong>${restaurant.nextRush}</strong>
          <p>Die Pre-Order vermeidet Bestellstau in diesem Fenster.</p>
        </div>
      </div>
    </div>
  `;
}

function getSeatPreferenceMatch(table) {
  if (state.seatPreference === "Fenster") return table.zone === "Fenster" || table.zone === "Garden";
  if (state.seatPreference === "Ruhig") return table.zone === "Lounge" || table.zone === "Garden";
  if (state.seatPreference === "Bar") return table.zone === "Bar";
  return table.zone === "Eingang";
}

function renderReservationPanel() {
  const restaurant = getSelectedRestaurant();
  if (!restaurant) {
    dom.reservationPanel.innerHTML = `<div class="empty-card"><div><strong>Noch keine Tischplanung</strong><p>W&auml;hle zuerst ein Restaurant, dann erscheinen Floor Map und Tischauswahl.</p></div></div>`;
    return;
  }

  dom.reservationPanel.innerHTML = `
    <div class="section-title">
      <div>
        <div class="eyebrow">Tischreservierung</div>
        <h2>Wirkliche Floor Map</h2>
        <p>Du siehst jetzt direkt, wo du sitzt und was zu deiner Pr&auml;ferenz passt.</p>
      </div>
    </div>
    <div class="table-actions">
      ${[2, 4, 6].map((size) => `<button class="chip ${state.partySize === size ? "active" : ""}" data-party-size="${size}">${size} Personen</button>`).join("")}
    </div>
    <div class="table-actions top-gap">
      ${timeOptions.map((option) => `<button class="chip ${state.bookingTime === option ? "active" : ""}" data-booking-time="${option}">${option}</button>`).join("")}
    </div>
    <div class="table-actions top-gap">
      ${seatPreferences.map((preference) => `<button class="chip ${state.seatPreference === preference ? "active" : ""}" data-seat-preference="${preference}">${preference}</button>`).join("")}
    </div>
    <div class="floor-map">
      <div class="floor-zone zone-window">Fensterfront</div>
      <div class="floor-zone zone-bar">Bar</div>
      <div class="floor-zone zone-lounge">Lounge</div>
      <div class="floor-zone zone-kitchen">K&uuml;che</div>
      <div class="floor-zone zone-garden">Garden</div>
      <div class="floor-zone zone-entry">Eingang</div>
      ${restaurant.tables.map((table) => `
        <button
          class="floor-table ${table.status} ${table.shape} ${state.reservation && state.reservation.tableId === table.id ? "user-selected" : ""} ${getSeatPreferenceMatch(table) ? "recommended" : ""}"
          data-table-id="${table.id}"
          style="left:${table.x}%; top:${table.y}%"
          ${table.status !== "available" ? "disabled" : ""}
        >
          <span>${table.id}</span>
          <small>${table.capacity}er</small>
          <em>${table.zone}</em>
        </button>
      `).join("")}
    </div>
    <div class="table-legend">
      <span><i class="dot legend-available"></i> verf&uuml;gbar</span>
      <span><i class="dot legend-reserved"></i> reserviert</span>
      <span><i class="dot legend-occupied"></i> belegt</span>
      <span><i class="dot legend-recommended"></i> empfohlen</span>
    </div>
    <div class="reservation-summary">
      ${state.reservation
        ? `<span class="reservation-pill">Tisch ${state.reservation.tableId} \u2022 ${state.reservation.partySize} Personen \u2022 ${state.reservation.time} \u2022 ${state.reservation.zone}</span>`
        : `<div class="empty-card compact-empty"><div><strong>Noch kein Tisch gew&auml;hlt</strong><p>Reserviere einen Tisch, bevor du den Checkout abschlie&szlig;t.</p></div></div>`}
    </div>
  `;

  dom.reservationPanel.querySelectorAll("[data-party-size]").forEach((button) => {
    button.addEventListener("click", () => {
      state.partySize = Number(button.dataset.partySize);
      renderReservationPanel();
    });
  });
  dom.reservationPanel.querySelectorAll("[data-booking-time]").forEach((button) => {
    button.addEventListener("click", () => {
      state.bookingTime = button.dataset.bookingTime;
      renderReservationPanel();
    });
  });
  dom.reservationPanel.querySelectorAll("[data-seat-preference]").forEach((button) => {
    button.addEventListener("click", () => {
      state.seatPreference = button.dataset.seatPreference;
      renderReservationPanel();
    });
  });
  dom.reservationPanel.querySelectorAll("[data-table-id]").forEach((button) => {
    button.addEventListener("click", () => reserveTable(button.dataset.tableId));
  });
}

function renderCheckoutPanel() {
  const restaurant = getSelectedRestaurant();
  if (!restaurant) {
    dom.checkoutPanel.innerHTML = `<div class="empty-card"><div><strong>Checkout wartet auf Auswahl</strong><p>W&auml;hle zuerst ein Restaurant aus, um Gerichte, ETA und Zahlung zu planen.</p></div></div>`;
    return;
  }
  const cartItems = getCartItems(restaurant);
  const total = getCartTotal(restaurant);
  const readyToCheckout = cartItems.length && state.reservation && state.etaMinutes && state.paymentMethod;
  const requestCount = cartItems.filter((item) => item.plan === "request").length;
  const arrivalCount = cartItems.filter((item) => item.plan === "arrival").length;
  const plusFiveCount = cartItems.filter((item) => item.plan === "plus5").length;

  dom.checkoutPanel.innerHTML = `
    <div class="section-title">
      <div>
        <div class="eyebrow">Bestellliste & Checkout</div>
        <h2>Erst ETA w&auml;hlen, dann Bestellung aufgeben</h2>
        <p>Die Bestellung wird nicht sofort ausgel&ouml;st. Sie geht erst mit ETA und Zahlungsart auf die Status-Seite.</p>
      </div>
    </div>

    <div class="pace-card">
      <div>
        <div class="eyebrow">Gang-Modus</div>
        <strong>Wie schnell soll der Service laufen?</strong>
      </div>
      <div class="pace-switch">
        ${Object.entries(PACE_MODES).map(([key, mode]) => `
          <button class="pace-pill ${state.paceMode === key ? "active" : ""}" data-pace-mode="${key}">
            <span>${mode.label}</span>
            <small>${mode.note}</small>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="menu-list">
      ${restaurant.menu.map((item) => `
        <article class="menu-item">
          <div class="menu-media">
            <img src="${item.image}" alt="${item.name}">
            <div class="menu-hover-preview"><img src="${item.image}" alt="${item.name} Preview"></div>
          </div>
          <div class="menu-body">
            <div class="menu-topline">
              <span class="course-pill">${getCourseIcon(item.course)} ${getCourseLabel(item.course)}</span>
              <span class="price-pill">${formatPrice(item.price)}</span>
            </div>
            <h3>${item.name}</h3>
            <p>${item.description}</p>
            <div class="list-meta">
              <span>Allergene: ${item.allergens}</span>
            </div>
            ${(state.cart[item.id] || 0) > 0 ? `
              <div class="plan-field">
                <label>Wann soll das kommen?</label>
                <select data-plan-item="${item.id}">
                  ${getPlanOptions(item.course).map((option) => `
                    <option value="${option.value}" ${(state.itemPlans[item.id] || getDefaultPlan(item.course, state.paceMode)) === option.value ? "selected" : ""}>${option.label}</option>
                  `).join("")}
                </select>
              </div>
            ` : ""}
          </div>
          <div class="qty-control">
            <button class="mini-btn" data-qty-action="decrease" data-item-id="${item.id}">-</button>
            <span class="qty-value">${state.cart[item.id] || 0}</span>
            <button class="mini-btn" data-qty-action="increase" data-item-id="${item.id}">+</button>
          </div>
        </article>
      `).join("")}
    </div>

    <div class="checkout-shell">
      <div class="status-card">
        <div class="eyebrow">Bestellliste</div>
        <strong>${cartItems.length ? `${cartItems.length} Positionen` : "Noch leer"}</strong>
        <div class="cart-lines">
          ${cartItems.length
            ? cartItems.map((item) => `
              <div class="cart-line">
                <div>
                  <strong>${item.quantity}x ${item.name}</strong>
                  <p>${getPlanLabel(item.course, item.plan)}</p>
                </div>
                <strong>${formatPrice(item.price * item.quantity)}</strong>
              </div>
            `).join("")
            : `<div class="empty-card compact-empty"><div><p>W&auml;hle mindestens ein Gericht.</p></div></div>`}
        </div>
        <div class="cart-summary">
          <span>Gesamt</span>
          <span>${formatPrice(total)}</span>
        </div>
        <p class="checkout-note">
          ${requestCount
            ? `${requestCount} Positionen warten sp\u00e4ter auf manuellen Abruf auf der Status-Seite.`
            : arrivalCount || plusFiveCount
              ? `${arrivalCount} Positionen starten nach Check-in, ${plusFiveCount} mit 5 Minuten Abstand danach.`
              : "Alle gew\u00e4hlten Positionen laufen ohne sp\u00e4teren Abruf."}
        </p>
      </div>

      <div class="checkout-card">
        <div class="eyebrow">Schritt 1: ETA</div>
        <div class="eta-grid">
          ${[5, 10, 15].map((minutes) => `<button class="eta-btn ${state.etaMinutes === minutes ? "active" : ""}" data-eta="${minutes}">Ich komme in ${minutes} Min</button>`).join("")}
        </div>

        <div class="eyebrow top-gap">Schritt 2: Zahlungsart</div>
        <div class="payment-grid">
          ${PAYMENT_METHODS.map((payment) => `<button class="payment-pill ${state.paymentMethod === payment.id ? "active" : ""}" data-payment-method="${payment.id}">${payment.label}</button>`).join("")}
        </div>

        <div class="checkout-summary">
          <div><span>Tisch</span><strong>${state.reservation ? `${state.reservation.tableId} • ${state.reservation.zone}` : "Noch keiner"}</strong></div>
          <div><span>ETA</span><strong>${state.etaMinutes ? `${state.etaMinutes} Min` : "Pflichtfeld"}</strong></div>
          <div><span>Payment</span><strong>${state.paymentMethod ? getPaymentLabel(state.paymentMethod) : "Pflichtfeld"}</strong></div>
        </div>

        <button class="btn wide-btn" id="submit-order" ${!readyToCheckout ? "disabled" : ""}>Bestellung mit ETA aufgeben</button>
        <p class="checkout-note">Nach dem Klick wechselst du auf die Status-Seite. Dort sind Check-in, Abruf und Nachbestellung verf&uuml;gbar.</p>
      </div>
    </div>
  `;

  dom.checkoutPanel.querySelectorAll("[data-qty-action]").forEach((button) => {
    button.addEventListener("click", () => adjustCartItem(button.dataset.itemId, button.dataset.qtyAction));
  });
  dom.checkoutPanel.querySelectorAll("[data-plan-item]").forEach((select) => {
    select.addEventListener("change", () => {
      state.itemPlans[select.dataset.planItem] = select.value;
      renderCheckoutPanel();
    });
  });
  dom.checkoutPanel.querySelectorAll("[data-pace-mode]").forEach((button) => {
    button.addEventListener("click", () => applyPaceMode(button.dataset.paceMode));
  });
  dom.checkoutPanel.querySelectorAll("[data-eta]").forEach((button) => {
    button.addEventListener("click", () => {
      state.etaMinutes = Number(button.dataset.eta);
      renderCheckoutPanel();
    });
  });
  dom.checkoutPanel.querySelectorAll("[data-payment-method]").forEach((button) => {
    button.addEventListener("click", () => {
      state.paymentMethod = button.dataset.paymentMethod;
      renderCheckoutPanel();
    });
  });
  document.getElementById("submit-order").addEventListener("click", submitOrder);
}

function applyPaceMode(mode) {
  state.paceMode = mode;
  const restaurant = getSelectedRestaurant();
  if (restaurant) {
    getCartItems(restaurant).forEach((item) => {
      state.itemPlans[item.id] = getDefaultPlan(item.course, state.paceMode);
    });
  }
  renderCheckoutPanel();
}

function adjustCartItem(itemId, action) {
  const restaurant = getSelectedRestaurant();
  if (!restaurant) return;
  const item = restaurant.menu.find((entry) => entry.id === itemId);
  if (!item) return;
  const current = state.cart[itemId] || 0;
  const next = action === "increase" ? current + 1 : Math.max(0, current - 1);
  if (next === 0) {
    delete state.cart[itemId];
    delete state.itemPlans[itemId];
  } else {
    state.cart[itemId] = next;
    state.itemPlans[itemId] = state.itemPlans[itemId] || getDefaultPlan(item.course, state.paceMode);
  }
  renderCheckoutPanel();
}

function reserveTable(tableId) {
  const restaurant = getSelectedRestaurant();
  const table = restaurant.tables.find((entry) => entry.id === tableId);
  if (!table || table.status !== "available") return;
  if (table.capacity < state.partySize) {
    toast(`Tisch ${table.id} ist zu klein f\u00fcr ${state.partySize} Personen.`);
    return;
  }
  state.reservation = {
    tableId: table.id,
    partySize: state.partySize,
    time: state.bookingTime,
    zone: table.zone
  };
  renderReservationPanel();
  renderCheckoutPanel();
  toast(`Tisch ${table.id} reserviert.`);
}

function buildOrderPayload() {
  const restaurant = getSelectedRestaurant();
  const route = buildRouteToRestaurant(restaurant);
  return {
    version: ORDER_SCHEMA_VERSION,
    restaurantId: restaurant.id,
    createdAt: Date.now(),
    etaMinutes: state.etaMinutes,
    arrivalTimestamp: Date.now() + state.etaMinutes * DEMO_MINUTE_MS,
    checkedInAt: null,
    paymentMethod: state.paymentMethod,
    paceMode: state.paceMode,
    reservation: state.reservation,
    items: getCartItems(restaurant).map((item) => createOrderItem(item.id, item.quantity, item.plan)),
    route,
    statusNote: "Bestellung aufgegeben"
  };
}

function submitOrder() {
  const restaurant = getSelectedRestaurant();
  if (!restaurant) return;
  const items = getCartItems(restaurant);
  if (!items.length || !state.reservation || !state.etaMinutes || !state.paymentMethod) {
    toast("Bitte Gerichte, Tisch, ETA und Zahlungsart ausw\u00e4hlen.");
    return;
  }

  const order = buildOrderPayload();
  saveOrder(order);
  window.location.href = "status.html";
}

function selectRestaurant(id) {
  if (!id || id === state.selectedRestaurantId) return;
  state.selectedRestaurantId = id;
  state.cart = {};
  state.itemPlans = {};
  state.reservation = null;
  state.etaMinutes = null;
  state.paymentMethod = null;
  renderAll();
}

function renderAll() {
  const list = filteredRestaurants();
  if (state.selectedRestaurantId && !list.find((restaurant) => restaurant.id === state.selectedRestaurantId)) {
    state.selectedRestaurantId = null;
    state.cart = {};
    state.itemPlans = {};
    state.reservation = null;
    state.etaMinutes = null;
    state.paymentMethod = null;
  }
  renderHeroMetrics(list);
  renderRestaurantList(list);
  renderRestaurantPanel();
  renderReservationPanel();
  renderCheckoutPanel();
  updateMap(list);
}

function createUserMarker() {
  return L.marker([USER_LOCATION.lat, USER_LOCATION.lng], {
    icon: L.divIcon({
      className: "",
      html: `<div class="user-location"><span></span></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    })
  });
}

function createRestaurantMarker(restaurant) {
  const meta = CUISINE_META[restaurant.cuisine];
  return L.marker(restaurant.coordinates, {
    icon: L.divIcon({
      className: "",
      html: `<div class="marker-pin" style="background:${meta.color}">${meta.icon}</div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 44]
    })
  });
}

function updateMap(list) {
  if (!map) return;

  restaurantMarkers.forEach((marker) => map.removeLayer(marker));
  restaurantMarkers = [];

  list.forEach((restaurant) => {
    const marker = createRestaurantMarker(restaurant);
    marker.addTo(map);
    marker.on("click", () => selectRestaurant(restaurant.id));
    marker.bindTooltip(`${restaurant.name}`, { direction: "top", offset: [0, -18] });
    restaurantMarkers.push(marker);
  });

  if (routeLine) {
    map.removeLayer(routeLine);
    routeLine = null;
  }
  const selectedRestaurant = getSelectedRestaurant();
  if (selectedRestaurant) {
    const route = buildRouteToRestaurant(selectedRestaurant);
    routeLine = L.polyline(route.path, {
      color: "#4b8dff",
      weight: 5,
      opacity: 0.9,
      dashArray: "10 12"
    }).addTo(map);
    map.fitBounds(L.latLngBounds(route.path).pad(0.24));
  } else if (restaurantMarkers.length) {
    const bounds = L.latLngBounds(list.map((restaurant) => restaurant.coordinates));
    bounds.extend([USER_LOCATION.lat, USER_LOCATION.lng]);
    map.fitBounds(bounds.pad(0.18));
  }
}

function initMap() {
  if (!window.L) {
    dom.mapFallback.style.display = "block";
    return;
  }
  map = L.map("map", { zoomControl: false, scrollWheelZoom: true }).setView([52.521, 13.402], 14);
  L.control.zoom({ position: "topright" }).addTo(map);
  const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  tileLayer.on("tileerror", () => {
    dom.mapFallback.style.display = "block";
  });
  tileLayer.addTo(map);
  userMarker = createUserMarker();
  userMarker.addTo(map).bindTooltip(USER_LOCATION.label, { permanent: false, direction: "top", offset: [0, -10] });
}

function bindStaticEvents() {
  document.querySelectorAll("[data-scroll-target]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.scrollTarget);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  dom.searchInput.addEventListener("input", (event) => {
    state.filters.search = event.target.value.trim();
    renderAll();
  });
  dom.cuisineFilter.addEventListener("change", (event) => {
    state.filters.cuisine = event.target.value;
    renderAll();
  });
  dom.ratingFilter.addEventListener("change", (event) => {
    state.filters.minRating = Number(event.target.value);
    renderAll();
  });
  dom.sortFilter.addEventListener("change", (event) => {
    state.filters.sort = event.target.value;
    renderAll();
  });
  dom.availabilityFilter.addEventListener("change", (event) => {
    state.filters.onlyAvailable = event.target.checked;
    renderAll();
  });
  dom.demoToggle.addEventListener("click", () => {
    setDemoDockCollapsed(!state.demo.collapsed);
  });
  dom.demoStart.addEventListener("click", startDemoMode);
  dom.demoStop.addEventListener("click", stopDemoMode);
  dom.demoReset.addEventListener("click", () => {
    stopDemoMode();
    clearOrder();
    clearDemoFlag();
    window.location.reload();
  });
}

async function startDemoMode() {
  if (state.demo.running) return;
  setDemoDockCollapsed(false);
  state.demo.running = true;
  state.demo.token += 1;
  const token = state.demo.token;
  showDemoCursor(true);
  dom.demoStatus.textContent = "Demo l\u00e4uft: Karte, Route, Checkout und Seitenwechsel werden sichtbar abgespielt.";

  const steps = [
    { selector: '[data-restaurant-id="forno-alto"]', action: () => selectRestaurant("forno-alto"), label: "Restaurant wird ausgew\u00e4hlt." },
    { selector: '[data-table-id="T1"]', action: () => reserveTable("T1"), label: "Fensterplatz wird reserviert." },
    { selector: '[data-pace-mode="dinner"]', action: () => applyPaceMode("dinner"), label: "Service wird auf Dinner Flow gesetzt." },
    { selector: '#checkout-panel .mini-btn[data-qty-action="increase"][data-item-id="fa-1"]', action: () => adjustCartItem("fa-1", "increase"), label: "Getr\u00e4nk kommt in die Bestellliste." },
    { selector: '#checkout-panel .mini-btn[data-qty-action="increase"][data-item-id="fa-2"]', action: () => adjustCartItem("fa-2", "increase"), label: "Starter wird in die Bestellliste gelegt." },
    { selector: '#checkout-panel .mini-btn[data-qty-action="increase"][data-item-id="fa-3"]', action: () => adjustCartItem("fa-3", "increase"), label: "Hauptgang wird hinzugef\u00fcgt." },
    { selector: '[data-eta="10"]', action: () => { state.etaMinutes = 10; renderCheckoutPanel(); }, label: "ETA wird gesetzt." },
    { selector: '[data-payment-method="apple-pay"]', action: () => { state.paymentMethod = "apple-pay"; renderCheckoutPanel(); }, label: "Apple Pay wird gew\u00e4hlt." },
    { selector: '#submit-order', action: () => { saveDemoFlag({ autoContinue: true }); submitOrder(); }, label: "Bestellung wird aufgegeben und zur Status-Seite gewechselt." }
  ];

  for (const step of steps) {
    if (!state.demo.running || state.demo.token !== token) return;
    dom.demoStatus.textContent = step.label;
    const target = await focusDemoTarget(step.selector);
    if (!target || !state.demo.running || state.demo.token !== token) return;
    clickDemoCursor();
    await sleep(320);
    step.action();
    await sleep(1500);
  }
}

function stopDemoMode() {
  clearDemoTimers();
  state.demo.running = false;
  state.demo.token += 1;
  showDemoCursor(false);
  dom.demoStatus.textContent = "Demo gestoppt.";
}

function init() {
  renderCuisineOptions();
  bindStaticEvents();
  initMap();
  renderAll();
}

init();
