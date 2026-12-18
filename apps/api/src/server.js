import { app } from "./app.js";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { startSockets } from "./realtime/socket.js";
import { startNotifications } from "./services/notificationService.js";
import { startDeletions } from "./services/privacyService.js";

const server = app.listen(config.PORT, () => {
    logger.info(`Server running on http://localhost:${config.PORT}`);
});
// the same server and port: requests that ask to upgrade go to the socket code
startSockets(server);
// and when an order ships, the customer's phones hear about it
startNotifications();
// and once an hour, the account deletions whose waiting period is over
startDeletions();

process.on("unhandledRejection", err => {
    logger.fatal({ err }, "unhandled rejection, shutting down");
    process.exit(1);
});
