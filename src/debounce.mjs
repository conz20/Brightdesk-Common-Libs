const MAX_TIMER_DELAY_MS = 2_147_483_647;

/**
 * Debounces a callback until `delayMs` has elapsed since its most recent call.
 *
 * The latest arguments and call-site `this` value are passed to the callback.
 * The returned function exposes `cancel()`, `flush()` and `pending()` so a
 * caller can manage work during view teardown or an explicit save/submit.
 *
 * This helper schedules local callbacks only. It does not persist data, perform
 * I/O or create a background task; the caller owns the callback's side effects.
 *
 * @template {(...args: any[]) => any} T
 * @param {T} callback
 * @param {number} [delayMs=75]
 * @returns {T & { cancel: () => void, flush: () => ReturnType<T> | undefined, pending: () => boolean }}
 */
export function debounce(callback, delayMs = 75) {
  if (typeof callback !== 'function') {
    throw new TypeError('Debounce callback must be a function.');
  }
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > MAX_TIMER_DELAY_MS) {
    throw new RangeError(`Debounce delay must be an integer from 0 to ${MAX_TIMER_DELAY_MS} milliseconds.`);
  }

  let timer = null;
  let latestArgs = null;
  let latestThis = undefined;

  const invoke = () => {
    const args = latestArgs;
    const thisValue = latestThis;
    timer = null;
    latestArgs = null;
    latestThis = undefined;
    return callback.apply(thisValue, args ?? []);
  };

  const debounced = function (...args) {
    if (timer !== null) clearTimeout(timer);
    latestArgs = args;
    latestThis = this;
    timer = setTimeout(invoke, delayMs);
  };

  debounced.cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    latestArgs = null;
    latestThis = undefined;
  };

  debounced.flush = () => {
    if (timer === null) return undefined;
    clearTimeout(timer);
    return invoke();
  };

  debounced.pending = () => timer !== null;

  return debounced;
}
