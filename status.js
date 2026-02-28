const dom = {
  heroMetrics: document.getElementById("status-hero-metrics"),
  main: document.getElementById("status-main"),
  side: document.getElementById("status-side"),
  toast: document.getElementById("toast"),
  demoCursor: document.getElementById("demo-cursor"),
  demoRipple: document.getElementById("demo-ripple")
};

let order = loadOrder();
let refreshHandle = null;
let demoTimers = [];
let demoRunning = false;

function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("show");
  clearTimeout(dom.toast.hideTimer);
  dom.toast.hideTimer = setTimeout(() => dom.toast.classList.remove("show"), 2200);
}

function clearDemoTimers() {
  demoTimers.forEach((timerId) => clearTimeout(timerId));
  demoTimers = [];
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timerId = setTimeout(resolve, ms);
    demoTimers.push(timerId);
  });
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
      await sleep(700);
      const rect = element.getBoundingClientRect();
      moveDemoCursorTo(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await sleep(650);
      return element;
    }
    await sleep(180);
  }
  return null;
}

function saveAndRender() {
  saveOrder(order);
  render();
}

function getRestaurantForOrder() {
  return order ? getRestaurantById(order.restaurantId) : null;
}

function getCourseReleaseLabel(course, count) {
  const label = course === "dessert" ? "Dessert" : "Hauptgang";
  return count === 1 ? label : `${label}-Positionen`;
}

function getItemClockLabel(item, now) {
  if (item.tone === "planned" && item.triggerAt) return formatCountdown(item.triggerAt - now);
  if (item.tone === "active" && item.readyAt) return formatCountdown(item.readyAt - now);
  if (item.tone === "ready" && item.servedAt) return formatCountdown(item.servedAt - now);
  if (item.tone === "done") return "am Tisch";
  if (item.plan === "request" && !item.releasedAt) return "manuell";
  if ((item.plan === "arrival" || item.plan === "plus5") && !order.checkedInAt) return "check-in";
  if (item.plan === "arrival" || item.plan === "plus5") return "wartet";
  return "--:--";
}

function getItemHint(item) {
  if (item.tone === "pending") return "Restaurant best\u00e4tigt gerade Bestellung und Timing.";
  if (item.tone === "planned") return "Start ist bereits eingeplant.";
  if (item.tone === "active") return "K\u00fcche arbeitet daran.";
  if (item.tone === "ready") return "Service bringt es gleich.";
  if (item.tone === "done") return "Bereits serviert.";
  if (item.plan === "request") {
    return item.status === "Check-in fehlt"
      ? "Abruf wird erst nach Check-in freigeschaltet."
      : "Wartet auf manuellen Abruf.";
  }
  return order.checkedInAt ? "Wartet auf sein Startfenster." : "Startet erst nach dem Check-in.";
}

function getActionHint(flow) {
  if (!order.checkedInAt) {
    return `Check-in ist noch offen. Danach starten die eingeplanten Gänge automatisch und Abrufgerichte lassen sich freigeben.`;
  }
  if (flow.pendingRequestTotal) {
    return `${flow.pendingRequestTotal} Positionen warten aktuell auf manuellen Abruf.`;
  }
  if (flow.readyToServeCount) {
    return `${flow.readyToServeCount} Positionen sind servierbereit.`;
  }
  if (flow.activeCount) {
    return `${flow.activeCount} Positionen sind in der K\u00fcche.`;
  }
  return "Kein manueller Eingriff n\u00f6tig. Der Rest l\u00e4uft nach Timing.";
}

function canEditPlan(item) {
  return !item.locked && item.tone !== "active" && item.tone !== "ready" && item.tone !== "done";
}

