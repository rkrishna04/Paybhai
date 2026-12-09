import webpush from "web-push";
import { getPushSubscriptionsForUsers, removePushSubscription } from "./db";

const DEFAULT_PUBLIC_KEY =
  "BIaZWgs7RCBwc6aEZZXRND_o89hPZEueMayr91ODJ4t9rw257ES5yYQlCd-1Q8hTcgTQ7Ita4FtUUN_ndT0HmPI";
const DEFAULT_PRIVATE_KEY =
  "LXHX8NjJjJ3GbjQc4TmcTJ_Zy9zuQcOUxJxBPV6e5Iw";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || DEFAULT_PUBLIC_KEY;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || DEFAULT_PRIVATE_KEY;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@paybhai.app";

let configured = false;
function ensureVapid() {
  if (!configured) {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    configured = true;
  }
}

export function getPublicVapidKey(): string {
  return VAPID_PUBLIC_KEY;
}

export async function sendPushToUsers(
  userIds: string[],
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<{ sent: number; failed: number }> {
  if (userIds.length === 0) return { sent: 0, failed: 0 };
  const subs = await getPushSubscriptionsForUsers(userIds);
  if (subs.length === 0) return { sent: 0, failed: 0 };

  ensureVapid();
  const dataStr = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/dashboard",
    tag: payload.tag || `paybhai-${Date.now()}`,
  });

  let sent = 0;
  let failed = 0;

  const pushAll = Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          dataStr,
          { timeout: 1200 }
        );
        sent++;
      } catch (err: unknown) {
        failed++;
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await removePushSubscription(sub.endpoint).catch(() => {});
        }
      }
    })
  );

  // Strict 1.4s latency ceiling so slow push relays never stall user requests
  await Promise.race([
    pushAll,
    new Promise((resolve) => setTimeout(resolve, 1400)),
  ]);

  return { sent, failed };
}
