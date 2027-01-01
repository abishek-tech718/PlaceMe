const showToast = (message, type = "success") => {
  const toast = createEl("p", message, `toast-message toast-${type}`);
  document.querySelector("#toast").append(toast);
  setTimeout(() => toast.remove(), 4000);
};

const fillOptions = () => {
  const studentOptions = state.students.map(
    ({ registerNo, name }) => new Option(`${registerNo} - ${name}`, registerNo)
  );
  document.querySelector("#student-select").append(...studentOptions);

  const types = [...new Set(state.drives.map((drive) => drive.type))];
  document.querySelector("#role-filter").append(...types.map((type) => new Option(type, type)));
};

const showLoadError = () => {
  const button = createEl("button", "Retry");
  button.type = "button";
  button.addEventListener("click", loadData);
  document.querySelector("#drive-grid").replaceChildren();
  document.querySelector("#drive-status")
    .replaceChildren("Could not load placement drives. Please try again. ", button);
};

const loadData = async () => {
  document.querySelector("#drive-status").textContent = "Loading placement drives...";
  try {
    // One after the other, so a simulated error hits the first call
    const driveList = await getDrives();
    const studentList = await getStudents();
    state.drives = driveList;
    state.students = studentList;
    fillOptions();
    renderDrives();
  } catch (error) {
    logError("Loading failed", error);
    showLoadError();
  }
};

const changeStudent = (event) => {
  state.student = state.students.find((item) => item.registerNo === event.target.value) || null;
  renderProfile();
  renderDrives();

  const panel = document.querySelector("#drive-details");
  const openDrive = state.drives.find((drive) => drive.id === Number(panel.dataset.driveId));
  if (openDrive) {
    showDetails(openDrive);
  }
};

const changeEligibleFilter = (event) => {
  if (event.target.checked && !state.student) {
    event.target.checked = false;
    showToast("Please select your profile.", "warning");
  }
  renderDrives();
};

const toggleTheme = () => {
  const root = document.documentElement;
  const isDark = root.dataset.theme === "dark";
  root.dataset.theme = isDark ? "light" : "dark";
  document.querySelector("#theme-toggle").textContent = isDark ? "Dark mode" : "Light mode";
};

const start = () => {
  document.querySelector("#student-select").addEventListener("change", changeStudent);
  document.querySelector("#eligible-filter").addEventListener("change", changeEligibleFilter);
  ["#band-filter", "#role-filter", "#sort-order"].forEach((selector) => {
    document.querySelector(selector).addEventListener("change", renderDrives);
  });
  document.querySelector("#theme-toggle").addEventListener("click", toggleTheme);
  loadData();
};

start();