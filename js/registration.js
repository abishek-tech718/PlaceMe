const STATUS_WAIT_MS = 5000;
let myRegistrations = [];
let selectedDrive = null;

const form = document.querySelector("#register-form");
const submitButton = document.querySelector("#register-button");

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

const findRegistration = (regId) => myRegistrations.find((item) => item.regId === regId);

/* ---------- Rules ---------- */
// Returns the reason registration is blocked, or "" if it is allowed
const getProblem = (drive) => {
  const { student } = state;
  if (!student) {
    return "Please select your profile.";
  }
  if (daysUntil(drive.deadline) < 0) {
    return "Registration for this drive has closed.";
  }
  if (!isEligible(drive, student)) {
    const reasons = getChecks(drive, student)
      .filter((check) => !check.passed)
      .map((check) => check.reason);
    return `You are not eligible: ${reasons.join(", ")}.`;
  }
  if (student.placed && drive.packageLpa < student.currentPackage * 1.5) {
    return "As per policy, you can apply only to drives offering at least 1.5x your current package.";
  }
  const registered = myRegistrations.some(
    (item) => item.driveId === drive.id && item.registerNo === student.registerNo
  );
  return registered ? "You have already registered for this drive." : "";
};

/* ---------- Form ---------- */
const clearErrors = () => {
  ["#resume-error", "#location-error", "#confirm-error"].forEach((selector) => {
    document.querySelector(selector).textContent = "";
  });
};

const showSummary = () => {
  const summary = document.querySelector("#eligibility-summary");
  if (!selectedDrive) {
    summary.replaceChildren(createEl("p", "Choose a drive to register."));
    submitButton.disabled = false;
    return;
  }
  const problem = getProblem(selectedDrive);
  const { company, role, packageLpa } = selectedDrive;
  summary.replaceChildren(
    createEl("h3", `${company} - ${role} (${packageLpa} LPA)`),
    createEl("p", problem || "You are eligible to register.")
  );
  submitButton.disabled = problem !== "";
};

const openRegistration = (drive) => {
  selectedDrive = drive;
  form.reset();
  clearErrors();

  const select = document.querySelector("#location");
  select.replaceChildren(
    new Option("Select a location", ""),
    ...drive.location.map((place) => new Option(place, place))
  );
  document.querySelector("#location-field").hidden = drive.location.length < 2;

  showSummary();
  document.querySelector("#register").scrollIntoView();
};

const validateForm = () => {
  clearErrors();
  const resumeName = form.elements.resumeName.value.trim();
  const needsLocation = selectedDrive.location.length > 1;
  const location = needsLocation ? form.elements.location.value : selectedDrive.location[0];
  let valid = true;

  if (!/^.+\.pdf$/i.test(resumeName)) {
    document.querySelector("#resume-error").textContent = "Please enter a PDF resume file name.";
    valid = false;
  }
  if (!location) {
    document.querySelector("#location-error").textContent = "Please choose a preferred location.";
    valid = false;
  }
  if (!form.elements.confirm.checked) {
    document.querySelector("#confirm-error").textContent = "Please confirm your details are correct.";
    valid = false;
  }
  return valid ? { resumeName, location } : null;
};

const submitRegistration = async (event) => {
  event.preventDefault();
  if (!selectedDrive) {
    showToast("Choose a drive to register.", "warning");
    return;
  }
  const problem = getProblem(selectedDrive);
  if (problem) {
    showToast(problem, "warning");
    return;
  }
  const values = validateForm();
  if (!values) {
    return;
  }

  const drive = selectedDrive;
  const { registerNo } = state.student;
  submitButton.disabled = true;
  submitButton.textContent = "Registering...";

  try {
    const registration = await registerDrive({ ...values, driveId: drive.id, registerNo });
    myRegistrations = [...myRegistrations, registration];
    const message = `Registered for ${drive.company} (${drive.role}, ${drive.packageLpa} LPA). ID ${registration.regId}.`;
    showToast(message);
    form.reset();
    renderMyDrives();
    showSummary();
    document.querySelector("#eligibility-summary").append(createEl("p", message));
    trackStatus(registration.regId);
  } catch (error) {
    logError("Registration failed", error);
    showToast(error.message || "Something went wrong. Please try again.", "error");
  } finally {
    submitButton.textContent = "Register";
    submitButton.disabled = selectedDrive !== null && getProblem(selectedDrive) !== "";
  }
};

