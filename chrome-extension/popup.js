document.getElementById("openResearch").addEventListener("click", async () => {
  await chrome.tabs.create({
    url: chrome.runtime.getURL("research.html"),
  });
  window.close();
});
