const $ = (selector) => document.querySelector(selector);
const state = { scanner: null, scanLocked: false, product: null, inventory: [], filter: "all", history: null, historyHours: 24 };

async function api(path, options = {}) {
  if (window.fridgeMode !== "owner") return window.bmoGuestApi(path, options);
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (response.status === 401) { document.dispatchEvent(new Event("bmo:signed-out")); throw new Error("Please sign in to your fridge."); }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Something went wrong.");
  return body;
}

function setMessage(text, error = false) {
  const node = $("#form-message");
  node.textContent = text;
  node.classList.toggle("error", error);
}

async function lookupBarcode(barcode = $("#barcode").value) {
  barcode = barcode.trim();
  if (window.fridgeMode !== "owner") {
    $("#barcode").value = barcode.replaceAll(" ", "");
    $("#name").focus();
    return setMessage("Enter the product name. Online lookup is off in this mode.");
  }
  if (!barcode) return setMessage("Scan or enter a barcode first.", true);
  setMessage("Looking up product…");
  try {
    const product = await api("/api/products/lookup", {
      method: "POST",
      body: JSON.stringify({ barcode }),
    });
    state.product = product;
    $("#barcode").value = product.barcode;
    $("#name").value = product.name;
    $("#product-result").textContent = product.name;
    $("#product-preview").hidden = false;
    const image = $("#product-image");
    image.hidden = !product.image_url;
    if (product.image_url) image.src = product.image_url;
    setMessage(product.found ? "Product found. Add its expiration date." : "Product was not found. Edit the item name before saving.", !product.found);
    $("#expires-on").focus();
  } catch (error) {
    setMessage(error.message, true);
  }
}

// Parse food labels as JSON. Never open scanned URLs.
async function handleScan(text) {
  text = text.trim();
  if (/^[0-9 ]{4,24}$/.test(text)) return lookupBarcode(text);
  let food;
  try {
    food = JSON.parse(text);
    if (!food || typeof food !== "object" || Array.isArray(food)) throw new Error();
    if (typeof food.name !== "string" || !food.name.trim() || food.name.length > 160) throw new Error();
    if (food.barcode && !/^[0-9]{4,18}$/.test(food.barcode)) throw new Error();
    const quantity = food.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error();
    if (food.expires_on && (!/^\d{4}-\d{2}-\d{2}$/.test(food.expires_on) ||
        !Number.isFinite(Date.parse(food.expires_on)) ||
        new Date(food.expires_on).toISOString().slice(0, 10) !== food.expires_on)) throw new Error();
    $("#barcode").value = food.barcode || "";
    $("#name").value = food.name.trim();
    $("#quantity").value = quantity;
    $("#expires-on").value = food.expires_on || "";
    $("#product-preview").hidden = true;
    setMessage("Food label scanned. Review the details, then tap Add to fridge.");
  } catch {
    setMessage('Unsupported QR label. Use a product barcode or a food QR with name, quantity, and expires_on fields. You can also enter food by name.', true);
  }
}

let scannerLibrary;
async function ensureScannerLibrary() {
  if (window.ZXingBrowser) return;
  if (!scannerLibrary) scannerLibrary = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/vendor/zxing-browser.min.js";
    script.onload = () => window.ZXingBrowser ? resolve() : reject(new Error("The scanner did not load."));
    script.onerror = () => { scannerLibrary = null; script.remove(); reject(new Error("The scanner could not load. Enter food by name or type its barcode.")); };
    document.head.append(script);
  });
  await scannerLibrary;
}

async function startScanner() {
  if (!window.isSecureContext) {
    return setMessage("Live camera access needs HTTPS. You can still type the barcode manually.", true);
  }
  try { await ensureScannerLibrary(); } catch (error) { return setMessage(error.message, true); }
  if (state.scanStarting || state.scanner) return;
  state.scanStarting = true;
  $("#camera-wrap").hidden = false;
  state.scanLocked = false;
  try {
    const reader = new ZXingBrowser.BrowserMultiFormatReader();
    state.scanner = await reader.decodeFromConstraints(
      { video: { facingMode: { ideal: "environment" } }, audio: false },
      $("#camera"),
      async (result) => {
        if (!result || state.scanLocked) return;
        state.scanLocked = true;
        stopScanner();
        await handleScan(result.getText());
      },
    );
    if (state.scanLocked || $("#camera-wrap").hidden) stopScanner();
    else setMessage("Point the rear camera at a barcode or food QR label.");
  } catch (error) {
    stopScanner();
    setMessage(`Camera could not start: ${error.message}`, true);
  } finally {
    state.scanStarting = false;
  }
}

function stopScanner() {
  if (state.scanner) state.scanner.stop();
  state.scanner = null;
  const video = $("#camera");
  if (video.srcObject) video.srcObject.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  $("#camera-wrap").hidden = true;
}