/* ---------- My Drives ---------- */
const getRoundName = (status) => {
  if (status === "Selected" || status === "Not Selected") {
    return "Completed";
  }
  return status === "Round 1 Cleared" ? "Technical" : "Aptitude";
};

const canWithdraw = (drive) => toDate(drive.driveDate) - new Date() >= DAY_MS;

const withdraw = async (regId, button) => {
  button.disabled = true;
  button.textContent = "Withdrawing...";
  try {
    await withdrawDrive(regId);
    myRegistrations = myRegistrations.filter((item) => item.regId !== regId);
    renderMyDrives();
    showSummary();
    showToast("Registration withdrawn.");
  } catch (error) {
    logError("Withdrawal failed", error);
    showToast(error.message || "Something went wrong. Please try again.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Withdraw";
  }
};

const createMyRow = (registration) => {
  const drive = state.drives.find((item) => item.id === registration.driveId);
  const { regId, status } = registration;
  const row = createRow([
    regId, drive.company, drive.role, formatDate(drive.driveDate), getRoundName(status), status
  ]);

  const action = createEl("td");
  if (canWithdraw(drive)) {
    const button = createEl("button", "Withdraw");
    button.type = "button";
    button.addEventListener("click", () => withdraw(regId, button));
    action.append(button);
  } else {
    action.textContent = "Closed";
  }
  row.append(action);
  return row;
};

const createSchedule = ({ driveId }) => {
  const { company, rounds } = state.drives.find((item) => item.id === driveId);
  const block = createEl("article");
  const list = createEl("ul");
  list.append(...rounds.map(({ name, date }) => createEl("li", `${name}: ${formatDate(date)}`)));
  block.append(createEl("h3", company), list);
  return block;
};

const renderMyDrives = () => {
  const mine = myRegistrations.filter((item) => item.registerNo === state.student?.registerNo);
  const body = document.querySelector("#my-drives-body");

  if (mine.length === 0) {
    const row = createEl("tr");
    const cell = createEl("td", "No registrations yet.");
    cell.colSpan = 7;
    row.append(cell);
    body.replaceChildren(row);
  } else {
    body.replaceChildren(...mine.map(createMyRow));
  }
  document.querySelector("#schedules").replaceChildren(...mine.map(createSchedule));
};

// Moves one registration through its statuses, in order
const trackStatus = async (regId) => {
  await wait(STATUS_WAIT_MS);
  const registration = findRegistration(regId);
  if (!registration) {
    return; // withdrawn
  }
  try {
    const status = await getRoundUpdates(registration.status);
    if (!findRegistration(regId)) {
      return;
    }
    myRegistrations = myRegistrations.map(
      (item) => (item.regId === regId ? { ...item, status } : item)
    );
    renderMyDrives();
    if (status === "Selected" || status === "Not Selected") {
      return;
    }
  } catch (error) {
    logError("Status update failed", error);
    showToast("Could not update status. Retrying soon.", "error");
  }
  trackStatus(regId);
};

/* ---------- Events ---------- */
form.addEventListener("submit", submitRegistration);

// Listening on document means app.js has already updated state.student
document.addEventListener("change", (event) => {
  if (event.target.id !== "student-select") {
    return;
  }
  if (selectedDrive) {
    form.reset();
    clearErrors();
  }
  showSummary();
  renderMyDrives();
});

// Copies the chosen file's name into the text box
document.querySelector("#resume-file").addEventListener("change", (event) => {
  const [file] = event.target.files;
  form.elements.resumeName.value = file ? file.name : "";
  document.querySelector("#resume-error").textContent = "";
});