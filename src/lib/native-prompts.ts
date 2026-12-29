// Android shows one permission dialog at a time and drops a second request made
// while the first is open. The location prompt runs at app start, so the
// customer notification prompt waits for it here.

let settle: () => void = () => {};
const settled = new Promise<void>((resolve) => {
  settle = resolve;
});

/** Called once the start-up location prompt is answered (or failed). */
export function markLocationPromptSettled() {
  settle();
}

export function locationPromptSettled(maxWaitMs = 30_000): Promise<void> {
  return Promise.race([
    settled,
    new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}