async function scanPhoto(event) {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try { await ensureScannerLibrary(); } catch (error) { return setMessage(error.message, true); }
  const url = URL.createObjectURL(file);
  setMessage("Reading barcode photo…");
  try {
    const reader = new ZXingBrowser.BrowserMultiFormatReader();
    const result = await reader.decodeFromImageUrl(url);
    await handleScan(result.getText());
  } catch {
    setMessage("No barcode was found in that photo. Try again in bright light with the entire barcode visible.", true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function shelfNote(items) {
  if (!items.length) return "What did you bring home today?";
  const first = items[0];
  if (!first.expires_on) return "Add a date and I'll tell you what comes up first.";
  const prefix = expirationState(first.expires_on).key === "expired" ? "Past its date" : "Next up";
  return `${prefix}: ${first.name} (${formatDate(first.expires_on)}).`;
}

async function loadInventory() {
  const container = $("#inventory");
  try {
    state.inventory = await api("/api/inventory");
    // Show the earliest dates first and undated food last.
    state.inventory.sort((a, b) => {
      if (!a.expires_on || !b.expires_on) return Boolean(b.expires_on) - Boolean(a.expires_on);
      return a.expires_on.localeCompare(b.expires_on);
    });
    $(".hero .note").textContent = shelfNote(state.inventory);
    updateFilterCounts();
    renderInventory();
  } catch (error) {
    container.textContent = `Unable to load inventory: ${error.message}. Check that the app server is online, then tap Refresh.`;
  }
}

function renderInventory() {
  const container = $("#inventory");
  container.replaceChildren();
  if (!state.inventory.length) {
    container.innerHTML = '<div class="empty"><strong>Plenty of room in here!</strong><span>Scan a barcode or type a name under Add food.</span></div>';
    return;
  }

  const items = state.inventory.filter((item) => {
    const query = $("#search-food").value.trim().toLowerCase();
    if (query && !item.name.toLowerCase().includes(query)) return false;
    if (state.filter === "all") return true;
    return expirationState(item.expires_on).key === state.filter;
  });
  if (!items.length) {
    container.innerHTML = '<div class="empty"><strong>Nothing in this group.</strong><span>Choose another filter to see more food.</span></div>';
    return;
  }

  const template = $("#item-template");
  for (const item of items) {
    const dateState = expirationState(item.expires_on);
    const card = template.content.firstElementChild.cloneNode(true);
    card.classList.add(`date-${dateState.key}`);
    card.querySelector("strong").textContent = item.name;
    card.querySelector(".item-meta").textContent = item.expires_on ? `Expires ${formatDate(item.expires_on)}` : "No expiration date";
    const badge = card.querySelector(".date-badge");
    badge.textContent = dateState.label;
    badge.classList.add(dateState.key);
    card.querySelector("small").textContent = item.barcode.startsWith("manual:") ? "Added by name" : `Barcode ${item.barcode}`;
    card.querySelector(".quantity").textContent = `x${item.quantity}`;
    card.querySelector(".edit-item").addEventListener("click", () => openEditor(item));
    card.querySelector(".remove-one").addEventListener("click", () => removeItem(item.id, false));
    card.querySelector(".remove-all").addEventListener("click", () => removeItem(item.id, true));
    container.append(card);
  }
}

function expirationState(expiresOn) {
  if (!expiresOn) return { key: "undated", label: "No date" };
  if (expiresOn < window.fridgeDate(0)) return { key: "expired", label: "Expired" };
  const labels = ["Today", "Tomorrow", "In 2 days", "In 3 days"];
  const days = labels.findIndex((_, index) => expiresOn === window.fridgeDate(index));
  if (days >= 0) return { key: "soon", label: labels[days] };
  return { key: "fresh", label: "Later" };
}

function updateFilterCounts() {
  const counts = { all: 0, expired: 0, soon: 0, undated: 0 };
  for (const item of state.inventory) {
    counts.all += item.quantity;
    const key = expirationState(item.expires_on).key;
    if (key in counts) counts[key] += item.quantity;
  }
  $("#stock-count").textContent = `${counts.all} item${counts.all === 1 ? "" : "s"} / ${counts.soon} due within 3 days / ${counts.expired} past date`;
  document.querySelectorAll(".filter").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.filter === state.filter);
    button.querySelector("span").textContent = counts[button.dataset.filter];
  });
}

function setInventoryFilter(filter) {
  state.filter = filter;
  document.querySelectorAll(".filter").forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
  });
  renderInventory();
}

function openEditor(item) {
  $("#edit-id").value = item.id;
  $("#edit-barcode").value = item.barcode.startsWith("manual:") ? "" : item.barcode;
  $("#edit-name").value = item.name;
  $("#edit-expires-on").value = item.expires_on || "";
  $("#edit-quantity").value = item.quantity;
  $("#edit-message").textContent = "";
  $("#edit-dialog").showModal();
}

