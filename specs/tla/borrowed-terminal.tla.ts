// One existing terminal, one grant and a second prompt competing with handoff.
let phase = "human";
let fresh = true;
let queued = false;
let pending = false;
let human = true;
let owns = false;
let borrowed = false;
let stale = false;
let killed = false;

function bind(owned: boolean) {
  if (phase !== "human" || !fresh) return;
  owns = owned;
  borrowed = !owned;
  human = false;
  phase = "active";
}
export function borrow() {
  bind(false);
}
export function own() {
  bind(true);
}
export function enqueue() {
  if (phase === "active" && fresh) queued = true;
}
export function dispatch() {
  if (phase !== "active" || pending || !fresh || !queued) return;
  pending = true;
  queued = false;
}
export function commit() {
  if (!pending || phase !== "active" || !fresh) return;
  if (human || !fresh) stale = true;
  pending = false;
}
function withdraw() {
  queued = false;
  phase = "draining";
}
export function takeover() {
  if (phase === "active") withdraw();
}
export function replace() {
  fresh = false;
  queued = false;
}
export function settle() {
  if (phase === "draining") pending = false;
}
export function release() {
  if (phase !== "draining" || pending) return;
  phase = "released";
  human = true;
}
export function forceClose() {
  if (phase === "active") withdraw();
  if (phase !== "released") return;
  if (owns && fresh) killed = true;
  phase = "closed";
}
export const exclusive = () => !(human && (pending || queued));
export const verified = () => !stale && (!queued || fresh);
export const survives = () => !borrowed || !killed;