function getOrderTotal(flow) {
  return flow.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function checkIn() {
  if (!order || order.checkedInAt) return;
  const now = Date.now();
  order.checkedInAt = now;
  order.statusNote = order.arrivalTimestamp && now < order.arrivalTimestamp
    ? "Gast fr\u00fch eingecheckt"
    : "Gast eingecheckt";
  saveAndRender();
  toast("Check-in erfolgt.");
}

function requestCourse(course) {
  if (!order) return;
  if (!order.checkedInAt) {
    toast("Erst einchecken, dann Abruf ausl\u00f6sen.");
    return;
  }

  const restaurant = getRestaurantForOrder();
  if (!restaurant) return;

  const releasableEntries = order.items.filter((entry) => {
    const menuItem = restaurant.menu.find((item) => item.id === entry.itemId);
    return menuItem && menuItem.course === course && entry.plan === "request" && !entry.releasedAt;
  });

  if (!releasableEntries.length) {
    toast(`Kein ${course === "dessert" ? "Dessert" : "Hauptgang"} wartet auf Abruf.`);
    return;
  }

  const releaseAt = Date.now();
  releasableEntries.forEach((entry) => {
    entry.releasedAt = releaseAt;
  });

  order.statusNote = `${releasableEntries.length} ${getCourseReleaseLabel(course, releasableEntries.length)} freigegeben`;
  saveAndRender();
  toast(`${getCourseReleaseLabel(course, releasableEntries.length)} freigegeben.`);
}

function addReorderItem(itemId) {
  if (!order) return;
  const restaurant = getRestaurantForOrder();
  const menuItem = restaurant ? restaurant.menu.find((item) => item.id === itemId) : null;
  if (!menuItem) return;

  const plan = menuItem.course === "main" || menuItem.course === "dessert"
    ? "request"
    : getDefaultPlan(menuItem.course, order.paceMode);

  order.items.push(createOrderItem(itemId, 1, plan));
  order.statusNote = `${menuItem.name} nachbestellt`;
  saveAndRender();
  toast(`${menuItem.name} nachbestellt.`);
}

function updatePlan(orderItemId, plan) {
  if (!order) return;
  const flow = buildOrderFlow(order);
  const renderedItem = flow.items.find((item) => item.orderItemId === orderItemId);
  if (!renderedItem) return;

  if (!canEditPlan(renderedItem)) {
    toast("Timing l\u00e4sst sich nach Start nicht mehr \u00e4ndern.");
    render();
    return;
  }

  const entry = order.items.find((item) => item.id === orderItemId);
  if (!entry) return;

  entry.plan = plan;
  entry.releasedAt = null;
  order.statusNote = `${renderedItem.name}: Timing aktualisiert`;
  saveAndRender();
}

function renderEmpty() {
  dom.heroMetrics.innerHTML = "";
  dom.main.innerHTML = `
    <div class="journey-empty">
      <div class="journey-empty-copy">
        <div class="eyebrow">Keine Bestellung aktiv</div>
        <h2>Noch keine Vor-Ort-Bestellung vorhanden</h2>
        <p>Gehe zur Auswahlseite zur\u00fcck, w\u00e4hle ETA und Payment und gib die Bestellung dort auf.</p>
      </div>
      <a class="btn inline-link" href="index.html">Zur Auswahl</a>
    </div>
  `;
  dom.side.innerHTML = "";
}

function renderHeroMetrics(flow) {
  const nextLabel = flow.nextMilestone ? formatCountdown(flow.nextMilestone.at - flow.now) : "--:--";
  const openReleaseLabel = flow.pendingRequestTotal ? `${flow.pendingRequestTotal} offen` : "Keine";

  dom.heroMetrics.innerHTML = `
    <div class="hero-metric">
      <span>N\u00e4chster Meilenstein</span>
      <strong>${nextLabel}</strong>
      <span>${flow.nextMilestone ? flow.nextMilestone.label : "Kein offener Schritt"}</span>
    </div>
    <div class="hero-metric">
      <span>Serviert / gesamt</span>
      <strong>${flow.servedCount}/${flow.items.length}</strong>
      <span>${flow.readyToServeCount} weitere Positionen sind servierbereit</span>
    </div>
    <div class="hero-metric">
      <span>Offene Abrufe</span>
      <strong>${openReleaseLabel}</strong>
      <span>${order.checkedInAt ? "kann direkt ausgel\u00f6st werden" : "werden nach Check-in verf\u00fcgbar"}</span>
    </div>
  `;
}

function renderMain(flow) {
  const nextCountdown = flow.nextMilestone ? formatCountdown(flow.nextMilestone.at - flow.now) : "--:--";
  const laneLabels = {
    now: { title: "Sofort", subtitle: "Start direkt nach Bestellbest\u00e4tigung" },
    arrival: { title: "Nach Check-in", subtitle: "Startet erst, wenn der Gast wirklich da ist" },
    plus5: { title: "5 Min danach", subtitle: "Mit bewusstem Abstand nach dem Check-in" },
    request: { title: "Auf Abruf", subtitle: "Startet erst nach manuellem Freigeben" }
  };

  dom.main.innerHTML = `
    <div class="journey-header">
      <div>
        <div class="eyebrow">Live Status</div>
        <h2>${flow.restaurant.name}</h2>
        <p>${order.statusNote}. Die Seite zeigt jetzt klar, was automatisch l\u00e4uft und was noch eine Aktion braucht.</p>
      </div>
      <div class="journey-badge">${flow.headline}</div>
    </div>

    <div class="journey-hero-card">
      <div class="countdown-orb">
        <div class="countdown-ring" style="--ring:${flow.progressPercent}%">
          <div class="countdown-core">
            <small>N\u00e4chster Schritt</small>
            <strong>${nextCountdown}</strong>
            <span>${flow.nextMilestone ? flow.nextMilestone.label : "Tracking aktiv"}</span>
          </div>
        </div>
        <div>
          <div class="eyebrow">Live Actions</div>
          <h3>${flow.nextMilestone ? flow.nextMilestone.label : "Status stabil"}</h3>
          <p>${getActionHint(flow)}</p>
          <div class="journey-actions">
            <button class="btn" id="checkin-btn" ${order.checkedInAt ? "disabled" : ""}>Check-in</button>
            <button class="ghost-btn journey-secondary" id="request-main-btn" ${flow.canRequestMain ? "" : "disabled"}>Hauptgang freigeben</button>
            <button class="ghost-btn journey-secondary" id="request-dessert-btn" ${flow.canRequestDessert ? "" : "disabled"}>Dessert freigeben</button>
          </div>
        </div>
      </div>

      <div class="journey-mini-stats">
        <div class="journey-stat">
          <span>Tisch</span>
          <strong>${order.reservation.tableId}</strong>
        </div>
        <div class="journey-stat">
          <span>Route</span>
          <strong>${order.route.timeMinutes} Min</strong>
        </div>
        <div class="journey-stat">
          <span>ETA</span>
          <strong>${order.checkedInAt ? "Vor Ort" : `${order.etaMinutes} Min`}</strong>
        </div>
        <div class="journey-stat">
          <span>Abrufe offen</span>
          <strong>${flow.pendingRequestTotal}</strong>
        </div>
      </div>
    </div>

    <div class="journey-stream">
      ${flow.statuses.map((status) => `
        <div class="stream-item ${status.done ? "done" : ""} ${status.active ? "active" : ""}">
          <div class="stream-dot"></div>
          <div>
            <strong>${status.title}</strong>
            <p>${status.label}</p>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="lane-grid">
      ${["now", "arrival", "plus5", "request"].map((lane) => {
        const laneItems = flow.items.filter((item) => item.plan === lane);
        return `
          <div class="lane-card">
            <div class="lane-head">
              <strong>${laneLabels[lane].title}</strong>
              <span>${laneLabels[lane].subtitle}</span>
            </div>
            ${laneItems.length ? laneItems.map((item) => `
              <div class="lane-item tone-${item.tone}">
                <div>
                  <strong>${item.quantity}x ${item.name}</strong>
                  <p>${item.status}. ${getItemHint(item)}</p>
                </div>
                <span>${getItemClockLabel(item, flow.now)}</span>
              </div>
            `).join("") : `<div class="lane-empty">Keine Position in dieser Timing-Lane</div>`}
          </div>
        `;
      }).join("")}
    </div>

    <div class="status-order-board">
      <div class="section-title">
        <div>
          <div class="eyebrow">Bestellung</div>
          <h2>Positionen live</h2>
        </div>
      </div>
      <div class="menu-list compact-menu-list">
        ${flow.items.map((item) => `
          <article class="menu-item compact-status-item">
            <div class="menu-media small-thumb">
              <img src="${item.image}" alt="${item.name}">
            </div>
            <div class="menu-body">
              <div class="menu-topline">
                <span class="course-pill">${getCourseIcon(item.course)} ${getCourseLabel(item.course)}</span>
                <span class="price-pill">${formatPrice(item.price * item.quantity)}</span>
              </div>
              <h3>${item.quantity}x ${item.name}</h3>
              <p>${item.status}. ${getItemHint(item)}</p>
              <div class="plan-field">
                <label>Gang-Timing</label>
                <select data-status-plan="${item.orderItemId}" ${canEditPlan(item) ? "" : "disabled"}>
                  ${getPlanOptions(item.course).map((option) => `
                    <option value="${option.value}" ${item.plan === option.value ? "selected" : ""}>${option.label}</option>
                  `).join("")}
                </select>
              </div>
              <small class="status-plan-note">${canEditPlan(item) ? "Vor Start anpassbar." : "Nach Start gesperrt."}</small>
            </div>
          </article>
        `).join("")}
      </div>
    </div>
  `;

  document.getElementById("checkin-btn").addEventListener("click", checkIn);
  document.getElementById("request-main-btn").addEventListener("click", () => requestCourse("main"));
  document.getElementById("request-dessert-btn").addEventListener("click", () => requestCourse("dessert"));
  dom.main.querySelectorAll("[data-status-plan]").forEach((select) => {
    select.addEventListener("change", () => updatePlan(select.dataset.statusPlan, select.value));
  });
}

function renderSide(flow) {
  const restaurant = flow.restaurant;
  const total = getOrderTotal(flow);

  dom.side.innerHTML = `
    <div class="journey-side-card">
      <div class="eyebrow">Bestellzusammenfassung</div>
      <strong>${restaurant.name}</strong>
      <p>${order.reservation.partySize} Personen \u2022 Tisch ${order.reservation.tableId} \u2022 ${order.reservation.zone}</p>
      <div class="checkout-summary">
        <div><span>Route</span><strong>${order.route.distanceKm} km</strong></div>
        <div><span>ETA</span><strong>${order.checkedInAt ? "Vor Ort" : `${order.etaMinutes} Min`}</strong></div>
        <div><span>Payment</span><strong>${getPaymentLabel(order.paymentMethod)}</strong></div>
        <div><span>Gesamt</span><strong>${formatPrice(total)}</strong></div>
      </div>
    </div>

    <div class="journey-side-card">
      <div class="eyebrow">Nachbestellen</div>
      <strong>Zus\u00e4tzliche Speisen &amp; Getr\u00e4nke</strong>
      <div class="reorder-grid">
        ${restaurant.menu.map((item) => `
          <button class="reorder-card" data-reorder-item="${item.id}">
            <img src="${item.image}" alt="${item.name}">
            <span>${item.name}</span>
            <small>${item.course === "main" || item.course === "dessert" ? "neu angelegt und danach manuell freigeben" : "folgt dem Standard-Timing dieses Gangs"}</small>
          </button>
        `).join("")}
      </div>
    </div>

    <div class="journey-side-card">
      <div class="eyebrow">Kontrolle</div>
      <div class="status-actions">
        <a class="ghost-btn nav-link" href="index.html">Neue Auswahl starten</a>
        <button class="ghost-btn status-cta" id="clear-order-btn">Bestellung l\u00f6schen</button>
      </div>
    </div>
  `;

  dom.side.querySelectorAll("[data-reorder-item]").forEach((button) => {
    button.addEventListener("click", () => addReorderItem(button.dataset.reorderItem));
  });
  document.getElementById("clear-order-btn").addEventListener("click", () => {
    clearOrder();
    clearDemoFlag();
    order = null;
    render();
  });
}

function render() {
  order = loadOrder();
  if (!order) {
    renderEmpty();
    return;
  }

  const flow = buildOrderFlow(order);
  if (!flow.restaurant) {
    renderEmpty();
    return;
  }

  renderHeroMetrics(flow);
  renderMain(flow);
  renderSide(flow);
}

async function maybeRunDemoContinuation() {
  const demoFlag = loadDemoFlag();
  if (!demoFlag || !demoFlag.autoContinue || demoRunning || !order) return;
  demoRunning = true;
  showDemoCursor(true);

  const steps = [
    { selector: "#checkin-btn", action: () => checkIn() },
    { selector: "#request-main-btn", action: () => requestCourse("main") },
    { selector: '[data-reorder-item="fa-1"]', action: () => addReorderItem("fa-1") }
  ];

  for (const step of steps) {
    const target = await focusDemoTarget(step.selector);
    if (!target) break;
    clickDemoCursor();
    await sleep(320);
    step.action();
    await sleep(1300);
  }

  showDemoCursor(false);
  clearDemoTimers();
  clearDemoFlag();
  demoRunning = false;
}

function init() {
  render();
  refreshHandle = setInterval(() => {
    if (loadOrder()) render();
  }, 1000);
  maybeRunDemoContinuation();
}

init();