function closeEditor() {
  $("#edit-dialog").close();
}

async function removeItem(id, all) {
  try {
    const result = await api(`/api/inventory/${id}${all ? "?all=1" : ""}`, { method: "DELETE" });
    setMessage(result.message);
    await Promise.all([loadInventory(), loadStatus()]);
  } catch (error) {
    setMessage(error.message, true);
  }
}

function formatReadingTime(timestamp) {
  return new Date(timestamp).toLocaleString([], {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
  });
}

function describePi(status) {
  if (!status.last_seen) return "No Pi check-in recorded";
  const seen = formatReadingTime(status.last_seen);
  if (!status.pi_online) return `Pi offline · Last seen ${seen}`;
  if (status.temperature_f === null) return `Pi online · No sensor reading · ${seen}`;
  return `Pi online · ${status.temperature_f}°F / ${status.temperature_c.toFixed(1)}°C · ${status.temperature_status} · ${seen}`;
}

async function loadStatus() {
  try {
    const status = await api("/api/status");
    let temperature = describePi(status);
    if (window.fridgeMode === "guest") temperature = "Local inventory";
    if (window.fridgeMode === "demo") temperature = "Sample temperature: 37\u00b0F";
    $("#status-line").textContent = temperature;
    const face = $("#bmo-face");
    face.className = `face ${status.bmo_mood}`;
    face.setAttribute("aria-label", `BMO mood: ${status.bmo_mood}. ${temperature}`);
  } catch {
    $("#status-line").textContent = "Fridge status unavailable";
  }
}

async function loadTemperatureHistory(hours = state.historyHours) {
  if (window.fridgeMode === "guest") return;
  state.historyHours = hours;
  document.querySelectorAll(".range").forEach((button) => {
    const selected = Number(button.dataset.hours) === hours;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", selected);
  });
  try {
    const history = await api(`/api/temperature-history?hours=${hours}`);
    // Ignore responses for a range the user has left.
    if (hours !== state.historyHours) return;
    state.history = history;
    drawTemperatureChart();
  } catch (error) {
    if (hours !== state.historyHours) return;
    state.history = null;
    $("#temperature-chart").hidden = true;
    $("#chart-empty").hidden = false;
    $("#chart-summary").textContent = error.message;
  }
}

