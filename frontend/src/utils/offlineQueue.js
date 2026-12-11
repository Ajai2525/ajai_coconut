import { api } from "../api/client";

const QUEUE_KEY = "cocosmart_offline_queue_v1";

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("cocosmart-offline-queue-changed"));
}

export function enqueueOfflineItem(entityType, payload) {
  const queue = getOfflineQueue();
  const uuid =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `off-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const item = {
    client_tx_uuid: uuid,
    entity_type: entityType,
    payload,
    queued_at: new Date().toISOString(),
  };
  queue.push(item);
  saveOfflineQueue(queue);
  return item;
}

export function removeOfflineItems(uuids) {
  const drop = new Set(uuids);
  const next = getOfflineQueue().filter((x) => !drop.has(x.client_tx_uuid));
  saveOfflineQueue(next);
}

export async function syncOfflineQueue() {
  const queue = getOfflineQueue();
  if (!queue.length) return { synced_count: 0, failed_count: 0, results: [] };
  const res = await api.post("/sync/batch", { items: queue });
  const doneIds = (res.results || [])
    .filter((r) => r.status === "synced" || r.status === "already_synced")
    .map((r) => r.client_tx_uuid);
  if (doneIds.length) removeOfflineItems(doneIds);
  return res;
}
