const levels = {
  info: "INFO",
  warn: "WARN",
  error: "ERROR"
} as const;

function log(level: keyof typeof levels, message: string, meta?: unknown) {
  const timestamp = new Date().toISOString();
  const prefix = levels[level];
  
  if (meta !== undefined) {
    console.log(`[${timestamp}] [${prefix}] ${message}`, meta);
  } else {
    console.log(`[${timestamp}] [${prefix}] ${message}`);
  }
}

export const logger = {
  info:  (msg: string, meta?: unknown) => log("info", msg, meta),
  warn:  (msg: string, meta?: unknown) => log("warn", msg, meta),
  error: (msg: string, meta?: unknown) => log("error", msg, meta),
};
