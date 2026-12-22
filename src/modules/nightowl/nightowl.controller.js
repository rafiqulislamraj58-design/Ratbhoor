import { getNightOwlScheduleState } from "./nightowl.schedule.js";
import { nightOwlStore } from "./nightowl.queue.js";

export const getNightOwlStatus = (req, res) => {
  const schedule = getNightOwlScheduleState(new Date());
  res.status(200).json({
    success: true,
    schedule,
    ramState: nightOwlStore.getStats(),
  });
};