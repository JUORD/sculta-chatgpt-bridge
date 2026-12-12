const statusLabel = document.querySelector("#server-status");
const statusDot = document.querySelector(".status-dot");

async function checkServer() {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) throw new Error("Server health check failed");
    const health = await response.json();
    const readyProviders = (health.providers || []).filter((provider) => provider.configured).length;
    statusLabel.textContent = health.status !== "ok" ? "الخادم غير جاهز" : readyProviders ? `الخادم يعمل · ${readyProviders} مزود جاهز` : "الخادم يعمل · لم يتم إعداد مزود AI";
    statusDot.classList.toggle("online", health.status === "ok");
  } catch {
    statusLabel.textContent = "تعذر الاتصال بالخادم";
    statusDot.classList.remove("online");
  }
}

checkServer();