function drawTemperatureChart() {
  const canvas = $("#temperature-chart");
  const empty = $("#chart-empty");
  const points = state.history?.points || [];
  if (!points.length) {
    canvas.hidden = true;
    empty.hidden = false;
    $("#chart-summary").textContent = "No readings in this period";
    return;
  }

  canvas.hidden = false;
  empty.hidden = true;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(canvas.clientWidth, 280);
  const height = 230;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);

  const padding = { left: 38, right: 12, top: 12, bottom: 28 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const temperatures = points.map((point) => point.temperature_f);
  const minimum = Math.floor(Math.min(...temperatures, state.history.safe_min_f) - 2);
  const maximum = Math.ceil(Math.max(...temperatures, state.history.safe_max_f) + 2);
  const timestamps = points.map((point) => new Date(point.timestamp).getTime());
  const timeMax = Date.parse(state.history.as_of ?? points.at(-1).timestamp);
  const timeMin = timeMax - state.history.hours * 3600000;
  const x = (timestamp) => padding.left + ((timestamp - timeMin) / (timeMax - timeMin)) * plotWidth;
  const y = (temperature) => padding.top + ((maximum - temperature) / (maximum - minimum)) * plotHeight;

  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(98, 185, 170, 0.18)";
  context.fillRect(padding.left, y(state.history.safe_max_f), plotWidth, y(state.history.safe_min_f) - y(state.history.safe_max_f));

  context.strokeStyle = "#d7dfd8";
  context.lineWidth = 1;
  context.fillStyle = "#647a78";
  context.font = "11px system-ui";
  context.textAlign = "right";
  for (const temperature of [minimum, state.history.safe_min_f, state.history.safe_max_f, maximum]) {
    context.beginPath();
    context.moveTo(padding.left, y(temperature));
    context.lineTo(width - padding.right, y(temperature));
    context.stroke();
    context.fillText(`${temperature}°`, padding.left - 6, y(temperature) + 4);
  }

  context.strokeStyle = "#327e74";
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.beginPath();
  points.forEach((point, index) => {
    const pointX = x(timestamps[index]);
    const pointY = y(point.temperature_f);
    // Break the line at the same timeout used for Pi status.
    if (index === 0 || timestamps[index] - timestamps[index - 1] >= state.history.offline_ms) {
      context.moveTo(pointX, pointY);
      context.fillRect(pointX - 1.5, pointY - 1.5, 3, 3);
    } else {
      context.lineTo(pointX, pointY);
    }
  });
  context.stroke();

  const last = points.at(-1);
  context.fillStyle = last.temperature_f > state.history.safe_max_f || last.temperature_f < state.history.safe_min_f ? "#bf4d45" : "#327e74";
  context.beginPath();
  context.arc(x(timestamps.at(-1)), y(last.temperature_f), 4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#647a78";
  const axisFormat = timeMax - timeMin >= 86400000 ? {month:"short", day:"numeric", hour:"numeric"} : {hour:"numeric", minute:"2-digit"};
  context.textAlign = "left";
  context.fillText(new Date(timeMin).toLocaleString([], axisFormat), padding.left, height - 8);
  context.textAlign = "right";
  context.fillText(new Date(timeMax).toLocaleString([], axisFormat), width - padding.right, height - 8);
  const low = Math.min(...temperatures).toFixed(1);
  const high = Math.max(...temperatures).toFixed(1);
  const count = state.history.reading_count ?? points.length;
  $("#chart-summary").textContent = `Latest ${last.temperature_f.toFixed(1)}\u00b0F at ${formatReadingTime(last.timestamp)} / Low ${low}\u00b0F / High ${high}\u00b0F / ${count} reading${count === 1 ? "" : "s"}`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

document.querySelectorAll("[data-days]").forEach(button => {
  button.addEventListener("click", () => {
    const days = button.dataset.days;
    $("#expires-on").value = days === "" ? "" : window.fridgeDate(Number(days));
  });
});

$("#lookup").addEventListener("click", () => lookupBarcode());
$("#start-scan").addEventListener("click", startScanner);
$("#stop-scan").addEventListener("click", stopScanner);
$("#barcode-photo").addEventListener("change", scanPhoto);
document.querySelectorAll(".range").forEach((button) => {
  button.addEventListener("click", () => loadTemperatureHistory(Number(button.dataset.hours)));
});
document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => setInventoryFilter(button.dataset.filter));
});
$("#close-edit").addEventListener("click", closeEditor);
$("#edit-dialog").addEventListener("click", (event) => {
  if (event.target === $("#edit-dialog")) closeEditor();
});
$("#edit-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("#edit-id").value;
  const payload = {
    barcode: $("#edit-barcode").value,
    name: $("#edit-name").value,
    expires_on: $("#edit-expires-on").value,
    quantity: $("#edit-quantity").value,
  };
  try {
    const result = await api(`/api/inventory/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
    closeEditor();
    setMessage(result.message);
    await Promise.all([loadInventory(), loadStatus()]);
  } catch (error) {
    const message = $("#edit-message");
    message.textContent = error.message;
    message.classList.add("error");
  }
});
$("#refresh").addEventListener("click", () => Promise.all([loadInventory(), loadStatus(), loadTemperatureHistory()]));
window.addEventListener("resize", () => { if (state.history) drawTemperatureChart(); });
$("#barcode").addEventListener("input", () => { state.product = null; $("#product-preview").hidden = true; });
$("#item-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  const payload = Object.fromEntries(new FormData(form));
  try {
    const result = await api("/api/inventory", { method: "POST", body: JSON.stringify(payload) });
    setMessage(result.message);
    form.reset();
    $("#search-food").value = "";
    setInventoryFilter("all");
    $("#quantity").value = 1;
    $("#product-preview").hidden = true;
    await Promise.all([loadInventory(), loadStatus()]);
    $("#name").focus();
  } catch (error) {
    setMessage(error.message, true);
  } finally {
    submit.disabled = false;
  }
});
window.addEventListener("pagehide", stopScanner);
if (window.isSecureContext) {
  $("#camera-note").textContent = "Secure camera access is ready. Use Live scan for the fastest entry.";
}
document.addEventListener("bmo:signed-in", () => { loadInventory(); loadStatus(); loadTemperatureHistory(); });

$("#search-food").addEventListener("input", renderInventory);
function refreshTemperature() {
  if (document.hidden || $("#app-content").hidden) return;
  loadStatus();
  loadTemperatureHistory();
}

let refreshTick = 0;
let polling = false;
setInterval(async () => {
  if (polling || document.hidden || $("#app-content").hidden || window.fridgeMode !== "owner") return;
  polling = true;
  try {
    const interval = state.historyHours === 1 ? 2 : 6;
    await Promise.all([loadStatus(), ++refreshTick % interval === 0 && loadTemperatureHistory()]);
  } finally {
    polling = false;
  }
}, 10000);
document.addEventListener("visibilitychange", () => {
  if (document.hidden || $("#app-content").hidden) return stopScanner();
  loadInventory();
  refreshTemperature();
});
