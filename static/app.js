
const state = {
  user: null,
  selectedHour: null,
};

const el = {
  message: document.getElementById("message"),
  authStatus: document.getElementById("auth-status"),
  authForms: document.getElementById("auth-forms"),
  userInfo: document.getElementById("user-info"),
  logoutBtn: document.getElementById("logout-btn"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  courtSelect: document.getElementById("court-select"),
  dateInput: document.getElementById("date-input"),
  hoursSelect: document.getElementById("hours-select"),
  slots: document.getElementById("slots"),
  quote: document.getElementById("quote"),
  bookBtn: document.getElementById("book-btn"),
  myBookings: document.getElementById("my-bookings"),
  staffSection: document.getElementById("staff-section"),
  staffScope: document.getElementById("staff-scope"),
  staffDateLabel: document.getElementById("staff-date-label"),
  staffBookedGroup: document.getElementById("staff-booked-group"),
  staffBookedList: document.getElementById("staff-booked-list"),
  staffCancelledGroup: document.getElementById("staff-cancelled-group"),
  staffCancelledList: document.getElementById("staff-cancelled-list"),
};

function showMessage(text, type) {
  el.message.textContent = text;
  el.message.className = "message " + (type === "error" ? "error" : "success");
  el.message.hidden = false;
}

function clearMessage() {
  el.message.textContent = "";
  el.message.hidden = true;
}

function formatApiError(data, status) {
  if (!data || typeof data !== "object") {
    return "Request failed (HTTP " + status + ")";
  }
  const base = data.error || "Request failed";
  if (data.details && typeof data.details === "object") {
    const parts = Object.entries(data.details).map(
      ([field, msg]) => field + ": " + msg
    );
    if (parts.length > 0) {
      return base + " (" + parts.join("; ") + ")";
    }
  }
  return base;
}


async function apiFetch(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (_networkErr) {
    throw new Error("Could not reach the server. Please check your connection.");
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch (_jsonErr) {
      data = null;
    }
  }

  if (!response.ok) {
    throw new Error(formatApiError(data, response.status));
  }
  return data;
}

function renderAuthState() {
  if (state.user) {
    el.userInfo.textContent =
      "Logged in as " + state.user.name + " (" + state.user.role + ")";
    el.authStatus.hidden = false;
    el.authForms.hidden = true;
    el.staffSection.hidden = state.user.role !== "staff";
  } else {
    el.userInfo.textContent = "";
    el.authStatus.hidden = true;
    el.authForms.hidden = false;
    el.staffSection.hidden = true;
  }
}

async function loadCourts() {
  const data = await apiFetch("/api/courts");
  el.courtSelect.replaceChildren();
  for (const court of data.courts) {
    const opt = document.createElement("option");
    opt.value = String(court.id);
    opt.textContent =
      court.name + " – " + formatRupees(court.price_per_hour) + "/hour";
    el.courtSelect.appendChild(opt);
  }
}

function updateQuotePlaceholder() {
  if (state.selectedHour === null) {
    el.quote.textContent = "Select an available slot to see the price quote.";
  }
}


async function loadQuote() {
  if (state.selectedHour === null) {
    updateQuotePlaceholder();
    return;
  }
  const courtId = el.courtSelect.value;
  const playDate = el.dateInput.value;
  const hours = el.hoursSelect.value;
  if (!courtId || !playDate) {
    return;
  }

  el.quote.textContent = "Loading quote…";
  try {
    const url = buildQuoteUrl(courtId, playDate, state.selectedHour, hours);
    const quote = await apiFetch(url);
    el.quote.textContent = quoteSummary(quote);
  } catch (err) {
    el.quote.textContent = err.message;
  }
}


async function loadSlots() {
  const courtId = el.courtSelect.value;
  const playDate = el.dateInput.value;
  if (!courtId || !playDate) {
    return;
  }

  state.selectedHour = null;
  updateQuotePlaceholder();
  el.slots.textContent = "Loading…";

  try {
    const params = new URLSearchParams({ date: playDate });
    const data = await apiFetch("/api/courts/" + courtId + "/slots?" + params.toString());

    const slotOwners = new Map();
    if (state.user && state.user.role === "staff") {
      try {
        const adminData = await apiFetch("/api/admin/bookings?" + params.toString());
        for (const booking of adminData.bookings) {
          if (booking.court_id === Number(courtId) && booking.status === "booked") {
            for (let hr = booking.start_hour; hr < booking.start_hour + booking.hours; hr++) {
              slotOwners.set(hr, booking.customer_name);
            }
          }
        }
      } catch (_ignored) {
        // Staff list error will be reported by loadStaffBookings if needed.
      }
    }

    el.slots.replaceChildren();

    for (const slot of data.slots) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.hour = String(slot.hour);
      btn.textContent = slotLabel(slot.hour);

      if (slot.available) {
        btn.className = "slot-btn available";
        btn.addEventListener("click", () => {
          for (const other of el.slots.querySelectorAll(".slot-btn")) {
            other.classList.remove("selected");
          }
          btn.classList.add("selected");
          state.selectedHour = slot.hour;
          loadQuote();
        });
      } else {
        btn.className = "slot-btn booked";
        btn.disabled = true;
        if (slotOwners.has(slot.hour)) {
          btn.title = "Booked by " + slotOwners.get(slot.hour);
        }
      }
      el.slots.appendChild(btn);
    }
  } catch (err) {
    el.slots.replaceChildren();
    showMessage(err.message, "error");
  }
}

