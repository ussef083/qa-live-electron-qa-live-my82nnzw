"use strict";
(async () => {
  const status = await window.vaultApi.authStatus();
  document.getElementById("status").textContent = status.signedIn ? "Signed in" : "Signed out";
})();
