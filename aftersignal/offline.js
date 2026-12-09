if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"}).catch(error=>{
    console.warn("Offline setup unavailable:",error.message);
  });
}