function createBookingListItem(booking, showCustomer) {
  const li = document.createElement("li");
  li.dataset.id = String(booking.id);

  const summary = document.createElement("span");
  const durationLabel = booking.hours === 1 ? "1 h" : booking.hours + " h";
  const emailPart = booking.customer_email ? " (" + booking.customer_email + ")" : "";
  const customerPart = showCustomer
    ? " – Customer: " + booking.customer_name + emailPart
    : "";
  summary.textContent =
    "#" +
    booking.id +
    " " +
    booking.court_name +
    customerPart +
    ", " +
    booking.play_date +
    ", " +
    slotLabel(booking.start_hour) +
    " (" +
    durationLabel +
    ") – " +
    formatRupees(booking.amount) +
    " – " +
    booking.status;
  li.appendChild(summary);

  if (booking.status === "booked") {
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "cancel-btn";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => cancelBooking(booking.id));
    li.appendChild(cancelBtn);
  }

  return li;
}

async function loadMyBookings() {
  el.myBookings.replaceChildren();
  if (!state.user) {
    const empty = document.createElement("li");
    empty.textContent = "Log in to view your bookings.";
    el.myBookings.appendChild(empty);
    return;
  }

  try {
    const data = await apiFetch("/api/bookings/mine");
    if (data.bookings.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No bookings yet.";
      el.myBookings.appendChild(empty);
      return;
    }

    for (const booking of data.bookings) {
      el.myBookings.appendChild(createBookingListItem(booking, false));
    }
  } catch (err) {
    showMessage(err.message, "error");
  }
}

function renderStaffList(listEl, items, emptyText) {
  listEl.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = emptyText;
    listEl.appendChild(empty);
    return;
  }
  for (const booking of items) {
    listEl.appendChild(createBookingListItem(booking, true));
  }
}

