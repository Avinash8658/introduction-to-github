"use strict";

const STORAGE_KEY = "daymark.events.v1";
const categories = ["work", "personal", "health", "other"];
const categoryNames = {
  work: "Work",
  personal: "Personal",
  health: "Health",
  other: "Other",
};

const elements = {
  monthTitle: document.querySelector("#month-title"),
  monthCaption: document.querySelector("#month-caption"),
  calendarDays: document.querySelector("#calendar-days"),
  agendaTitle: document.querySelector("#agenda-title"),
  agendaSummary: document.querySelector("#agenda-summary"),
  agendaList: document.querySelector("#agenda-list"),
  eventCount: document.querySelector("#event-count"),
  storageNotice: document.querySelector("#storage-notice"),
  search: document.querySelector("#search-input"),
  dialog: document.querySelector("#event-dialog"),
  form: document.querySelector("#event-form"),
  dialogTitle: document.querySelector("#dialog-title"),
  title: document.querySelector("#event-title"),
  date: document.querySelector("#event-date"),
  category: document.querySelector("#event-category"),
  start: document.querySelector("#event-start"),
  end: document.querySelector("#event-end"),
  notes: document.querySelector("#event-notes"),
  formError: document.querySelector("#form-error"),
  saveButton: document.querySelector("#save-event"),
};

const today = new Date();
let selectedDate = dateKey(today);
let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let events = loadEvents();
let editingId = null;
let searchTerm = "";

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isValidEvent(event) {
  return event && typeof event.id === "string" && typeof event.title === "string"
    && typeof event.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event.date)
    && categories.includes(event.category)
    && typeof event.start === "string" && typeof event.end === "string"
    && typeof event.notes === "string";
}

function loadEvents() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isValidEvent)) {
      throw new Error("Saved calendar data has an unexpected format.");
    }
    return parsed;
  } catch (error) {
    showStorageNotice("Saved calendar data couldn't be loaded. Changes in this session may not be saved.");
    return [];
  }
}

function showStorageNotice(message) {
  elements.storageNotice.textContent = message;
  elements.storageNotice.hidden = false;
}

function saveEvents() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch (error) {
    showStorageNotice("Your browser couldn't save this change. Check available storage and try again.");
  }
}

function formatDate(key, options = { weekday: "long", month: "long", day: "numeric", year: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, options).format(parseDate(key));
}

function eventMatchesSearch(event) {
  if (!searchTerm) return true;
  return `${event.title} ${event.notes} ${event.category}`.toLowerCase().includes(searchTerm);
}

function eventsOnDate(key) {
  return events
    .filter((event) => event.date === key && eventMatchesSearch(event))
    .sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderCalendar() {
  elements.monthTitle.textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);

  const monthEventCount = events.filter((event) => {
    const date = parseDate(event.date);
    return date.getFullYear() === visibleMonth.getFullYear()
      && date.getMonth() === visibleMonth.getMonth();
  }).length;
  elements.monthCaption.textContent = `${monthEventCount} ${monthEventCount === 1 ? "event" : "events"} this month`;
  elements.calendarDays.replaceChildren();

  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - ((firstDay.getDay() + 6) % 7));

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const key = dateKey(date);
    const dayEvents = eventsOnDate(key);
    const cell = makeElement("button", "day-cell");
    cell.type = "button";
    cell.setAttribute("aria-label", `${formatDate(key)}${dayEvents.length ? `, ${dayEvents.length} ${dayEvents.length === 1 ? "event" : "events"}` : ""}`);
    cell.setAttribute("aria-pressed", String(key === selectedDate));
    if (date.getMonth() !== visibleMonth.getMonth()) cell.classList.add("outside-month");
    if (key === selectedDate) cell.classList.add("selected");
    if (key === dateKey(today)) {
      cell.classList.add("today");
      cell.setAttribute("aria-current", "date");
    }

    cell.append(makeElement("span", "date-number", String(date.getDate())));
    const eventContainer = makeElement("span", "day-events");
    dayEvents.slice(0, 2).forEach((event) => {
      const eventLabel = makeElement("span", `day-event category-${event.category}`);
      eventLabel.append(makeElement("i", "day-event-dot"));
      eventLabel.append(makeElement("span", "day-event-label", event.title));
      eventContainer.append(eventLabel);
    });
    if (dayEvents.length > 2) {
      eventContainer.append(makeElement("span", "more-events", `+${dayEvents.length - 2} more`));
    }
    cell.append(eventContainer);
    cell.addEventListener("click", () => {
      selectedDate = key;
      visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      render();
    });
    elements.calendarDays.append(cell);
  }
}

function formatTime(event) {
  if (!event.start && !event.end) return "All day";
  if (!event.start) return `Until ${event.end}`;
  if (!event.end) return `From ${event.start}`;
  return `${event.start} – ${event.end}`;
}

