# Debounce API

`debounce(callback, delayMs = 75)` returns a function that invokes the callback after the delay has elapsed without another call. A burst of calls produces one callback invocation using the latest arguments and call-site receiver.

## API

```js
import { debounce } from 'brightdesk-common-libs/debounce';

const saveSearch = debounce((query) => {
  // Update local search state or ask a product-owned local service to search.
}, 180);

saveSearch('budget');
saveSearch('budget report');
```

The returned function has three management methods:

- `cancel()` clears the pending callback and its captured arguments.
- `flush()` invokes a pending callback immediately and returns its result. It returns `undefined` when no callback is pending.
- `pending()` reports whether a callback is scheduled.

The delay must be an integer between 0 and 2,147,483,647 milliseconds. The callback must be a function. Invalid values throw before a timer is scheduled.

The helper preserves the most recent call's `this` value and arguments. It is framework-neutral and uses the host's standard timer functions.

## Lifecycle and privacy boundary

A debounced callback is still the caller's work. Call `cancel()` when a view or owner is disposed if the callback must not run after teardown; use `flush()` where the product explicitly requires pending work to complete before a user-requested action. The utility does not own document state, persist data, access the filesystem, send network requests, perform background jobs, or provide automatic save guarantees.

Do not debounce security checks, destructive confirmations, or other actions whose timing is part of their safety contract. For document autosave, the product must define its own durability, failure, retry and shutdown behaviour.

## Tests

`test/debounce.test.mjs` covers trailing-call coalescing, receiver/argument preservation, cancellation, flush result, idle management calls and invalid input.
