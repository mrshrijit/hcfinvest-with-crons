/**
 * charting/metrics.js
 * Structured logger + in-process metric counters.
 * Every charting service imports from here — no raw console.log, no silent catch {}.
 */

// ─── Counters ──────────────────────────────────────────────────────────────
const _counters = {};

export const metrics = {
  increment(key, amount = 1) {
    _counters[key] = (_counters[key] || 0) + amount;
  },
  get(key) {
    return _counters[key] || 0;
  },
  getAll() {
    return { ..._counters };
  },
  reset(key) {
    delete _counters[key];
  },
  resetAll() {
    Object.keys(_counters).forEach(k => delete _counters[k]);
  }
};

// ─── Logger ─────────────────────────────────────────────────────────────────
const LOG_LEVEL = process.env.CHARTING_LOG_LEVEL || 'info';
const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

function _log(level, service, message, data) {
  if ((LEVELS[level] ?? 1) < (LEVELS[LOG_LEVEL] ?? 1)) return;

  const entry = {
    ts:      new Date().toISOString(),
    level,
    service,
    message,
    ...(data !== undefined && data !== null ? { data } : {})
  };

  const line = JSON.stringify(entry);
  if (level === 'error') process.stderr.write(line + '\n');
  else                   process.stdout.write(line + '\n');
}

export const logger = {
  debug: (service, message, data) => _log('debug', service, message, data),
  info:  (service, message, data) => _log('info',  service, message, data),
  warn:  (service, message, data) => _log('warn',  service, message, data),
  error: (service, message, data) => _log('error', service, message, data)
};
