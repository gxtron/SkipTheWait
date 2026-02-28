const dom = {
  heroMetrics: document.getElementById("operator-hero-metrics"),
  main: document.getElementById("operator-main"),
  side: document.getElementById("operator-side"),
  toast: document.getElementById("toast")
};

let order = loadOrder();
let refreshHandle = null;

function toast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.add("show");
  clearTimeout(dom.toast.hideTimer);
  dom.toast.hideTimer = setTimeout(() => dom.toast.classList.remove("show"), 2200);
}

function saveAndRender() {
  saveOrder(order);
  render();
}

function getRestaurantForOrder() {
  return order ? getRestaurantById(order.restaurantId) : null;
}

function formatClock(timestamp) {
  if (!timestamp) return "--:--";
  return new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(timestamp);
}

function getItemClockLabel(item, now) {
  if (item.tone === "planned" && item.triggerAt) return `Start in ${formatCountdown(item.triggerAt - now)}`;
  if (item.tone === "active" && item.readyAt) return `Ready in ${formatCountdown(item.readyAt - now)}`;
  if (item.tone === "ready" && item.servedAt) return `Am Tisch in ${formatCountdown(item.servedAt - now)}`;
  if (item.tone === "done") return "Bereits serviert";
  if (item.plan === "request" && !item.releasedAt) return "Wartet auf Freigabe";
  if ((item.plan === "arrival" || item.plan === "plus5") && !order.checkedInAt) return "Check-in ausstehend";
  return "Zeitpunkt offen";
}

function getOperatorItemHint(item) {
  if (item.tone === "pending") return "Bestellung ist noch in der Best\u00e4tigung.";
  if (item.tone === "planned") return "Timing steht, K\u00fcche startet automatisch.";
  if (item.tone === "active") return "K\u00fcche arbeitet bereits an dieser Position.";
  if (item.tone === "ready") return "Service sollte jetzt servieren.";
  if (item.tone === "done") return "Position ist bereits am Tisch.";
  if (item.plan === "request") {
    return order.checkedInAt
      ? "Kann vom Service manuell freigegeben werden."
      : "Abruf bleibt bis nach Check-in blockiert.";
  }
  return order.checkedInAt
    ? "Timing ist gesetzt, Start folgt automatisch."
    : "Diese Position bleibt bis zum Check-in blockiert.";
}

function buildOperatorAlerts(flow) {
  const alerts = [];

  if (!order.checkedInAt && order.arrivalTimestamp) {
    const late = flow.now > order.arrivalTimestamp;
    alerts.push({
      tone: late ? "warning" : "info",
      title: late ? "Gast ueber ETA" : "Gast unterwegs",
      body: late
        ? `ETA ${formatClock(order.arrivalTimestamp)} ist ueberschritten. Host sollte Eingang im Blick behalten.`
        : `Gast wird gegen ${formatClock(order.arrivalTimestamp)} erwartet.`
    });
  }

  if (flow.pendingRequestCounts.main) {
    alerts.push({
      tone: "warning",
      title: "Hauptgaenge warten",
      body: `${flow.pendingRequestCounts.main} Positionen warten noch auf manuelle Freigabe.`
    });
  }

  if (flow.pendingRequestCounts.dessert) {
    alerts.push({
      tone: "info",
      title: "Dessert offen",
      body: `${flow.pendingRequestCounts.dessert} Dessert-Positionen sind noch nicht gestartet.`
    });
  }

  if (flow.readyToServeCount) {
    alerts.push({
      tone: "ready",
      title: "Service jetzt",
      body: `${flow.readyToServeCount} Positionen sind servierbereit und sollten zum Tisch gehen.`
    });
  }

  if (flow.activeCount) {
    alerts.push({
      tone: "active",
      title: "Kueche laeuft",
      body: `${flow.activeCount} Positionen sind gerade in Zubereitung.`
    });
  }

  if (!alerts.length) {
    alerts.push({
      tone: "info",
      title: "Betrieb stabil",
      body: "Aktuell ist keine manuelle Intervention noetig."
    });
  }

  return alerts;
}

