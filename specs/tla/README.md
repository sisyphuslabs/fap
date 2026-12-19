# Protocol interleavings

These are bounded safety checks, not host implementations. From the repository root, with Node 24, Java and `tla-ts` 0.0.22 installed, run:

```sh
for spec in specs/tla/*.tla.ts; do tla "$spec" -noTE || exit 1; done
```

- `link-retry` follows one read or write on a pipe or per-call route. Only an unanswered pipe read can try again, once on a fresh pipe. An unanswered write may have run.
- `queue-close` starts with one running turn, one follow-up and a live child. Interrupt, completion, retraction, dispatch and force close can race. A successful close requires an empty queue and a reaped child.
- `remote-close` separates transport loss from host execution. A write can reach the host even after the caller loses its link. Queue publication must precede the closing transition, even if validation happened earlier. An accepted receipt stays valid when close later cancels the queued turn.
- `session-launch` checks the saved session id and optional file at the next process launch. A parented process without a session gets the paragraph; a resumed one does not.
- `queue-restart` starts after one answered prompt. Two queued prompts can race with process replacement and cancellation before dispatch. Only the first delivered prompt of a fresh replacement carries context. For negative controls, omit the pending reset at launch, reset it on resume too, or clear it at cancellation.

- `ack-window` starts with the second prompt on the wire. Only its matching acceptance opens the response window. Drop untagged frames before acceptance and previous-turn tags even after it. Remove either guard in `receive` to see the difference.
- `queue-ack` adds a third, locally queued turn. An agent's `queued` acknowledgement still occupies the wire. Allow dispatch while the middle turn is `queued` to violate exclusivity.

- `borrowed-terminal` checks that takeover drains pending dispatch before enabling human input. Remove the pending check in release to admit a second writer. Removing the freshness check from commit lets a delayed dispatch reach a replacement.

`manifest.json` maps each model to its protocol documents. The models do not establish liveness, cover unbounded queues, or test an actual host. As negative controls in disposable copies, allow an unanswered pipe write to retry, remove the running-turn check from dispatch, or skip the host check in publish. Each change should produce a counterexample.
