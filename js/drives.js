// data.js already uses the names "drives" and "students", so we keep ours in state
const state = { drives: [], students: [], student: null };

// Creates an element with plain text (never innerHTML)
const createEl = (tag, text = "", className = "") => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) {
    element.className = className;
  }
  return element;
};

const createRow = (values, cellTag = "td") => {
  const row = document.createElement("tr");
  row.append(...values.map((value) => createEl(cellTag, value)));
  return row;
};

/* ---------- Eligibility ---------- */
const makeCheck = (name, required, yours, passed, reason) =>
  ({ name, required, yours, passed, reason });

const getChecks = (drive, student) => {
  const { depts, cgpa, backlogs, tenth, twelfth, batch } = drive.criteria;
  return [
    makeCheck("Department", depts.join(", "), student.department,
      depts.includes(student.department), "your department is not included"),
    makeCheck("CGPA", `${cgpa} or more`, student.cgpa,
      student.cgpa >= cgpa, "CGPA is below the minimum"),
    makeCheck("Active backlogs", `${backlogs} or fewer`, student.backlogs,
      student.backlogs <= backlogs, "too many active backlogs"),
    makeCheck("10th %", `${tenth} or more`, student.tenth,
      student.tenth >= tenth, "10th percentage is below the minimum"),
    makeCheck("12th %", `${twelfth} or more`, student.twelfth,
      student.twelfth >= twelfth, "12th percentage is below the minimum"),
    makeCheck("Batch", batch, student.batch,
      student.batch === batch, "batch year does not match")
  ];
};

const isEligible = (drive, student) =>
  getChecks(drive, student).every((check) => check.passed);

/* ---------- Profile ---------- */
const renderProfile = () => {
  const card = document.querySelector("#profile-card");
  card.replaceChildren();
  const { student } = state;
  if (!student) {
    return;
  }
  const lines = [
    `Name: ${student.name}`,
    `Register No.: ${student.registerNo}`,
    `Department: ${student.department}`,
    `Batch: ${student.batch}`,
    `CGPA: ${student.cgpa}`,
    `Active backlogs: ${student.backlogs}`,
    `10th: ${student.tenth}%`,
    `12th: ${student.twelfth}%`,
    `Placed: ${student.placed ? `Yes, ${student.currentPackage} LPA` : "No"}`
  ];
  card.append(...lines.map((line) => createEl("p", line)));
};

/* ---------- Cards ---------- */
const createBadge = (text, type) => createEl("span", text, `badge badge-${type}`);

const createLogo = (drive) => {
  const image = createEl("img", "", "logo");
  image.src = drive.logo;
  image.alt = `${drive.company} logo`;
  image.addEventListener("error", () => {
    image.src = "assets/images/placeholder.svg";
  }, { once: true });
  return image;
};

const createCard = (drive) => {
  const card = createEl("article", "", "drive-card");
  const closed = daysUntil(drive.deadline) < 0;

  card.append(
    createLogo(drive),
    createEl("h3", drive.company),
    createEl("p", drive.role),
    createEl("p", `Package: ${drive.packageLpa} LPA`),
    createEl("p", `Location: ${drive.location.join(", ")}`),
    createEl("p", `Drive date: ${formatDate(drive.driveDate)}`),
    createEl("p", `Deadline: ${formatDate(drive.deadline)}`),
    createEl("p", `Departments: ${drive.criteria.depts.join(", ")}`),
    createBadge(deadlineText(drive.deadline), closed ? "error" : "warning")
  );
  card.lastElementChild.classList.add("badge-deadline");

  if (state.student) {
    const eligible = isEligible(drive, state.student);
    card.append(createBadge(eligible ? "Eligible" : "Not eligible", eligible ? "success" : "error"));
  }

  const button = createEl("button", "View details");
  button.type = "button";
  button.addEventListener("click", () => showDetails(drive));
  card.append(button);
  return card;
};

/* ---------- Details ---------- */
const createChecklist = (drive) => {
  const table = document.createElement("table");
  const head = document.createElement("thead");
  const body = document.createElement("tbody");
  head.append(createRow(["Criterion", "Required", "Yours", "Result"], "th"));

  getChecks(drive, state.student || {}).forEach((check) => {
    const result = check.passed ? "Pass" : `Fail: ${check.reason}`;
    const yours = state.student ? check.yours : "-";
    body.append(createRow([check.name, check.required, yours, state.student ? result : "-"]));
  });

  table.append(createEl("caption", "Eligibility"), head, body);
  return table;
};

const showDetails = (drive) => {
  const panel = document.querySelector("#drive-details");
  const rounds = document.createElement("ul");
  rounds.append(...drive.rounds.map(({ name, date }) => createEl("li", `${name}: ${formatDate(date)}`)));

  const register = createEl("button", "Register for this drive");
  register.type = "button";
  register.addEventListener("click", () => {
    if (typeof openRegistration === "function") {
      openRegistration(drive);
    }
  });

  panel.replaceChildren(
    createEl("h3", `${drive.company} - ${drive.role}`),
    createEl("p", drive.description),
    createChecklist(drive),
    createEl("h3", "Rounds"),
    rounds,
    register
  );
  panel.dataset.driveId = drive.id;
  panel.hidden = false;
  panel.scrollIntoView({ block: "nearest" });
};

/* ---------- Filters ---------- */
const inBand = (lpa, band) => {
  if (band === "low") {
    return lpa < 4;
  }
  if (band === "mid") {
    return lpa >= 4 && lpa < 8;
  }
  if (band === "high") {
    return lpa >= 8;
  }
  return true;
};

const getVisibleDrives = () => {
  const band = document.querySelector("#band-filter").value;
  const role = document.querySelector("#role-filter").value;
  const order = document.querySelector("#sort-order").value;
  const onlyEligible = document.querySelector("#eligible-filter").checked;

  const filtered = state.drives.filter((drive) =>
    inBand(drive.packageLpa, band) &&
    (role === "all" || drive.type === role) &&
    (!onlyEligible || (state.student && isEligible(drive, state.student)))
  );

  return [...filtered].sort((a, b) => {
    const difference = toDate(a.driveDate) - toDate(b.driveDate);
    return order === "asc" ? difference : -difference;
  });
};

const clearFilters = () => {
  document.querySelector("#band-filter").value = "all";
  document.querySelector("#role-filter").value = "all";
  document.querySelector("#eligible-filter").checked = false;
  renderDrives();
};

const renderDrives = () => {
  const list = getVisibleDrives();
  const status = document.querySelector("#drive-status");
  document.querySelector("#drive-grid").replaceChildren(...list.map(createCard));

  if (list.length > 0) {
    status.textContent = `${list.length} drives shown`;
    return;
  }
  const button = createEl("button", "Clear filters");
  button.type = "button";
  button.addEventListener("click", clearFilters);
  status.replaceChildren("No drives match your filters. ", button);
};