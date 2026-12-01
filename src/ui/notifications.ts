let notificationTimeout: number | undefined;

export function showNotification(message: string, kind: "success" | "error" | "info" = "info"): void {
  const container = document.querySelector<HTMLDivElement>("#notification");
  if (!container) {
    return;
  }
  container.textContent = message;
  container.dataset.kind = kind;
  container.hidden = false;
  window.clearTimeout(notificationTimeout);
  notificationTimeout = window.setTimeout(() => {
    container.hidden = true;
  }, 6000);
}
