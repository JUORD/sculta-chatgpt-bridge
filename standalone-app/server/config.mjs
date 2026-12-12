const port = Number.parseInt(process.env.PORT || "3000", 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port");
}

export const config = Object.freeze({
  host: process.env.HOST || "127.0.0.1",
  port,
  nodeEnv: process.env.NODE_ENV || "development"
});