function getNextItemTimestamp(item) {
  return item.triggerAt || item.readyAt || item.servedAt || Number.MAX_SAFE_INTEGER;
}

function checkIn() {
  if (!order || order.checkedInAt) return;
  order.checkedInAt = Date.now();
  order.statusNote = "Check-in vom Betreiber bestaetigt";
  saveAndRender();
  toast("Gast als angekommen markiert.");
}

function releaseCourse(course) {
  if (!order) return;
  if (!order.checkedInAt) {
    toast("Erst Check-in bestaetigen.");
    return;
  }

  const restaurant = getRestaurantForOrder();
  if (!restaurant) return;

  const releasableEntries = order.items.filter((entry) => {
    const menuItem = restaurant.menu.find((item) => item.id === entry.itemId);
    return menuItem && menuItem.course === course && entry.plan === "request" && !entry.releasedAt;
  });

  if (!releasableEntries.length) {
    toast("Keine offenen Abrufe fuer diesen Gang.");
    return;
  }

  const releaseAt = Date.now();
  releasableEntries.forEach((entry) => {
    entry.releasedAt = releaseAt;
  });

  order.statusNote = `${releasableEntries.length} ${course === "dessert" ? "Dessert-" : "Hauptgang-"}Positionen vom Betreiber freigegeben`;
  saveAndRender();
  toast(`${releasableEntries.length} Positionen freigegeben.`);
}

function clearCurrentOrder() {
  clearOrder();
  clearDemoFlag();
  order = null;
  render();
}

function renderEmpty() {
  dom.heroMetrics.innerHTML = "";
  dom.main.innerHTML = `
    <div class="journey-empty">
      <div class="journey-empty-copy">
        <div class="eyebrow">Keine aktive Session</div>
        <h2>Momentan liegt keine Demo-Bestellung vor</h2>
        <p>Lege zuerst auf der Auswahlseite eine Bestellung an. Danach kann die Betreiberseite Tisch, ETA und K&uuml;che live verfolgen.</p>
      </div>
      <a class="btn inline-link" href="index.html">Zur Auswahl</a>
    </div>
  `;
  dom.side.innerHTML = "";
}

function renderHeroMetrics(flow) {
  const nextLabel = flow.nextMilestone ? formatCountdown(flow.nextMilestone.at - flow.now) : "--:--";
  dom.heroMetrics.innerHTML = `
    <div class="hero-metric">
      <span>Aktiver Tisch</span>
      <strong>${order.reservation ? order.reservation.tableId : "--"}</strong>
      <span>${order.reservation ? `${order.reservation.partySize} G&auml;ste im Bereich ${order.reservation.zone}` : "Noch keine Reservierung"}</span>
    </div>
    <div class="hero-metric">
      <span>N&auml;chste Aktion</span>
      <strong>${nextLabel}</strong>
      <span>${flow.nextMilestone ? flow.nextMilestone.label : "Keine offene Aktion"}</span>
    </div>
    <div class="hero-metric">
      <span>K&uuml;che / Service</span>
      <strong>${flow.activeCount + flow.readyToServeCount}</strong>
      <span>${flow.activeCount} in Arbeit, ${flow.readyToServeCount} servierbereit</span>
    </div>
  `;
}

