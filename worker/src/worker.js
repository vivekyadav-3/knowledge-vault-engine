import { Worker } from "bullmq";
import { connection } from "../../shared/redis.js";
import { QUEUE_NAME, JOB_TYPES } from "../../shared/constants.js";
import { scrapeProcessor } from "./processors/scrapeProcessor.js";
import { resizeImageProcessor } from "./processors/imageProcessor.js";
import { textProcessor } from "./processors/textProcessor.js";
import { thumbnailProcessor } from "./processors/thumbnailProcessor.js";
import { query } from "./db/db.js";

const updateJobStatus = async (dbId, status, result = null) => {
  if (result) {
    await query(
      `UPDATE jobs SET status = $1, result = $2, completed_at = NOW() WHERE id = $3`,
      [status, JSON.stringify(result), dbId]
    );
  } else {
    await query(
      `UPDATE jobs SET status = $1 WHERE id = $2`,
      [status, dbId]
    );
  }
};

const worker = new Worker(QUEUE_NAME, async (job) => {
  const { dbId, url } = job.data;
  
  try {
    // Mark as processing in Postgres
    await updateJobStatus(dbId, 'processing');
    console.log(`Job ${dbId} [TYPE: ${job.name}] started processing.`);
    
    let result;
    if (job.name === JOB_TYPES.SCRAPE) {
      result = await scrapeProcessor(job.data);
    } else if (job.name === JOB_TYPES.RESIZE_IMAGE) {
      result = await resizeImageProcessor(job.data);
    } else if (job.name === JOB_TYPES.ANALYZE_TEXT) {
      result = await textProcessor(job.data);
    } else if (job.name === JOB_TYPES.GENERATE_THUMBNAIL) {
      result = await thumbnailProcessor(job.data);
    } else {
      throw new Error(`Unknown job type: ${job.name}`);
    }

    // Mark as completed in Postgres
    await updateJobStatus(dbId, 'completed', result);
    console.log(`Job ${dbId} completed successfully.`);
    return result;
  } catch (error) {
    console.error(`Job ${dbId} failed: ${error.message}`);
    await updateJobStatus(dbId, 'failed', { error: error.message });
    throw error;
  }
}, { 
  connection,
  concurrency: 5 // Prevents the server from crashing by strictly limiting it to processing 5 jobs simultaneously
});

worker.on('error', err => {
  console.error("Worker Error:", err);
});

console.log("Worker is running and listening for jobs...");
