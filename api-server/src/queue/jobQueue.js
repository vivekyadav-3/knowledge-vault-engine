import { Queue } from "bullmq";
import { connection } from "../../../shared/redis.js";
import { QUEUE_NAME } from "../../../shared/constants.js";

export const jobQueue = new Queue(QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 3, // If a job fails (e.g., website is temporarily down), retry it 3 times
    backoff: {
      type: 'exponential', // Wait 1s, then 2s, then 4s...
      delay: 1000, 
    },
    removeOnComplete: true, // Don't bloat Redis with finished jobs
    removeOnFail: false // Keep failed jobs in Redis for debugging
  }
});
