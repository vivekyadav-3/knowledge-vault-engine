import { Redis } from "ioredis";

const redisOptions = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
  maxRetriesPerRequest: null,
};

export const connection = new Redis(redisOptions);

connection.on("error", (err) => {
  console.error("Redis Client Error:", err);
});
