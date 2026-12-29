"use strict";
(async () => {
  const status = await window.vaultApi.authStatus();
  const statusEl = document.getElementById("status");
  const logoutButton = document.getElementById("logout");
  const updateStatus = (result) => {
    statusEl.textContent = result.signedIn ? "Signed in" : "Signed out";
  };
  updateStatus(status);
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      updateStatus(await window.vaultApi.logout());
    } finally {
      logoutButton.disabled = false;
    }
  });
})();
