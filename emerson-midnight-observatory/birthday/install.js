const installButton = document.getElementById("birthday-install");
const installStatus = document.getElementById("birthday-install-status");
let birthdayInstallPrompt;

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  birthdayInstallPrompt = event;
  installButton.hidden = false;
});

window.addEventListener("appinstalled", () => {
  installButton.hidden = true;
});

installButton.addEventListener("click", async () => {
  if (!birthdayInstallPrompt) return;
  const prompt = birthdayInstallPrompt;
  birthdayInstallPrompt = null;
  installButton.hidden = true;
  try {
    await prompt.prompt();
  } catch {
    installStatus.textContent = "Use your browser’s menu to install Birthday Edition.";
  }
});

async function prepareBirthdayOffline() {
  if (!("serviceWorker" in navigator)) {
    installStatus.textContent = "Use the offline ZIP to play without a connection.";
    return;
  }
  try {
    const workerUrl = new URL("sw.js", location.href).href;
    const showReady = () => { installStatus.textContent = "Ready to play offline."; };
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (navigator.serviceWorker.controller?.scriptURL === workerUrl) showReady();
    });
    const registration = await navigator.serviceWorker.register("sw.js", {updateViaCache:"none"});
    if (registration.active?.state === "activated") {
      showReady();
      return;
    }
    const worker = registration.installing || registration.waiting || registration.active;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "activated") showReady();
      if (worker.state === "redundant") installStatus.textContent = "Offline setup didn’t finish. Reload online or download the ZIP.";
    });
  } catch {
    installStatus.textContent = "Offline setup didn’t finish. Reload online or download the ZIP.";
  }
}
prepareBirthdayOffline();
