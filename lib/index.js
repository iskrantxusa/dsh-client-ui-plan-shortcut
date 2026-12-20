/**
 * Host half of the plan-mode shortcut.
 *
 * The feature lives entirely in the browser half. This row exists so the Loader
 * can find the package and the client module scanner can serve `lib/client.js`
 * from its `dsh.client` declaration. Keep it side-effect free: it must not touch
 * the model, the tools, or a Session.
 */

/** Host plugin body: intentionally empty. */
export function apply() {}
