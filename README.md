<div align="center">

# FAP: For Agent Protocol
One protocol for running coding agents in the background, on this machine or another one.

[![Spec](https://img.shields.io/badge/spec-v1-0b7285)](docs/protocol/overview.mdx)
[![Status](https://img.shields.io/badge/status-draft-orange)](docs/protocol/roadmap.mdx)
[![Reference implementation](https://img.shields.io/badge/reference-fap--drivers-1f6feb)](https://github.com/sisyphuslabs/fap-drivers)
[![Runtime](https://img.shields.io/badge/bun-%E2%89%A51.4-black)](https://bun.sh)

[Introduction](docs/get-started/introduction.mdx) · [Architecture](docs/get-started/architecture.mdx) · [Protocol](docs/protocol/overview.mdx) · [Schema](docs/protocol/schema.mdx) · [Examples](docs/examples/minimal-agent.mdx)

</div>

## Why FAP

A caller is a program that wants an agent to do some work and tell it when it's done. The agent might be Claude Code, Codex, an ACP agent, a terminal UI or something you wrote last night. It might run on your laptop or on another machine across the network. FAP is the contract between those two sides.

Between them sits a host, the program that starts agent processes, keeps their conversations and records what they report. The caller talks to the host with one set of thread calls. It creates a thread (one conversation with one agent), sends it a message, reads the answer, steers the running turn and closes the thread. The agent talks to the host in JSON, one object per line on its stdin and stdout.

Neither side needs code from the other. The same calls also reach a host on another machine, through a connection called a link.

| | FAP | [ACP](https://agentclientprotocol.com) | MCP |
|---|---|---|---|
| Connects | A program to agents nobody is watching | An editor to an agent a person is watching | An agent to tools |
| Typical caller | An orchestrator running ten children | An editor | An agent |
| Knowing when work is done | A create with a prompt and every send return a receipt with a watch command, so the caller doesn't poll | The user watches the session | Not its job |
| Other machines | Reaches threads on machines it doesn't run on, through a link | Not its focus | Not its focus |

FAP borrows ACP's ideas where they fit and tracks every stable ACP row in a [coverage table](docs/get-started/related-protocols.mdx) so the gap stays visible.

## 30-second example

The example needs [Bun](https://bun.sh) 1.4 or newer and the reference host, [fap-drivers](https://github.com/sisyphuslabs/fap-drivers), linked at the path the SDK is imported from:

```sh
gh repo clone sisyphuslabs/fap-drivers ~/.fap-drivers-skill-src
mkdir -p ~/.agents/skills ~/.config/fap-drivers/drivers
ln -sfn ~/.fap-drivers-skill-src ~/.agents/skills/fap-drivers
```

Write an agent in one file, `echo.ts`. It reads one JSON object per line (a frame) on stdin and writes frames on stdout:

```ts
#!/usr/bin/env bun
const emit = (f: object) => process.stdout.write(JSON.stringify(f) + "\n")
for await (const line of console) {
  if (line.trim() === "") continue // the read at end of input is an empty line
  const frame = JSON.parse(line)
  if (frame.type === "hello") emit({ type: "ready", id: frame.id })
  if (frame.type === "prompt") {
    emit({ type: "ack", id: frame.id, status: "active" })
    emit({ type: "assistant", text: `echo: ${frame.message}` })
    emit({ type: "turn_ended", status: "success" })
  }
}
```

Describe it with a spec file, `~/.config/fap-drivers/drivers/echo.json`. The host reads every spec file in that folder and lists each agent it finds in `harnesses()`. Put the real path to `echo.ts` in `command`:

```json
{ "fap": 1, "id": "echo", "label": "Echo", "wire": "fap", "command": ["bun", "/path/to/echo.ts"] }
```

Call it from any Bun script. `harness` is the spec's `id`, and `made.thread.thread` is the new thread's id:

```js
const { connect } = await import(`${process.env.HOME}/.agents/skills/fap-drivers/scripts/sdk.ts`)
const fap = connect()
const made = await fap.thread_create({ harness: "echo", prompt: "hi" })
const read = await fap.thread_read({ thread: made.thread.thread, wait_ms: 30_000 })
console.log(read.turn.response) // echo: hi
await fap.thread_close({ thread: made.thread.thread })
```

The full walk-through is in [Examples: a minimal agent](docs/examples/minimal-agent.mdx).

## Architecture

Callers talk to a FAP host with `thread_*` calls. The host keeps threads, turns and an event log where each event has a sequence number (`seq`).

The host drives each agent over its wire, and calls reach a host on another machine over a link.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/diagrams/readme-dark.svg">
  <img alt="Diagram: callers, a FAP host and agents, with a link to a host on another machine" src="docs/images/diagrams/readme-light.svg">
</picture>

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart LR
  subgraph North["Callers"]
    SDK["SDK"] --- CLI["CLI"] --- MCP["MCP / thread tools"]
  end
  subgraph Core["FAP host"]
    T["threads, turns, event log (seq)"]
  end
  subgraph South["Agents"]
    W1["wire: fap"] --- W2["wire: terminal"] --- W3["wire: acp"] --- W4["TypeScript driver"]
  end
  North -->|thread_* calls| Core
  Core -->|hello / prompt / steer / abort| South
  South -->|assistant / tool_start / usage / turn_ended| Core
  Core <-->|"link (JSON-RPC, one frame per line)"| Far["FAP host on another machine"]
```
</details>

More detail is in [Architecture](docs/get-started/architecture.mdx).

## Status

FAP v1 is a draft, and it's what the reference implementation runs today. Pages in the docs mark anything that isn't built yet with a Planned callout.

| Piece | Status |
|---|---|
| Thread calls and receipts | Built |
| Agent wire `fap: 1` | Built |
| Terminal UI agents (text only) | Built |
| Link to another machine: local, per-call and pipe routes | Built |
| ACP coverage table, no stable row planned | Built |
| Generic ACP wire, v1 and v2 | Built |
| Event vocabulary 2 and requests | Built |
| ACP agent face for editors | Built |
| Link: relay route | Planned |

See the [roadmap](docs/protocol/roadmap.mdx) for details.

## Documentation

| Section | Pages |
|---|---|
| Get started | [Introduction](docs/get-started/introduction.mdx), [Architecture](docs/get-started/architecture.mdx), [Related protocols](docs/get-started/related-protocols.mdx), [Agents](docs/get-started/agents.mdx), [Callers](docs/get-started/callers.mdx) |
| Protocol | [Overview](docs/protocol/overview.mdx), [Initialization](docs/protocol/initialization.mdx), [Thread setup](docs/protocol/thread-setup.mdx), [Prompt turn](docs/protocol/prompt-turn.mdx), [Events](docs/protocol/events.mdx), [Tool calls](docs/protocol/tool-calls.mdx), [Steering and interrupts](docs/protocol/steering.mdx), [Receipts and watching](docs/protocol/receipts.mdx), [Other machines](docs/protocol/link.mdx), [Errors](docs/protocol/errors.mdx), [Schema](docs/protocol/schema.mdx), [Roadmap](docs/protocol/roadmap.mdx) |
| Libraries | [TypeScript](docs/libraries/typescript.mdx) |
| Examples | [Minimal agent](docs/examples/minimal-agent.mdx), [Spec files](docs/examples/spec-files.mdx), [Calling from code](docs/examples/calling-from-code.mdx), [Another machine](docs/examples/another-machine.mdx), [Link frames](docs/examples/link-frames.mdx) |

New to FAP? Read the [Introduction](docs/get-started/introduction.mdx), then build the [minimal agent](docs/examples/minimal-agent.mdx). The machine-readable list of calls is in [`schema/ops.json`](schema/ops.json), the event stream of vocabulary 2 is in [`schema/events.json`](schema/events.json), and `npx mint dev` in `docs/` previews the site.

## Reference implementation

[fap-drivers](https://github.com/sisyphuslabs/fap-drivers) is the reference host. It runs agents such as Claude Code and Codex through FAP. The docs describe it at commit `e00a0e4`, and every source link points at that commit. The implementation was renamed after that commit, and these pages use the current names. In the linked source you will still see the old ones: `omo-harness` for `fap-drivers`, `OMO_HARNESS_*` for `FAP_DRIVERS_*` (`OMO_HARNESS_DRIVERS` for `FAP_DRIVERS_PATH`), and `~/.config/omo-harness` and `~/.local/state/omo-harness` for the `fap-drivers` folders.

## License

MIT. See [LICENSE](LICENSE).
