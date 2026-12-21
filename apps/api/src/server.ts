import mongoose from "mongoose";
import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { logger } from "./config/logger";
async function start() {
  await connectDatabase();
  const ready = () => logger.info({ port: env.PORT }, "Mầm Chung đã sẵn sàng");
  // Without a password the API must not be reachable from the network.
  const server = env.LOCAL_USER_EMAIL
    ? app.listen(env.PORT, "127.0.0.1", ready)
    : app.listen(env.PORT, ready);
  const stop = () => {
    server.close(() => {
      void mongoose.disconnect().then(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
void start().catch(() => {
  logger.error(
    "Không thể khởi động. Kiểm tra cấu hình và MongoDB replica set.",
  );
  process.exit(1);
});
