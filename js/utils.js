const DAY_MS = 24 * 60 * 60 * 1000;

// "2027-01-25" -> Date at the start of that day, local time
const toDate = (text) => new Date(`${text}T00:00:00`);

// "2027-01-25" -> "25 Jan 2027"
const formatDate = (text) =>
  toDate(text).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Whole days from today to the date (negative if it has passed)
const daysUntil = (text) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((toDate(text) - today) / DAY_MS);
};

const deadlineText = (deadline) => {
  const days = daysUntil(deadline);
  if (days < 0) {
    return "Closed";
  }
  if (days === 0) {
    return "Closes today";
  }
  return `Closes in ${days} ${days === 1 ? "day" : "days"}`;
};

// PM- followed by 5 digits
const generateRegId = () => `PM-${Math.floor(10000 + Math.random() * 90000)}`;

// Rest parameters collect all the arguments into one array
const logError = (...details) => console.error("PlaceMe:", ...details);