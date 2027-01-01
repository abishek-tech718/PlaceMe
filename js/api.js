// Registrations live in memory and reset on reload
let registrations = [];

// Callback-based delay between 600 and 1200 ms
const delay = (callback) => {
  const time = 600 + Math.random() * 600;
  setTimeout(callback, time);
};

// Every mock call goes through here
const request = (getResult) =>
  new Promise((resolve, reject) => {
    const errorSwitch = document.querySelector("#simulate-error");
    const shouldFail = errorSwitch.checked;
    errorSwitch.checked = false; // only this call fails

    delay(() => {
      if (shouldFail) {
        reject(new Error("Server unavailable. Please try again."));
        return;
      }
      try {
        resolve(getResult());
      } catch (error) {
        reject(error);
      }
    });
  });

const getDrives = () => request(() => [...drives]);

const getStudents = () => request(() => [...students]);

const registerDrive = (data) =>
  request(() => {
    const exists = registrations.some(
      (item) => item.driveId === data.driveId && item.registerNo === data.registerNo
    );
    if (exists) {
      throw new Error("You have already registered for this drive.");
    }
    const registration = { ...data, regId: generateRegId(), status: "Registered" };
    registrations = [...registrations, registration];
    return { ...registration };
  });

const withdrawDrive = (regId) =>
  request(() => {
    registrations = registrations.filter((item) => item.regId !== regId);
    return regId;
  });

// Returns the status that comes after the current one
const getRoundUpdates = (currentStatus) =>
  request(() => {
    if (currentStatus === "Registered") {
      return "Shortlisted";
    }
    if (currentStatus === "Shortlisted") {
      return "Round 1 Cleared";
    }
    return Math.random() < 0.5 ? "Selected" : "Not Selected";
  });