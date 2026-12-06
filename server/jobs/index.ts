import { startExpireOrdersJob } from "./expireOrders";
import { startCheckHeartbeatJob } from "./checkHeartbeat";
import { startCheckDisputesJob } from "./checkDisputes";
import { startRetryWebhooksJob } from "./retryWebhooks";

export function startJobs() {
  console.log("Запуск фоновых задач...");
  startExpireOrdersJob();
  startCheckHeartbeatJob();
  startCheckDisputesJob();
  startRetryWebhooksJob();
  console.log("Все задачи запущены.");
}
