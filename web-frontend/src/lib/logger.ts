type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  service: string;
  [key: string]: unknown;
}

const SERVICE_NAME = process.env.SERVICE_NAME ?? 'kisaanmela-web';
const IS_PROD = process.env.NODE_ENV === 'production';

function emit(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const entry: LogEntry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    service: SERVICE_NAME,
    ...meta,
  };

  if (IS_PROD) {
    // Structured JSON for log aggregators (Vercel, Datadog, etc.)
    const line = JSON.stringify(entry);
    if (level === 'error' || level === 'warn') {
      process.stderr.write(line + '\n');
    } else {
      process.stdout.write(line + '\n');
    }
  } else {
    // Human-readable in development
    const prefix = `[${entry.timestamp}] ${level.toUpperCase().padEnd(5)} [${SERVICE_NAME}]`;
    const metaStr = meta && Object.keys(meta).length ? ' ' + JSON.stringify(meta) : '';
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    fn(`${prefix} ${message}${metaStr}`);
  }
}

export const logger = {
  debug: (message: string, meta?: Record<string, unknown>) => emit('debug', message, meta),
  info: (message: string, meta?: Record<string, unknown>) => emit('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => emit('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => emit('error', message, meta),

  /** Log an HTTP request (use in API route handlers). */
  request: (method: string, path: string, statusCode: number, durationMs: number, meta?: Record<string, unknown>) =>
    emit(statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info', `${method} ${path} ${statusCode}`, {
      method,
      path,
      statusCode,
      durationMs,
      ...meta,
    }),
};