function renderMain(flow) {
  const restaurant = flow.restaurant;
  const alerts = buildOperatorAlerts(flow);
  const laneLabels = {
    now: { title: "Sofort", subtitle: "Start direkt nach Bestellbestaetigung" },
    arrival: { title: "Nach Check-in", subtitle: "Host setzt den Start durch den Check-in frei" },
    plus5: { title: "5 Min danach", subtitle: "Folgt mit bewusstem Abstand nach dem Check-in" },
    request: { title: "Auf Abruf", subtitle: "Braucht aktive Freigabe durch Gast oder Service" }
  };

  dom.main.innerHTML = `
    <div class="journey-header">
      <div>
        <div class="eyebrow">Restaurant Session</div>
        <h2>${restaurant.name}</h2>
        <p>${order.statusNote}. Diese Ansicht fokussiert auf Host, Service und K&uuml;che statt auf die Gastreise.</p>
      </div>
      <div class="journey-badge">${flow.headline}</div>
    </div>

    <div class="operator-grid">
      <div class="operator-card">
        <div class="eyebrow">Front of House</div>
        <h3>Tisch, ETA und direkte Eingriffe</h3>
        <div class="operator-summary-grid">
          <div class="operator-keyfact">
            <span>Reservierung</span>
            <strong>${order.reservation.tableId}</strong>
            <small>${order.reservation.partySize} Personen um ${order.reservation.time}</small>
          </div>
          <div class="operator-keyfact">
            <span>ETA</span>
            <strong>${order.checkedInAt ? "Vor Ort" : `${order.etaMinutes} Min`}</strong>
            <small>${order.checkedInAt ? `Check-in um ${formatClock(order.checkedInAt)}` : `Ankunft gegen ${formatClock(order.arrivalTimestamp)}`}</small>
          </div>
          <div class="operator-keyfact">
            <span>Route</span>
            <strong>${order.route.timeMinutes} Min</strong>
            <small>${order.route.modeLabel}</small>
          </div>
          <div class="operator-keyfact">
            <span>Payment</span>
            <strong>${getPaymentLabel(order.paymentMethod)}</strong>
            <small>Zahlart ist bereits festgelegt</small>
          </div>
        </div>
        <div class="journey-actions">
          <button class="btn" id="operator-checkin-btn" ${order.checkedInAt ? "disabled" : ""}>Gast ankommen</button>
          <button class="ghost-btn journey-secondary" id="operator-main-btn" ${flow.canRequestMain ? "" : "disabled"}>Hauptgaenge freigeben</button>
          <button class="ghost-btn journey-secondary" id="operator-dessert-btn" ${flow.canRequestDessert ? "" : "disabled"}>Desserts freigeben</button>
        </div>
        <p class="checkout-note">Auf Abruf geplante Positionen bleiben bewusst blockiert, bis Check-in erfolgt ist und der Service sie aktiv startet.</p>
      </div>

      <div class="operator-card">
        <div class="eyebrow">Attention Board</div>
        <h3>Was jetzt Aufmerksamkeit braucht</h3>
        <div class="operator-alert-list">
          ${alerts.map((alert) => `
            <div class="operator-alert ${alert.tone}">
              <strong>${alert.title}</strong>
              <p>${alert.body}</p>
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <div class="operator-card">
      <div class="section-title">
        <div>
          <div class="eyebrow">Floor Map</div>
          <h2>Tischbelegung im Kontext</h2>
          <p>Die Demo hebt den gebuchten Tisch im bestehenden Floor Plan hervor.</p>
        </div>
      </div>
      <div class="floor-map operator-floor-map">
        <div class="floor-zone zone-window">Fensterfront</div>
        <div class="floor-zone zone-bar">Bar</div>
        <div class="floor-zone zone-lounge">Lounge</div>
        <div class="floor-zone zone-kitchen">K&uuml;che</div>
        <div class="floor-zone zone-garden">Garden</div>
        <div class="floor-zone zone-entry">Eingang</div>
        ${restaurant.tables.map((table) => `
          <div
            class="floor-table ${table.status} ${table.shape} ${order.reservation && order.reservation.tableId === table.id ? "user-selected" : ""}"
            style="left:${table.x}%; top:${table.y}%"
          >
            <span>${table.id}</span>
            <small>${table.capacity}er</small>
            <em>${table.zone}</em>
          </div>
        `).join("")}
      </div>
      <div class="table-legend">
        <span><i class="dot legend-available"></i> verf&uuml;gbar</span>
        <span><i class="dot legend-reserved"></i> reserviert</span>
        <span><i class="dot legend-occupied"></i> belegt</span>
        <span><i class="dot legend-recommended"></i> aktiver Demo-Tisch</span>
      </div>
    </div>

    <div class="operator-card">
      <div class="section-title">
        <div>
          <div class="eyebrow">Kitchen Board</div>
          <h2>Gangplanung nach Timing-Lane</h2>
          <p>So sieht der Operator sofort, was automatisch startet und wo ein manueller Abruf noetig bleibt.</p>
        </div>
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
                    <p>${item.status}. ${getOperatorItemHint(item)}</p>
                  </div>
                  <span>${getItemClockLabel(item, flow.now)}</span>
                </div>
              `).join("") : `<div class="lane-empty">Keine Position in dieser Lane</div>`}
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  document.getElementById("operator-checkin-btn").addEventListener("click", checkIn);
  document.getElementById("operator-main-btn").addEventListener("click", () => releaseCourse("main"));
  document.getElementById("operator-dessert-btn").addEventListener("click", () => releaseCourse("dessert"));
}

function renderSide(flow) {
  const queueItems = [...flow.items].sort((left, right) => getNextItemTimestamp(left) - getNextItemTimestamp(right));

  dom.side.innerHTML = `
    <div class="journey-side-card">
      <div class="eyebrow">Session Summary</div>
      <strong>${flow.restaurant.name}</strong>
      <p>Tisch ${order.reservation.tableId} in ${order.reservation.zone} \u2022 ${order.reservation.partySize} Personen \u2022 ${order.reservation.time}</p>
      <div class="checkout-summary">
        <div><span>Bestellt</span><strong>${flow.items.length} Positionen</strong></div>
        <div><span>Gestartet</span><strong>${flow.startedCount}</strong></div>
        <div><span>Serviert</span><strong>${flow.servedCount}</strong></div>
        <div><span>Offene Abrufe</span><strong>${flow.pendingRequestTotal}</strong></div>
      </div>
    </div>

    <div class="journey-side-card">
      <div class="eyebrow">Naechste Positionen</div>
      <strong>Operative Queue</strong>
      <div class="operator-queue">
        ${queueItems.map((item) => `
          <div class="operator-queue-item">
            <div>
              <strong>${item.quantity}x ${item.name}</strong>
              <p>${getPlanLabel(item.course, item.plan)} \u2022 ${item.status}</p>
            </div>
            <span>${getItemClockLabel(item, flow.now)}</span>
          </div>
        `).join("")}
      </div>
    </div>

    <div class="journey-side-card">
      <div class="eyebrow">Service Leitplanken</div>
      <strong>Empfohlener Ablauf</strong>
      <div class="operator-guide">
        <div class="operator-guide-step">
          <strong>1. Host</strong>
          <p>ETA beobachten und bei Ankunft den Check-in setzen.</p>
        </div>
        <div class="operator-guide-step">
          <strong>2. K&uuml;che</strong>
          <p>Sofort-Gaenge laufen direkt, alle weiteren erst nach Check-in oder manueller Freigabe.</p>
        </div>
        <div class="operator-guide-step">
          <strong>3. Service</strong>
          <p>Ready-Positionen priorisieren und bei l&auml;ngerem Besuch Hauptgang oder Dessert manuell starten.</p>
        </div>
      </div>
    </div>

    <div class="journey-side-card">
      <div class="eyebrow">Kontrolle</div>
      <div class="status-actions">
        <a class="ghost-btn nav-link" href="status.html">Zur Gastansicht</a>
        <button class="ghost-btn status-cta" id="operator-clear-btn">Bestellung loeschen</button>
      </div>
    </div>
  `;

  document.getElementById("operator-clear-btn").addEventListener("click", clearCurrentOrder);
}

function render() {
  order = loadOrder();
  if (!order) {
    renderEmpty();
    return;
  }

  const flow = buildOrderFlow(order);
  if (!flow.restaurant || !order.reservation || !order.route) {
    renderEmpty();
    return;
  }

  renderHeroMetrics(flow);
  renderMain(flow);
  renderSide(flow);
}

function init() {
  render();
  refreshHandle = setInterval(() => {
    if (loadOrder()) render();
  }, 1000);
}

init();
