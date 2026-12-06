import { startExpireOrdersJob } from "./expireOrders";
import { startCheckHeartbeatJob } from "./checkHeartbeat";
import { startCheckDisputesJob } from "./checkDisputes";

export function startJobs() {
  console.log("Запуск фоновых задач...");
  startExpireOrdersJob();
  startCheckHeartbeatJob();
  startCheckDisputesJob();
  console.log("Все задачи запущены.");
}
