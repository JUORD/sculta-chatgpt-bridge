const statusLabel = document.querySelector("#server-status");
const statusDot = document.querySelector(".status-dot");

async function checkServer() {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) throw new Error("Server health check failed");
    const health = await response.json();
    statusLabel.textContent = health.status === "ok" ? "الخادم يعمل" : "الخادم غير جاهز";
    statusDot.classList.toggle("online", health.status === "ok");
  } catch {
    statusLabel.textContent = "تعذر الاتصال بالخادم";
    statusDot.classList.remove("online");
  }
}

checkServer();