function renderAgenda() {
  elements.agendaTitle.textContent = formatDate(selectedDate, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const dayEvents = eventsOnDate(selectedDate);
  elements.agendaSummary.textContent = dayEvents.length
    ? `${dayEvents.length} ${dayEvents.length === 1 ? "event" : "events"} planned`
    : searchTerm ? "No matching events" : "Nothing planned yet";
  elements.agendaList.replaceChildren();

  if (!dayEvents.length) {
    const empty = makeElement("div", "empty-state");
    empty.append(makeElement("span", "empty-icon", searchTerm ? "⌕" : "✦"));
    empty.append(makeElement("h3", "", searchTerm ? "No matches" : "A little breathing room"));
    empty.append(makeElement("p", "", searchTerm
      ? "Try another search or clear the search field."
      : "This day is open. Add a plan whenever you’re ready."));
    elements.agendaList.append(empty);
    return;
  }

  dayEvents.forEach((event) => {
    const card = makeElement("article", `agenda-card category-${event.category}`);
    const topline = makeElement("div", "card-topline");
    topline.append(makeElement("h3", "event-name", event.title));
    topline.append(makeElement("span", "category-pill", categoryNames[event.category]));
    card.append(topline);
    card.append(makeElement("p", "event-time", formatTime(event)));
    if (event.notes) card.append(makeElement("p", "event-notes", event.notes));

    const actions = makeElement("div", "card-actions");
    const editButton = makeElement("button", "text-action", "Edit");
    editButton.type = "button";
    editButton.addEventListener("click", () => openEventDialog(event));
    const deleteButton = makeElement("button", "text-action delete-action", "Delete");
    deleteButton.type = "button";
    deleteButton.addEventListener("click", () => deleteEvent(event));
    actions.append(editButton, deleteButton);
    card.append(actions);
    elements.agendaList.append(card);
  });
}

function render() {
  renderCalendar();
  renderAgenda();
  elements.eventCount.textContent = `${events.length} ${events.length === 1 ? "event" : "events"} saved`;
}

function openEventDialog(event = null, date = selectedDate) {
  editingId = event ? event.id : null;
  elements.form.reset();
  elements.formError.textContent = "";
  elements.dialogTitle.textContent = event ? "Edit event" : "Add an event";
  elements.saveButton.textContent = event ? "Save changes" : "Save event";
  elements.title.value = event ? event.title : "";
  elements.date.value = event ? event.date : date;
  elements.category.value = event ? event.category : "work";
  elements.start.value = event ? event.start : "";
  elements.end.value = event ? event.end : "";
  elements.notes.value = event ? event.notes : "";
  elements.dialog.showModal();
  elements.title.focus();
}

function deleteEvent(event) {
  if (!window.confirm(`Delete "${event.title}"?`)) return;
  events = events.filter((savedEvent) => savedEvent.id !== event.id);
  saveEvents();
  render();
}

document.querySelector("#previous-month").addEventListener("click", () => {
  const day = parseDate(selectedDate).getDate();
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
  selectedDate = dateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), Math.min(day, new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate())));
  render();
});

document.querySelector("#next-month").addEventListener("click", () => {
  const day = parseDate(selectedDate).getDate();
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
  selectedDate = dateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), Math.min(day, new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate())));
  render();
});

document.querySelector("#today-button").addEventListener("click", () => {
  selectedDate = dateKey(today);
  visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  render();
});

document.querySelector("#add-event-button").addEventListener("click", () => openEventDialog());
document.querySelector("#add-day-event").addEventListener("click", () => openEventDialog());
document.querySelector("#agenda-add-event").addEventListener("click", () => openEventDialog());
document.querySelector(".close-dialog").addEventListener("click", () => elements.dialog.close());
document.querySelector("#cancel-event").addEventListener("click", () => elements.dialog.close());

elements.search.addEventListener("input", () => {
  searchTerm = elements.search.value.trim().toLowerCase();
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== elements.search && !elements.dialog.open) {
    event.preventDefault();
    elements.search.focus();
  }
});

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  elements.formError.textContent = "";
  const start = elements.start.value;
  const end = elements.end.value;
  if (start && end && end <= start) {
    elements.formError.textContent = "End time must be later than start time.";
    elements.end.focus();
    return;
  }

  const savedEvent = {
    id: editingId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    title: elements.title.value.trim(),
    date: elements.date.value,
    category: elements.category.value,
    start,
    end,
    notes: elements.notes.value.trim(),
  };
  if (editingId) {
    events = events.map((existing) => existing.id === editingId ? savedEvent : existing);
  } else {
    events.push(savedEvent);
  }

  selectedDate = savedEvent.date;
  const savedDate = parseDate(selectedDate);
  visibleMonth = new Date(savedDate.getFullYear(), savedDate.getMonth(), 1);
  saveEvents();
  elements.dialog.close();
  render();
});

render();