async function loadStaffBookings() {
  el.staffBookedList.replaceChildren();
  el.staffCancelledList.replaceChildren();
  if (!state.user || state.user.role !== "staff") {
    el.staffSection.hidden = true;
    el.staffDateLabel.textContent = "";
    return;
  }

  const scope = el.staffScope ? el.staffScope.value : "all";
  const playDate = el.dateInput.value;
  el.staffSection.hidden = false;

  const params = new URLSearchParams();
  if (scope === "booked" || scope === "cancelled") {
    params.set("status", scope);
  } else if (scope === "date" && playDate) {
    params.set("date", playDate);
  }

  const query = params.toString();
  const url = "/api/admin/bookings/all" + (query ? "?" + query : "");

  try {
    const data = await apiFetch(url);
    const booked = data.bookings.filter((b) => b.status === "booked");
    const cancelled = data.bookings.filter((b) => b.status === "cancelled");

    const scopeLabel =
      scope === "date" && playDate ? "Date " + playDate : "All dates";
    el.staffDateLabel.textContent =
      scopeLabel +
      ": " +
      booked.length +
      " currently booked, " +
      cancelled.length +
      " cancelled (" +
      data.count +
      " total).";

    el.staffBookedGroup.hidden = scope === "cancelled";
    el.staffCancelledGroup.hidden = scope === "booked";

    if (!el.staffBookedGroup.hidden) {
      renderStaffList(
        el.staffBookedList,
        booked,
        "No active bookings found."
      );
    }
    if (!el.staffCancelledGroup.hidden) {
      renderStaffList(
        el.staffCancelledList,
        cancelled,
        "No cancelled bookings found."
      );
    }
  } catch (err) {
    showMessage(err.message, "error");
  }
}

async function cancelBooking(bookingId) {
  clearMessage();
  try {
    const cancelled = await apiFetch("/api/bookings/" + bookingId + "/cancel", {
      method: "POST",
    });
    showMessage("Cancelled booking #" + cancelled.id + ".", "success");
    await Promise.all([loadSlots(), loadMyBookings(), loadStaffBookings()]);
  } catch (err) {
    showMessage(err.message, "error");
  }
}

async function checkSession() {
  try {
    const data = await apiFetch("/api/auth/me");
    state.user = data.user;
  } catch (_err) {
    state.user = null;
  }
  renderAuthState();
  await Promise.all([loadMyBookings(), loadStaffBookings()]);
}

el.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  try {
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    state.user = data.user;
    el.loginForm.reset();
    renderAuthState();
    await Promise.all([loadSlots(), loadMyBookings(), loadStaffBookings()]);
    showMessage("Welcome back, " + state.user.name + ".", "success");
  } catch (err) {
    showMessage(err.message, "error");
  }
});

el.registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();
  const name = document.getElementById("reg-name").value;
  const email = document.getElementById("reg-email").value;
  const password = document.getElementById("reg-password").value;

  try {
    const data = await apiFetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    state.user = data.user;
    el.registerForm.reset();
    renderAuthState();
    await Promise.all([loadSlots(), loadMyBookings(), loadStaffBookings()]);
    showMessage("Account created for " + state.user.name + ".", "success");
  } catch (err) {
    showMessage(err.message, "error");
  }
});

el.logoutBtn.addEventListener("click", async () => {
  clearMessage();
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
    state.user = null;
    renderAuthState();
    await Promise.all([loadSlots(), loadMyBookings(), loadStaffBookings()]);
    showMessage("Logged out.", "success");
  } catch (err) {
    showMessage(err.message, "error");
  }
});

el.bookBtn.addEventListener("click", async () => {
  clearMessage();
  if (state.selectedHour === null) {
    showMessage("Please select an available time slot first.", "error");
    return;
  }

  const payload = {
    court_id: Number(el.courtSelect.value),
    date: el.dateInput.value,
    start_hour: Number(state.selectedHour),
    hours: Number(el.hoursSelect.value),
  };

  try {
    const booking = await apiFetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    showMessage(
      "Booked! Booking #" + booking.id + " – " + formatRupees(booking.amount),
      "success"
    );
    await Promise.all([loadSlots(), loadMyBookings(), loadStaffBookings()]);
  } catch (err) {
    showMessage(err.message, "error");
  }
});

el.courtSelect.addEventListener("change", loadSlots);
el.dateInput.addEventListener("change", () => {
  loadSlots();
  loadStaffBookings();
});
el.hoursSelect.addEventListener("change", loadQuote);
el.staffScope.addEventListener("change", loadStaffBookings);

async function init() {
  el.dateInput.value = todayISO();
  try {
    await loadCourts();
    await Promise.all([loadSlots(), checkSession()]);
  } catch (err) {
    showMessage(err.message, "error");
  }
}

init();
