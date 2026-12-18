# Lane 08: Reliably spawning and supervising AI agent CLIs

Engineering guide for `freecode`, a cross-platform CLI that runs other vendors' coding agents as
child processes, watches their output, detects quota failure, and fails over to the next agent.

**Checked:** 2026-12-12. **Method:** every claim below comes from a live fetch on that date. I read
primary sources: vendor docs, protocol specs, changelogs, and the actual source files of the
orchestrators named in the brief (`gh api` + `raw.githubusercontent.com`). I did not install or run
any agent CLI. Where I could not verify something, it is marked `UNVERIFIED`.

Fetching counter-example, to show why verification matters: on 2026-12-12 the URL
`https://cursor.com/docs/cli/headless` served documentation for a CLI called `grok`, not for
`cursor-agent`. Section 15 lists the headless commands. Re-check each one against the version the
user actually has, because this surface moves month to month.

---

## 0. Five sentences that decide the architecture

1. On Windows you cannot spawn an npm-installed agent directly, because npm installs `.cmd` shims and
   `CreateProcess` cannot run a `.cmd` file. You must either resolve a real `.exe` or go through
   `cmd.exe` with your own escaping.
2. On Windows you cannot kill an agent's children with a signal, because there are no process groups
   and `kill()` is always abrupt. You need a Job Object, or `taskkill /T /F` while the tree is still
   alive.
3. On POSIX you get one clean tool: put the child in its own process group (`setsid`/`setpgid`) and
   signal the negative PID. Anything that calls `setsid()` itself escapes.
4. Every agent CLI speaks newline-delimited JSON on stdout, and every one of them sometimes writes a
   non-JSON line on stdout. Framing, not spawning, is where most bugs live.
5. The ACP ecosystem is converging on the exact things `freecode` needs: `quota/status`,
   `quota/status_update`, and a `-32003 Quota exceeded` error. That is still marked unstable in the
   schema as of ACP 1.25.0 (2026-12-11), so plan for a fallback.

---

## 1. Runtime choice

### 1.1 Comparison

| Runtime | Windows `.cmd` launch | Process-tree kill | Framing ergonomics | Distribution cost | Verdict for `freecode` |
|---|---|---|---|---|---|
| **Node `child_process`** | Manual. `spawn` throws `EINVAL` on `.cmd`/`.bat` without `shell: true` (CVE-2024-27980 fix). | Manual. `detached: true` + `process.kill(-pid)` on POSIX; Job Object or `taskkill` on Windows. | Good (`readline`, streams). | One runtime, prebuilt everywhere. | Workable, but you will re-implement `cross-spawn` and a kill helper. |
| **`execa` 10.2.1** | Built in, no `cross-spawn` dependency any more (it uses `which-command` + `npm-run-path`). | Built in: `killDescendants: true`. POSIX = own process group; Windows = `taskkill /T /F`. | Good. `lines` transform, `maxBuffer`, `timeout`, `cancelSignal`. | One npm dep. | Best choice if you stay on Node. |
| **`Bun.spawn`** | Same trap as Node in principle, but Bun ships a **PTY (`terminal`) option** and cgroups. | `proc.kill(signal)`; no tree kill. `unref()`. | Good: `stdout` is a `ReadableStream`. | Bun runtime (1.4.0 installed here). Some users refuse non-Node runtimes. | Strong if you want PTY + cgroup without native modules. |
| **`Deno.Command`** | `windowsRawArguments` exists, but no `.cmd` shell policy. | Minimal: `Deno.kill(-pid)` works on POSIX and **throws on Windows** (official doc). No built-in timeout. | Good: Web streams. | Deno runtime plus `allow-run` permission. | Weakest fit. Too much manual work. |
| **Rust `tokio::process`** | `raw_arg` for `cmd.exe`; the std library returns `InvalidInput` when it cannot safely escape batch args (CVE-2024-24576 fix, Rust 1.77.2). | `process_group(0)` (Unix), `creation_flags` (Windows), plus `process-wrap` 11.1.0 wrappers (`ProcessGroup`, `JobObject`, `KillOnDrop`). | Good: `AsyncBufReadExt::lines()`. Cancellation is explicit. | One static binary, no runtime. Native compile per target. | Best technical ceiling. Most work. |
| **Go `os/exec`** | `.cmd` is your problem on Windows. | `SysProcAttr{Setpgid: true}`, `syscall.Kill(-pgid)`. | `bufio.Scanner` (64 KiB default token limit, must raise). | One static binary, trivial cross-compile. | Best value if you want a binary. `Cmd.Cancel` + `Cmd.WaitDelay` (Go 1.20+) is excellent. |

### 1.2 Recommendation

For a distributable CLI that must ship on macOS, Linux and Windows with the smallest support surface:

- **TypeScript: use `execa` 10.2.1** for launch and kill. It already solved `.cmd` shims and
  `killDescendants`. Then add your own framing layer (section 5). Do not use bare
  `child_process.spawn` unless you also copy `cross-spawn`'s logic.
- **If you need PTY or cgroups and can accept Bun as the runtime: `Bun.spawn`.**
  `Bun.spawn(..., { terminal: {...} })` gives you `openpty` on POSIX and `CreatePseudoConsole` on
  Windows with no native build step. That removes the single worst packaging problem in this space
  (see section 10.2).
- **Rust (`process-wrap` 11.1.0)** if you want a single binary and are willing to own the Windows
  escaping. It is the only option where "kill the whole tree" is a first-class, composable wrapper.

Avoid: Deno (negative-PID kill is unsupported on Windows, no built-in timeout, and its `AbortSignal`
can only send SIGTERM), and raw Node `child_process` with `shell: true` (deprecated with arguments,
DEP0190, and an injection surface).

### 1.3 Sources

- Node `child_process` docs (v26.15.0), sections "Spawning .bat and .cmd files on Windows",
  `options.detached`, `options.stdio`, `subprocess.kill`:
  https://nodejs.org/api/child_process.html
- Node source `lib/child_process.js` (`main`): `options.shell` branch emits DEP0190, and for
  `cmd.exe` sets `args = ['/d','/s','/c', "\"${command}\""]` with `windowsVerbatimArguments = true`.
  https://github.com/nodejs/node/blob/main/lib/child_process.js
- execa 10.2.1 docs: termination, `killDescendants`, `forceKillAfterDelay`.
  https://github.com/sindresorhus/execa/blob/main/docs/termination.md
- Bun docs, `Bun.spawn`: options `timeout`, `killSignal`, `maxBuffer`, `cgroup`, `terminal`.
  https://bun.com/docs/runtime/child-process
- Deno `Deno.Command` reference: `windowsRawArguments`, `detached`, and "An error will be thrown if a
  negative `pid` is used on Windows".
  https://docs.deno.com/api/deno/~/Deno.Command
- tokio 1.54.2 `Command`: `kill_on_drop`, `process_group`, `creation_flags`, `raw_arg`.
  https://docs.rs/tokio/latest/tokio/process/struct.Command.html
- Go `os/exec` source: `Cmd.Cancel`, `Cmd.WaitDelay`, `ErrWaitDelay`.
  https://github.com/golang/go/blob/master/src/os/exec/exec.go
- `process-wrap` 11.1.0: composable wrappers, `JobObject`, `ProcessGroup`, `KillOnDrop`.
  https://github.com/watchexec/process-wrap

---

## 2. Windows: launching an agent that npm installed

### 2.1 The shape of the problem

`npm install -g @google/gemini-cli` puts three files in the npm prefix on Windows:

```
gemini            (a shell script, for Git Bash / WSL)
gemini.cmd        (a batch shim, for cmd.exe and CreateProcess via cmd)
gemini.ps1        (a PowerShell shim)
```

`CreateProcess` cannot execute `gemini` or `gemini.cmd`. Only a PE image (`.exe`) or an explicit
interpreter (`cmd.exe /c gemini.cmd`) works.

This used to be a correctness problem. It is now a **hard error**:

> Due to the improper handling of batch files in child_process.spawn / child_process.spawnSync, a
> malicious command line argument can inject arbitrary commands... Node.js will now error with
> `EINVAL` if a `.bat` or `.cmd` file is passed to `child_process.spawn` and `child_process.spawnSync`
> without the `shell` option set. If the input to spawn/spawnSync is sanitized, users can now pass
> `{ shell: true }` as an option to prevent the occurrence of EINVALs errors.

Source: Node.js security release, 10 April 2024, CVE-2024-27980 (HIGH).
https://nodejs.org/en/blog/vulnerability/april-2024-security-releases-2

The check is still present in Node today, in C++ rather than JavaScript. From `src/process_wrap.cc`
on `main`, which explains the reason better than the advisory does:

```cpp
// Undocumented feature of Win32 CreateProcess API allows spawning
// batch files directly but is potentially insecure because arguments
// are not escaped (and sometimes cannot be unambiguously escaped),
// hence why they are rejected here.
#ifdef _WIN32
if (IsWindowsBatchFile(options.file))
  err = UV_EINVAL;
#endif
```

https://github.com/nodejs/node/blob/main/src/process_wrap.cc

Two consequences. First, the guard is on the **file** you pass, so it fires only when you pass the
`.cmd` itself. `shell: true` rewrites `file` to `cmd.exe`, which is why the advisory's workaround
works. Second, `CreateProcess` really can launch a batch file directly, but the arguments cannot be
escaped reliably. Both Node and Rust concluded the same thing: refuse, do not guess.

Rust had the same class of bug, CVE-2024-24576 (critical when spawning batch files with untrusted
arguments). The fix, in Rust 1.77.2:

> we improved the robustness of the escaping code, and changed the `Command` API to return an
> `InvalidInput` error when it cannot safely escape an argument.

Source: https://blog.rust-lang.org/2024/04/09/cve-2024-24576/

So both major runtimes chose "refuse rather than guess". Your launcher must do the same, explicitly.

### 2.2 What `cross-spawn` does, in 2026

`cross-spawn` is still the reference implementation. It was rewritten into ESM modules under `src/`.
Read it before you write your own (`moxystudio/node-cross-spawn`, `master`):

- `src/util/command.js`: resolves the command against `PATH` **and** `PATHEXT`. If `PATHEXT` is
  unset it defaults to `.EXE;.CMD;.BAT;.COM`. On Windows it searches the cwd first, then `PATH`. It
  tries `withoutext` first when the name already contains a dot.
- `src/parse.js`: if the resolved file ends in `.exe`/`.com`, no shell is used. Otherwise it invokes
  `process.env.comspec || 'cmd.exe'` with `['/d','/q','/e:on','/v:off','/s','/c', '"<cmd>"']`, and
  sets `windowsVerbatimArguments = true`.
- `src/util/escape.js`:
  - meta chars `()][!^"`<>&|;, *?` are escaped with `^`
  - `%` is replaced with `%%cd:~,%`, because `%VAR%` expands even inside quotes and even when
    escaped with `^`
  - arguments are quoted with the MS C runtime rule (double the backslashes before a quote)
  - **batch files get a different rule**: quote and double the inner quotes (`""`) instead of using
    `^`, because `.cmd` shims usually forward with `%*`, so `cmd.exe` parses the arguments a second
    time after `^` escapes are already consumed. The comment in the file says this matches what Rust
    did after BatBadBut.

That last point is the one that bites people. Two parses, two escaping layers.

### 2.3 The strategy I recommend: prefer a real `.exe`, fall back to `cmd.exe`

`acpx` (`openclaw/acpx`) does this in `src/spawn-command-options.ts`, and it is the cleanest version I
found:

```ts
// acpx src/spawn-command-options.ts (condensed, comments removed)
export function resolveWindowsExecutablePath(command, env = process.env, cwd) {
  const resolved = resolveWindowsCommand(command, env, cwd);
  if (!resolved) return undefined;
  const absolute = path.resolve(resolved);
  const extension = path.extname(absolute).toLowerCase();
  if (extension === '.exe') return absolute;
  // .cmd / .bat / .ps1 shim: look for a native sibling before giving up
  const siblingExecutable = `${absolute.slice(0, -extension.length)}.exe`;
  return fs.existsSync(siblingExecutable) ? siblingExecutable
       : resolveWindowsWrapperExecutable(absolute);
}
```

Then, only if the answer is still a `.cmd`/`.bat`:

```ts
// acpx, condensed
const CMD_META_CHAR_RE = /([()\][%!^"`<>&|;, *?])/gu;
const CMD_SHIM_RE = /node_modules[\\/]\.bin[\\/][^\\/]+\.cmd$/iu;

export function buildAgentSpawnCommand(command, args, platform, env, cwd) {
  if (!shouldUseWindowsBatchShell(command, platform, env, cwd)) {
    return { command, args: [...args] };
  }
  const resolved = path.win32.normalize(resolveWindowsCommand(command, env, cwd) ?? command);
  // npm .bin shims re-parse their arguments with %*, so escape twice
  const doubleEscapeMeta = CMD_SHIM_RE.test(resolved);
  const shellCommand = [escapeCmdCommand(resolved), ...args.map(a => escapeCmdArgument(a, doubleEscapeMeta))].join(' ');
  return {
    command: readWindowsEnvValue(env, 'COMSPEC') ?? 'cmd.exe',
    args: ['/d', '/s', '/c', `"${shellCommand}"`],
    windowsVerbatimArguments: true,
  };
}
```

Notes that matter:

- `windowsVerbatimArguments: true` is mandatory. Without it Node applies its own quoting on top of
  yours and `cmd.exe` sees something different from what you built.
- `cmd.exe /d` disables AutoRun registry commands. Always pass it. `/s` plus the outer quotes gives
  cmd.exe the "strip first and last quote" behaviour you want.
- Use `process.env.ComSpec`/`COMSPEC` rather than literal `cmd.exe`.

If you are on Node and do not want to own this, `execa` does it for you. If you are on Rust,
`std::process::Command` does safe escaping for batch files and returns `InvalidInput` when it cannot,
which is why Zed can use the system shell directly (section 14).

### 2.4 Things that still break after the shim works

| Symptom | Cause | Fix |
|---|---|---|
| `EINVAL` from `spawn` | Node's CVE-2024-27980 guard, `.cmd` passed without `shell` | Resolve to `.exe`, or go through `cmd.exe` |
| `spawn myagent ENOENT` on Windows only | `PATHEXT` not consulted, or `.CMD` uppercase vs `.cmd` | Case-insensitive extension match against `PATHEXT` |
| Arguments with `%USERPROFILE%` expand inside quotes | cmd's second parse | `%%cd:~,%` trick, or avoid `%` in arguments |
| `&` in a prompt runs a second command | cmd meta char, unescaped | Escape, or pass the prompt on stdin |
| `#!/usr/bin/env bash` script with no extension fails | Windows has no shebang handling | Refuse with a clear message. acpx says: `Windows cannot launch shell script executable "..." directly. Configure an explicit interpreter argv, for example: "argv": ["bash", "..."]` |
| Agent works in PowerShell but not from your CLI | `.ps1` shim was resolved | Prefer `.exe`, then `.cmd`, never `.ps1` |

Also: `process.env.PATH` lookups inherit **the parent's** environment. If you pass a filtered `env`
without `PATH`, Node falls back to `/usr/bin:/bin` on Unix and to the process `PATH` on Windows. That
asymmetry produces "works on my machine" bugs. Always include `PATH` in the child env.

---

## 3. Killing the process tree

An agent CLI is not one process. A typical Claude Code run is: the `claude` node process, a native
`ripgrep`, and one or more MCP servers. Killing only the direct child leaves the rest holding ports,
files, and memory. On a 7 GB machine that is how you lose the machine.

### 3.1 POSIX: process groups

```ts
// Node: put the child in its own group, then signal the group
const child = spawn(cmd, args, { detached: true, stdio: ['pipe','pipe','pipe'] });

function signalGroup(pid: number, signal: NodeJS.Signals | 0) {
  // kill(0) signals your own group; kill(-1) signals every process you own.
  // T3 Code guards exactly this: refuse pid <= 1.
  if (!Number.isSafeInteger(pid) || pid <= 1) {
    throw Object.assign(new Error(`not a spawned process group (${pid})`), { code: 'ESRCH' });
  }
  process.kill(-pid, signal);
}
```

Source for the guard and the comment: `pingdotgg/t3code`,
`packages/provider-core/src/server/processGroup.ts`.

Node documents `detached` on POSIX as "the child process will be made the leader of a new process
group and session" (`setsid`). Rust equivalents: `Command::process_group(0)` (tokio) or
`pre_exec(|| { libc::setsid(); Ok(()) })`. Go: `SysProcAttr{Setpgid: true}`.

Escape hatches to know about:

- execa's docs are honest: "On Unix, descendant processes that create their own process group or
  session (for example, daemons calling `setsid()`) escape termination."
- Detaching also means Ctrl-C no longer reaches the agent. That is good for a supervisor (a user's
  Ctrl-C should not kill the agent mid-edit) and bad if you expected signal propagation.
- If you keep `detached: true` and the parent dies, the child keeps running. Decide this on purpose.

### 3.2 Windows: no process groups, three options

Node's own docs are blunt:

> On Windows, where POSIX signals do not exist, the `signal` argument will be ignored except for
> `'SIGKILL'`, `'SIGTERM'`, `'SIGINT'` and `'SIGQUIT'`, and the process will always be killed
> forcefully and abruptly (similar to `'SIGKILL'`).

https://github.com/nodejs/node/blob/v22.x/doc/api/child_process.md (`subprocess.kill`)

So there is no graceful shutdown via `kill()` on Windows. Your options, best to worst:

**Option 1: Job Objects (correct).** Create a job, set
`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`, assign the child, and close the handle to kill everything.

Microsoft's rules, verified at
https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects :

- "After a process is associated with a job, any child processes it creates using **CreateProcess**
  are also associated with the job" (unless a breakaway limit is set).
- `TerminateJobObject` terminates all processes currently associated with the job.
- "if the job has the `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` flag specified, closing the last job
  object handle terminates all associated processes".

Zed does exactly this, and documents the one remaining race in a comment:

```rust
// crates/util/src/process.rs (condensed)
let job = windows_job::JobObject::new()
    .and_then(|job| { job.assign_process(process.id())?; Ok(job) })
    .map_err(|e| log::error!("failed to assign spawned process to a job object: {e:#}")).ok();
```

> There is a small race: descendants the child spawns between the `spawn()` call returning and the
> assignment below escape the job. Closing it fully would require creating the process suspended
> (`CREATE_SUSPENDED`), assigning it, then resuming it, which the std/smol process APIs don't support.

Practical fix for that race, in order of preference:

1. `CreateProcess` with `CREATE_SUSPENDED`, assign to the job, then `ResumeThread`. Doable in Rust via
   `windows` crate, in Go via `SysProcAttr{CreationFlags: CREATE_SUSPENDED}` plus a manual resume, or
   in C via a small helper.
2. `PROC_THREAD_ATTRIBUTE_JOB_LIST` in the `STARTUPINFOEX` attribute list, which puts the process in
   the job at creation time. Documented for Windows 10 1607 and later. `UNVERIFIED` in this session:
   the attribute table did not render on the Microsoft page I fetched. Test it on your Windows
   baseline before relying on it.
3. Accept the race. In practice it is microseconds, and an agent starts its children after it starts
   its own runtime. Zed accepted it.

**Option 2: `taskkill /T /F` (portable, has a time window).** execa's implementation is the clearest
explanation anywhere:

```js
// execa lib/terminate/kill-descendants.js (condensed)
const killDescendantsWindows = (subprocess, signal) => {
  if (isAbandoned(subprocess)) return false;
  const taskkillFile = getTaskkillFile();          // %SystemRoot%\System32\taskkill.exe
  if (taskkillFile === undefined) return subprocess.kill(signal);
  execFile(taskkillFile, ['/pid', `${subprocess.pid}`, '/T', '/F'], error => {
    if (error) subprocess.kill(signal);            // best effort fallback
  });
  return true;
};
```

The comment above it is the important part: `taskkill /T` "must run while the tree is still intact,
so direct subprocess termination is only used as a fallback: killing the direct subprocess first
would orphan its descendants before `taskkill` could enumerate them." And: "On Windows, there are no
process groups: a PID is only reserved while a handle to the process is open, which Node.js closes
once the subprocess exits. `taskkill /T` also cannot find the descendants of a process which exited."

Consequence: `taskkill /T` is fine for "agent is still running and I want to stop it". It is useless
for "agent crashed 200 ms ago, reap its orphans". For that you need option 1, or periodic tree
sampling (see 3.4).

Also note `getTaskkillFile()` joins `SystemRoot`/`windir` with `System32/taskkill.exe` instead of
searching `PATH`. That is a defence against a malicious `taskkill.exe` earlier in `PATH`. Copy it.

T3 Code does the same thing and adds two details worth copying
(`packages/provider-acp/src/server/AcpSessionRuntime.ts`):

```ts
const taskkill = yield* spawner.spawn(
  ChildProcess.make(windowsSystem32Path(env, "taskkill.exe"), ["/PID", String(pid), "/T", "/F"]),
);
// A missing leader cannot prove that inherited descendants exited.
if (windowsTaskkillResultIsSuccess(exitCode, output)) return;
return yield* new AcpProcessGroupTerminationError({ detail: `taskkill exited ${exitCode} ...`, pid, exitCode });
```

The comment is the point: when `taskkill` fails, it does not pretend the tree is gone. It raises a
typed error so the supervisor can report "cleanup incomplete" instead of leaking silently.

And one Windows trap that is easy to get backwards. T3 sets `detached` on POSIX only:

```ts
// Windows `detached` gives the child its own console, which breaks stdio pipes through
// `.cmd` shims; taskkill /T cleans up the tree there without it.
...(options.ownDetachedProcessGroup === undefined ? {}
   : { detached: options.ownDetachedProcessGroup && hostPlatform !== "win32" }),
```

That is correct for Node. `detached: true` on Windows gives the child a new console, and piping
through a `.cmd` shim then misbehaves. So: `detached: !isWindows`, and a different tree-kill
mechanism per platform. Do not write `detached: true` unconditionally.

**Option 3: `child.kill()`.** Kills one process and orphans everything else. Use only as a last
resort after the others failed.

### 3.3 The escalation ladder that actually works

Do this, in this order, with these budgets. The numbers come from `acpx`
(`src/acp/client.ts`) and are the most battle-tested I found:

```ts
// 1. Ask nicely: closing stdin is the protocol-level shutdown for ACP agents
child.stdin?.end();

// 2. Give the agent a moment to exit on its own.
//    acpx: DEFAULT_AGENT_CLOSE_AFTER_STDIN_END_MS = 100
//          QODER_AGENT_CLOSE_AFTER_STDIN_END_MS   = 750  (qoder needs the longer window)
await waitForExit(child, 100);

// 3. SIGTERM the child and every tracked descendant, wait 1500 ms
await signalTree(child, 'SIGTERM');   // AGENT_CLOSE_TERM_GRACE_MS = 1500
await waitForExit(child, 1500);

// 4. SIGKILL the tree, wait 1000 ms
await signalTree(child, 'SIGKILL');   // AGENT_CLOSE_KILL_GRACE_MS = 1000
await waitForExit(child, 1000);

// 5. Hard budget for the whole cleanup: AGENT_CLEANUP_BUDGET_MS = 8000
// 6. In a finally block, always destroy stdio handles so they cannot keep your process alive
```

Three more hard-won details from the same area:

- **"Detached children can keep stdout open, delaying protocol termination."** T3's comment. A
  grandchild holding the write end of stdout means your reader never sees EOF, even after the agent
  exits. Destroy your handles; do not wait for EOF.
- **`forceKillAfter: "5 seconds"`** is T3's setting on the spawn itself, with the comment: "Without
  it, closing the runtime waits forever on an agent that ignores SIGTERM." If your runtime has a
  per-spawn force-kill timer, use it. It is a backstop for the case where your own ladder is
  bypassed by a crash in the supervisor.
- **Return a typed error when cleanup fails.** "Could not stop the agent" is information the user
  needs (port still held, files locked). Do not swallow it.

On Windows, step 3 and 4 are the same thing (see 3.2). Do not pretend otherwise: log "graceful stop
not available on Windows" once, instead of writing code that silently force-kills.

### 3.4 PID reuse: the bug nobody tests

`process.kill(pid)` on a PID that has been recycled kills an innocent process. Node warns about it:

> Sending a signal to a child process that has already exited is not an error but may have unforeseen
> consequences. Specifically, if the process identifier (PID) has been reassigned to another process,
> the signal will be delivered to that process instead.

`acpx` solves this properly in `src/acp/process-descendants.ts`. It stores a **birth identity** per
PID, not just the number:

- Linux: `startTicks` from `/proc/<pid>/stat` field 22 (start time in clock ticks since boot) plus
  the time namespace and `clockTicksPerSecond`. That triple survives PID reuse, because two processes
  cannot share a start tick in the same namespace.
- Windows: process creation time (`windows-creation`), and it handles the fact that Windows keeps the
  creator PID after the creator exits, which produces false parent relationships. Its check:

```ts
export function hasStaleWindowsParent(identity, parent): boolean {
  // Windows keeps the creator PID after it exits. A later process with that
  // PID cannot own an older child; UTC roundtrip timestamps sort by birth.
  return identity.birth.kind === 'windows-creation' &&
    (parent?.birth.kind !== 'windows-creation' || parent.birth.value > identity.birth.value);
}
```

- Before every signal: "Never signal a saved PID without a fresh matching birth identity."

You do not need this full machinery on day one. You do need the cheap version: record `(pid, startedAt)`
at spawn, re-read the process start time before every kill, and skip if it changed. That is 20 lines
and removes the worst class of "freecode killed my editor" bug report.

### 3.5 Cross-platform truth table

| Need | POSIX | Windows |
|---|---|---|
| Graceful stop | `SIGTERM`, agent handles it | none. Close stdin and hope |
| Hard stop, one process | `SIGKILL` | `TerminateProcess` (what `kill()` does) |
| Hard stop, tree | `kill(-pgid, SIGKILL)` | `TerminateJobObject`, or `taskkill /T /F` while alive |
| Stop a tree after parent exit | works, PGID stays reserved while members live | needs a Job Object. `taskkill` cannot find them |
| Own console or session | `detached: true` gives a new session | `detached: true` gives a new console and breaks `.cmd` stdio pipes. Do not use |
| Escape hatch an agent can use | `setsid()` | `CREATE_BREAKAWAY_FROM_JOB` (only if you allowed breakaway) |
| Zombie risk | yes, must reap | no zombies, handles instead |

---

## 4. Zombie reaping

POSIX only. A child that exits but is not `wait()`ed stays a zombie and keeps a PID and a process
table slot. Under a supervisor that spawns hundreds of agents, that is a real leak.

- **Node:** libuv reaps automatically when the `ChildProcess` emits `exit`. You get a zombie only if
  you spawn and then lose the handle (e.g. `unref()` plus never listening). Do not `unref()` a child
  you also want to observe.
- **Rust/tokio:** `Child` **is** the reaper. tokio's docs are explicit:

  > On Unix platforms processes must be "reaped" by their parent process after they have exited...
  > Although issuing a `kill` signal to the child process is a synchronous operation, the resulting
  > zombie process cannot be `.await`ed inside of the destructor... The tokio runtime will, on a
  > best-effort basis, attempt to reap and clean up such processes in the background, but no
  > additional guarantees are made.

  So: `kill_on_drop(true)` plus `child.wait().await` in a `finally`. Never rely on the destructor.
- **Go:** `cmd.Wait()` reaps. If you `Start()` and never `Wait()`, you leak a zombie per agent.
- **Containers:** if `freecode` runs as PID 1 in a container, it inherits the "reap everything" duty.
  Use `tini`/`--init`, or ensure every child has a `Wait()`.
- **The non-obvious zombie source:** the double-fork orphan. An agent MCP server that daemonizes
  becomes a child of PID 1, not of you. You cannot reap it. You can only kill it by tracking it while
  it is still in your tree (section 3.4).

---

## 5. stdio framing for newline-delimited JSON-RPC

### 5.1 The protocol contract

ACP's transport spec is short and precise (fetched from
`zed-industries/agent-client-protocol`, `docs/protocol/v1/transports.mdx`):

> - The client launches the agent as a subprocess.
> - The agent reads JSON-RPC messages from its standard input and sends messages to its standard output.
> - Messages are delimited by newlines (`\n`), and **MUST NOT** contain embedded newlines.
> - The agent **MAY** write UTF-8 strings to its standard error for logging.
> - The agent **MUST NOT** write anything to its `stdout` that is not a valid ACP message.

The v2 doc adds the shutdown rule:

> To end the connection, the Client closes the Agent's `stdin`. The Agent treats end of input as the
> end of the connection... If the Agent does not exit within a reasonable time, the Client **MAY**
> terminate the process, for example with `SIGTERM` and then `SIGKILL`.

Two consequences people miss:

1. `MUST NOT` is aspirational. Every agent violates it (see 5.3). Your reader must survive it.
2. Because messages cannot contain newlines, `JSON.stringify` output is always one line. Never
   pretty-print. Never send a JSON string containing a raw `\n` without escaping it.

### 5.2 Six hazards, and the code that handles them

**(a) Partial lines.** A `data` event is a chunk of bytes, not a line. A 20 MB message arrives as
hundreds of chunks.

**(b) Huge lines.** Some tool results are megabytes. You need a cap and a clear error, or one agent
can OOM the supervisor.

**(c) UTF-8 split across chunks.** A 3-byte emoji can straddle a chunk boundary. `chunk.toString()`
produces replacement characters (U+FFFD), and your JSON parse fails on a message that was valid.

**(d) CRLF.** Agents written on Windows may emit `\r\n`. A trailing `\r` makes `JSON.parse` fail.

**(e) Banners on stdout.** The first N lines are frequently not JSON: version notices, update
prompts, telemetry warnings. `acpx` keeps a per-agent ignore list:

```ts
// acpx src/acp/agent-command.ts
const QODER_BENIGN_STDOUT_LINES = new Set([
  'Received interrupt signal. Cleaning up resources...',
  'Cleanup completed. Exiting...',
]);

export function shouldIgnoreNonJsonAgentOutputLine(agentCommand: string, trimmedLine: string) {
  const { command } = splitCommandLine(agentCommand);
  return isQoderCommand(command) && QODER_BENIGN_STDOUT_LINES.has(trimmedLine);
}
```

`vibe-kanban` does the same inline for `claude-code-router`:
`"Service not running, starting service"` and lines containing
`"claude code router service has been successfully stopped"` are dropped before JSON parsing
(`crates/executors/src/executors/claude.rs`).

**(f) Quadratic rescanning.** If you keep a buffer and re-scan it from the start on every chunk, a
large fragmented message is O(n²). `acpx` names this in a comment: "Scan each chunk once; rescanning
an unfinished line makes large, fragmented messages quadratic. Join retained fragments only at LF."

Here is a compact, correct line splitter for Node/TypeScript. It is a condensed version of `acpx`
`src/acp/ndjson-stream.ts`, which is the best implementation I found in the wild:

```ts
const DEFAULT_MAX_MESSAGE_BYTES = 64 * 1024 * 1024; // acpx: ACPX_MAX_ACP_MESSAGE_BYTES default

export function createLineReader(
  onLine: (line: string) => void,
  maxBytes = DEFAULT_MAX_MESSAGE_BYTES,
) {
  const decoder = new TextDecoder('utf-8'); // stateful across chunks
  let fragments: string[] = [];
  let retained = 0; // bytes of the current, incomplete line

  return {
    push(chunk: Uint8Array) {
      // (c) stream: true keeps a partial multi-byte sequence inside the decoder
      const text = decoder.decode(chunk, { stream: true });
      let start = 0;
      for (;;) {
        const nl = text.indexOf('\n', start);
        const end = nl === -1 ? text.length : nl;
        // (b) count bytes only for the bytes in this line
        retained += Buffer.byteLength(text.slice(start, end));
        if (retained > maxBytes) throw new Error('message too large');
        if (nl === -1) {
          if (end > start) fragments.push(text.slice(start, end));
          return;
        }
        fragments.push(text.slice(start, end));
        const line = fragments.join('').replace(/\r$/, ''); // (d) tolerate CRLF
        fragments = [];
        retained = 0;
        if (line.trim()) onLine(line); // (e) blank/noise lines filtered by caller
        start = nl + 1;
      }
    },
    end() {
      const tail = decoder.decode(); // flush
      if (tail) fragments.push(tail);
      const line = fragments.join('');
      if (line.trim()) onLine(line);
      fragments = [];
    },
  };
}
```

Test vectors to keep in CI (these are the four that catch real regressions):

1. A message split exactly between the bytes of a 4-byte emoji.
2. A 10 MB single line delivered in 1 KB chunks, parsed once, in linear time.
3. `{"a":1}\r\n{"b":2}\n` produces two messages, not one with a stray `\r`.
4. `Warning: update available\n{"id":1}\n` produces one message and one noisy line, and does not throw.

### 5.3 What each ecosystem gives you for free

| Runtime | Read lines with | Trap |
|---|---|---|
| Node | `readline.createInterface({ input: child.stdout })` | `readline` handles `\r\n` and buffering, but has no size cap. Add one |
| Rust/tokio | `BufReader::new(stdout).lines()` | strips `\n` and `\r\n`. No cap. `lines()` requires valid UTF-8 |
| Go | `bufio.Scanner` | **default max token size is 64 KiB.** `scanner.Buffer(make([]byte, 0, 1<<20), 64<<20)` or you get `ErrTooLong` |
| Python | `asyncio.StreamReader.readline()` | **raises `ValueError`/`LimitOverrunError` when a line exceeds `limit`** (default 64 KiB). Toad sets `limit=10 * 1024 * 1024` |
| Bun | `proc.stdout` is a `ReadableStream` | you write the splitter yourself |

Zed uses the plain version and it is fine for them, because ACP messages from a well-behaved agent
are small:

```rust
let incoming = BufReader::new(stdout)
    .lines()
    .inspect(|result| { /* record into debug log */ })
    .boxed();
```

Source: `zed-industries/zed`, `crates/agent_servers/src/acp/transport.rs`.

### 5.4 Argument size limits, if you pass the prompt as argv

Many headless modes take the prompt as a command-line argument (`claude -p "..."`,
`codex exec "..."`). That has hard limits, measured on this machine:

```
$ getconf ARG_MAX        -> 2097152      (2 MiB total for argv + env on Linux)
$ getconf PAGESIZE       -> 4096
$ cat /proc/sys/fs/pipe-max-size -> 1048576
```

And from the kernel source, `include/uapi/linux/binfmts.h`:

```c
#define MAX_ARG_STRLEN (PAGE_SIZE * 32)   /* 131072 bytes for one argument */
```

So a single argument is capped at 128 KiB on a 4 KiB page kernel, regardless of `ARG_MAX`. On Windows
the whole command line is capped at 32767 characters (`UNVERIFIED` in this session, but it is a
long-standing `CreateProcess` limit; test it).

Rule: **prompts above ~64 KiB go on stdin, not argv.** Claude Code supports
`--input-format stream-json`; Codex supports `codex exec -`; opencode reads stdin when no message
argument is given.

---

## 6. Backpressure and the deadlock that looks like a hang

Node documents the mechanism:

> By default, pipes for stdin, stdout, and stderr are established between the parent Node.js process
> and the spawned subprocess. These pipes have limited (and platform-specific) capacity. If the
> subprocess writes to stdout in excess of that limit without the output being captured, the
> subprocess blocks, waiting for the pipe buffer to accept more data.

That is the whole story. If your supervisor is slow to read, the agent stops. It looks like the agent
hung. It did not.

Rules:

1. **Attach a reader to stdout and stderr in the same tick as `spawn`.** Never `await` anything
   between spawn and attaching readers. `stderr` especially: a chatty agent can fill 64 KiB of stderr
   in a second and deadlock before it ever writes JSON.
2. **Never `await` the child's exit before draining.** `await proc.exited` then `read()` deadlocks on
   any output larger than the pipe.
3. **Do not buffer unbounded.** Stream tokens to the UI and keep only a bounded tail for logs. If you
   must keep everything, write it to a file sink, not an array.
4. **Respect `write()` backpressure on stdin.** `child.stdin.write()` returns `false` when the buffer
   is full. Wait for `'drain'`. A large `session/prompt` written in one call can otherwise be
   truncated when the agent is slow to read.
5. **Interactive input is not exempt.** Sending keystrokes to a PTY has the same property.

Claude Code documents its own version of the drain problem, which tells you the behaviour is
normalised rather than a bug:

> If your program reads the stream slowly, Claude Code waits up to 30 seconds for queued output to
> drain before exiting.

So a slow supervisor does not just delay the agent. It can also lose the tail of a run after 30 s.
Read continuously, and write the bytes somewhere durable as you go.

The Go-specific version of this bites hardest, and Go documents it:

> If `WaitDelay` is zero (the default), I/O pipes will be read until EOF, which might not occur until
> orphaned subprocesses of the command have also closed their descriptors for the pipes.

This is the classic "`cmd.Wait()` never returns" bug: the agent exits, but an MCP server it spawned
still holds the write end of the stdout pipe, so `Wait` blocks forever. Fix:

```go
cmd := exec.CommandContext(ctx, bin, args...)
cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
cmd.WaitDelay = 5 * time.Second          // bounds both "child ignores cancel" and "pipes left open"
cmd.Cancel = func() error {
    // negative pid: the whole group
    return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
}
```

`ErrWaitDelay` is the sentinel you will see when the delay fired (`os/exec` docs, Go source).

Node has the same failure shape, and the fix is the same: after the child exits, `destroy()` your
stdout/stderr handles so a grandchild cannot hold your event loop open.

---

## 7. stdin EOF semantics

Three different meanings, and you must know which one the agent implements.

| Agent style | Closing stdin means | Source |
|---|---|---|
| ACP agent | "end of the connection": stop sessions, then exit. Client may `SIGTERM` then `SIGKILL` if it does not | ACP v2 transports doc |
| `claude -p` style one-shot | "no more input", finish the current turn, print result, exit | Claude Code docs |
| `claude --input-format stream-json` | "no more turns", finish pending work, exit | Claude Code docs |
| `opencode run` with no message argument | "the prompt is the stdin content" | `packages/cli/src/run/run.ts` |
| `codex exec -` | "the prompt is the stdin content" | Codex docs |
| `codex exec "prompt"` with piped stdin | "piped content is extra context" | Codex docs |

Two traps:

**Trap 1: never closing stdin.** `spawn` with `stdio: 'pipe'` gives the child an open, silent stdin.
Some CLIs block waiting for input that will never come. opencode patches around this with a timeout,
and the comment is worth reading because it describes the exact bug:

```ts
// packages/cli/src/run/run.ts
const PIPED_INPUT_GRACE_MS = 1000;
// With a message argument, stdin is extra context: a shell pipe is read in full, but the open,
// silent stdin that spawn's default stdio gives a child must not hold the run.
const piped = process.stdin.isTTY
  ? undefined
  : argument
    ? await readStdinIfReady(PIPED_INPUT_GRACE_MS, signal)
    : await readStdin(signal);
```

**Rule for `freecode`: if you are not going to write to stdin, pass `stdin: 'ignore'` or close it
immediately.** Do not leave an open pipe for a CLI that reads stdin opportunistically.

**Trap 2: closing stdin too early.** If you close stdin before the final `session/prompt` is flushed,
the agent sees a truncated JSON line and either errors or hangs. `acpx` writes, then waits 100 ms
(750 ms for qoder) before it starts signalling.

---

## 8. Timeouts, heartbeats, crash and hang detection

An agent can fail in five distinct ways. Each needs a different detector, because they look alike
from the outside.

| Failure | Detector | Action |
|---|---|---|
| Spawn failed (`ENOENT`, `EACCES`, `EINVAL`) | `'error'` event / thrown error before any I/O | Mark tool unavailable. Try the next tool. Never retry the same binary |
| Exit before handshake | race `initialize` against the exit future | Read stderr. Report "agent exited during startup" |
| Crash mid-turn | exit event with no `result` for the pending request id | Restart with backoff |
| Hang, output stopped | inactivity timer on stdout+stderr | Cancel, then kill ladder |
| Hang, output continues | wall-clock budget | Cancel at a safe point |

### 8.1 Three clocks

```ts
const STARTUP_MS   = 15_000;   // acpx: GEMINI_ACP_STARTUP_TIMEOUT_MS = 15_000
const INACTIVITY_MS = 120_000; // no bytes on stdout OR stderr
const WALL_MS      = 30 * 60_000;
```

Startup is separate from inactivity because a cold `npx @anthropic-ai/claude-code` can take 10+
seconds to answer `initialize`. A single 30 s timeout for everything produces false "hung" reports on
slow machines, which is the worst failure mode for a failover product: you switch away from a healthy
agent.

`acpx` also has per-agent handshake budgets that show the range: `GEMINI_ACP_STARTUP_TIMEOUT_MS =
15_000`, `CLAUDE_ACP_SESSION_CREATE_TIMEOUT_MS = 60_000`, plus 2 s probes for `--version` and
`--help` checks.

### 8.2 Race the handshake against death (Zed's pattern)

If you send `initialize` and simply `await` the response, a crashed agent leaves you waiting forever.
Zed races the two futures and, on a failed handshake, waits 250 ms to see whether the process also
exited, so the error can carry the exit status and the drained stderr:

```rust
// zed crates/agent_servers/src/acp/runtime.rs (condensed)
match futures::future::select(initialized, status).await {
    Either::Left((Ok(value), status)) => Ok((value, status, drained)),
    Either::Left((Err(error), status)) => {
        let timeout = timer(Duration::from_millis(250));
        if let Either::Left((status, _)) = futures::future::select(status, timeout).await {
            return Err(exited_load_error_after_drain(status?, drained, debug_log, cx).await.into());
        }
        Err(error)
    }
    Either::Right((status, _)) => Err(exited_load_error_after_drain(status?, drained, debug_log, cx).await.into()),
}
```

The `after_drain` part is the important discipline: always drain stderr before you build the error
message, or your "agent failed" report says nothing useful.

### 8.3 Keep the startup stderr

`acpx` sets `STARTUP_STDERR_MAX_CHARS = 8_192` and keeps the first 8 KiB of stderr so a failed start
can be reported with the agent's own words. This is the difference between "gemini failed to start"
and "gemini: Error: No API key found. Run `gemini` to log in".

### 8.4 Heartbeats

If the protocol has no ping, do not invent one on the wire (agents will reject unknown methods). Use
an **application-level liveness signal** instead: JSON-RPC notifications the agent already sends
(`session/update` chunks, token deltas). Reset the inactivity timer on every line, and treat "no
bytes at all" as the only hang signal.

Corollary: do not reset the inactivity timer on stderr alone. Some agents write a spinner to stderr
forever while the actual turn is stuck.

---

## 9. Restart with backoff

Restarting an agent is not free: each restart costs a process spawn, a handshake, and often a fresh
model turn. Bound it three ways.

### 9.1 Bound attempts per turn, durably

`opencode` has the most complete design I found. `packages/core/src/session/execution/restart.ts`:

```ts
const DEFAULT_MAX_ATTEMPTS = 10;
const CONTINUE_AFTER_SERVER_RESTART =
  'The server restarted while you were working. Continue from where you left off without repeating completed work.';
const RESUME_EXHAUSTED = {
  type: 'aborted',
  message: 'Execution was interrupted repeatedly and will not be resumed automatically.',
} as const;
```

Key properties, quoted from its comments:

- "The counter is durable and only a terminal event resets it, so a turn that keeps dying cannot
  crash-loop across restarts."
- "Turns that complete never accumulate: the budget is per-turn, not per-session."
- Recovery is at-least-once: "local coordination prevents concurrent drains, not repeated external
  side effects after a crash."

Copy the last point into your design doc. If `freecode` restarts an agent mid-edit, the agent may
re-apply a patch. At-least-once is the honest guarantee; write it down.

### 9.2 Backoff shape

Exponential with full jitter, capped, and a distinct fast path for "agent not installed":

```
attempt 1:  250 ms
attempt 2:  500 ms
attempt 3:  1 s
attempt 4:  2 s
attempt 5:  4 s
cap:        8 s
```

Never retry these, because they are deterministic:

- `ENOENT` / `EINVAL` / `EACCES` from spawn: the binary is missing, ambiguous, or not executable.
- Auth failure (`401`, or `claude auth status` exit 1).
- Quota exhausted. This is the one case `freecode` exists for, so it must be terminal for that
  tool+model and route to the next candidate, not retried.

### 9.3 Classify failures, do not string-match blindly

T3 Code has a failure classifier with real cases (`packages/provider-core/src/server/failure.ts`),
including this one, which is a perfect example of "retrying cannot help":

```ts
// Gateways answer an oversized body with a 413 page; resending the same history fails identically.
const REQUEST_TOO_LARGE_STATUS = /^\s*(?:(?:API Error|Error|HTTP|status)(?:\s*:)?\s*)?413\b/iu;
const REQUEST_TOO_LARGE_MESSAGE =
  "This thread's request is too large for the provider (HTTP 413), so retrying fails the same way.";
```

And this one, which is macOS-specific and would otherwise look like a crash:

```ts
// macOS privacy protection (TCC) refuses a CLI the project folder with EPERM.
const PERMISSION_DENIED_OUTPUT = /\bEPERM\b|Operation not permitted/u;
```

Both are worth copying into your classifier.

---

## 10. PTY driving, and why it is the last resort

### 10.1 When you actually need a PTY

Only when the agent has no headless mode and no ACP mode, and refuses to run without a TTY. Check
first: many CLIs change behaviour on a non-TTY (that is exactly how Gemini CLI decides "headless
mode is triggered when the CLI is run in a non-TTY environment").

A PTY is not just "pipes plus colours". It changes what the child sees: `isatty()` is true, line
buffering changes, and the child may paint a full-screen TUI with cursor addressing.

### 10.2 The options

| Tool | Bindings | Windows backend | Install cost |
|---|---|---|---|
| `node-pty` 1.1.0 | Node, native addon | ConPTY, Windows 10 1809 (build 18309)+ only. `winpty` support was **removed** | needs Python + C++ toolchain unless a prebuild matches |
| `@lydell/node-pty` 1.2.0-beta.x | Node | same | "Smaller distribution of node-pty", ships prebuilds |
| `@homebridge/node-pty-prebuilt-multiarch` 0.12.x | Node | same | prebuilds. Used by Crystal |
| `Bun.Terminal` (via `Bun.spawn({ terminal })`) | Bun | `CreatePseudoConsole` (ConPTY) | none. In the runtime |
| `portable-pty` 0.9.0 | Rust | ConPTY | cargo build |
| `creack/pty` | Go | none (POSIX only) | none, but no Windows |

`node-pty`'s README states the Windows floor plainly:

> node-pty supports Linux, macOS and Windows. Windows support is possible by utilizing the Windows
> conpty API on Windows 1809+. **Note:** Support for the `winpty` library has been removed. Windows 10
> version 1809 (build 18309) or later is now required.

And the install section says `npm install` requires Python and a C++ compiler on Windows. For a
distributable CLI, that is a support burden you do not want. If you must have Node PTY, depend on a
prebuilt fork, not `node-pty` itself.

### 10.3 ConPTY is not a byte pipe

This is the part that breaks naive parsers. From Bun's docs, which document the behaviour better than
Microsoft does:

- "ConPTY renders the child's output to a virtual screen and emits whatever VT sequences describe the
  result. The `data` callback therefore receives semantically equivalent, but not byte-identical,
  escape sequences."
- ConPTY emits an init sequence (`\x1b[?9001h\x1b[?1004h...`) before any child output.
- "Input `\r` is not translated to `\n` on Windows" (POSIX `ICRNL` does that translation).
- No termios: `setRawMode()` is a no-op for the child.
- "On Windows before 11 24H2 (build 26100), `terminal.close()` may not terminate a still-running
  child promptly" because `ClosePseudoConsole` blocks until conhost flushes.
- Mouse tracking does not work on Windows 10 or Server 2019.

Sources: https://bun.com/docs/runtime/child-process (`Terminal (PTY) support`)

### 10.4 The proof that TUI scraping is fragile

Claude Squad (`smtg-ai/claude-squad`) is a well-loved orchestrator. It runs each agent inside a
detached `tmux` session and decides whether the agent is waiting for input by **string-matching the
rendered pane text** (`session/tmux/tmux.go`):

```go
func (t *TmuxSession) HasUpdated() (updated bool, hasPrompt bool) {
	content, err := t.CapturePaneContent()
	...
	if t.program == ProgramClaude {
		hasPrompt = strings.Contains(content, "No, and tell Claude what to do differently")
	} else if strings.HasPrefix(t.program, ProgramAider) {
		hasPrompt = strings.Contains(content, "(Y)es/(N)o/(D)on't ask again")
	} else if strings.HasPrefix(t.program, ProgramGemini) {
		hasPrompt = strings.Contains(content, "Yes, allow once")
	}
	if !bytes.Equal(t.monitor.hash(content), t.monitor.prevOutputHash) {
		t.monitor.prevOutputHash = t.monitor.hash(content)
		return true, hasPrompt
	}
	return false, hasPrompt
}
```

That is three hardcoded English UI strings, tied to the exact wording of three vendors' permission
prompts, at one terminal width, in one language. Every LLM-agent UI refresh breaks it. It is also
unavoidable if the only surface is a TUI, which is why they wrote it.

Lesson for `freecode`: **a PTY adapter must be per-agent, version-pinned, and treated as a scraper
that needs a canary test.** Prefer the order ACP > headless JSON > PTY, and say so in the docs.

### 10.5 If you must drive a TUI

- Use `tmux` on POSIX (`tmux new-session -d -s name -c workdir program`) as Claude Squad does. It
  survives your process dying, gives you `capture-pane -p -e -J` for a stable text snapshot, and
  gives you `send-keys` for input. On Windows, tmux does not exist, so this path is POSIX only.
- Snapshot by hash, not by diffing lines. Claude Squad hashes the whole pane with SHA-256 and compares
  hashes. Cheap and robust.
- Emit a sentinel: after sending a prompt, look for a marker the agent always prints (the prompt
  footer), and time out if it never appears.
- Never infer *success* from a TUI. Read the filesystem (git diff) instead.

---

## 11. Environment and credential isolation

`freecode` will run agents that each want a different account. Getting this wrong leaks keys across
tools, or worse, sends the wrong account's quota down.

Principles:

1. **Allowlist, do not inherit.** Build the child env as a new object with only the keys you allow.
   `env_clear()` in Rust, a fresh object in Node (not `{...process.env}`), `clearEnv: true` in Deno.
   Keep: `PATH`, `HOME`/`USERPROFILE`, `SystemRoot` on Windows, `TEMP`/`TMPDIR`, `LANG`/`LC_*`,
   `TERM` (for PTY), plus the one credential variable that agent needs.
2. **Remove other vendors' keys.** `vibe-kanban` does this for a specific product need and the
   pattern generalises (`crates/executors/src/executors/claude.rs`):

   ```rust
   if self.disable_api_key.unwrap_or(false) {
       command.env_remove("ANTHROPIC_API_KEY");
       tracing::info!("ANTHROPIC_API_KEY removed from environment");
   }
   ```

   For `freecode`: if the user wants the *subscription* free tier, remove `ANTHROPIC_API_KEY`,
   `OPENAI_API_KEY`, `GEMINI_API_KEY`, `CODEX_API_KEY`, `COPILOT_PROVIDER_API_KEY`. Otherwise the
   agent silently bills the API key instead of using the free plan, and your quota detection sees
   nothing.
3. **Give each account its own config directory, not just its own env.** Most CLIs store OAuth tokens
   under `$HOME`. Claude Code documents this as the supported multi-account pattern:

   > To stay signed in to multiple accounts at once, such as work and personal accounts, give each
   > account its own configuration directory. When you start `claude`, set the `CLAUDE_CONFIG_DIR`
   > environment variable to the directory for the account you want to use. Each directory has its
   > own settings, session history, and claude.ai login or API key.

   Read the caveat in the next sentence too: "Separate directories don't keep two Claude Console
   sign-ins without an API key apart, because Claude Code stores that kind of sign-in outside the
   configuration directory." So config-dir isolation is complete for OAuth logins and API keys, and
   incomplete for Console sign-ins. A shared `HOME` is the fastest path to using account A's token
   for account B's request, and from there to a ban.
   https://code.claude.com/docs/en/authentication#log-in-with-multiple-accounts
4. **Ask the tool what it thinks its auth is, cheaply.** Claude Code has a first-class answer:

   ```bash
   claude auth status          # JSON by default; --text for humans
   ```
   > "Exits with code 0 if logged in, 1 if not. The JSON includes a `configDirectory` field... The
   > JSON's `authMethod` field is one of `none`, `claude.ai`, `oauth_token`, `api_key`,
   > `api_key_helper`, or `third_party`. From v2.1.318, its `loginExpiresAt` field gives a stored
   > login's latest expected end date, or `null`."

   That is a 200 ms preflight that prevents a whole class of "agent ran, then failed at turn 3 with
   401". Do it before every run, cache for ~60 s.
5. **Do not pass secrets on argv.** argv is visible in `ps` and in crash reporters. Use env, or a
   file descriptor.
6. **Redact in logs.** Zed has `redact::redact_command` for exactly this, used in its spawn error
   path (`crates/util/src/process.rs`). Adopt the same idea: a `redactedArgs` copy used for every log
   line and error message.

---

## 12. Concurrency limits under low RAM

The target machine is 7 GB (this one). A single Claude Code or Codex turn, with its node runtime and
a couple of MCP servers, is a few hundred MB. Four in parallel plus an editor is enough to invoke the
OOM killer. So concurrency must be an explicit, measured budget, not `Promise.all`.

Three mechanisms, in increasing order of strictness:

**1. Admission control (cheap, portable).**

```ts
const MAX_PARALLEL = Math.max(1, Math.min(4, os.availableParallelism() - 1));
```

and gate on free memory before starting a new agent:

```ts
// Linux: MemAvailable is the number that matters, not MemFree
const mem = fs.readFileSync('/proc/meminfo', 'utf8');
const availableKb = Number(/MemAvailable:\s+(\d+)/.exec(mem)?.[1] ?? 0);
if (availableKb < 1_200_000) queue.pause(); // ~1.2 GB headroom
```

On macOS use `vm_stat` free+inactive pages, or `os.freemem()` (approximate). On Windows, use
`GlobalMemoryStatusEx` via a helper, or just keep the fixed cap.

**2. Track the tree, not the process (T3 Code's approach).** T3 samples every provider process and
keeps identity as `pid:startTimeMs`, with `firstSeenAt`, `lastSeenAt`, `currentRssBytes`,
`maxRssBytes`, `currentCpuPercent`, `depth`, `category` (`server`, `provider-root`,
`terminal-root`). Source: `apps/server/src/diagnostics/ProcessResourceMonitor.ts` and the
`resourceTelemetry` service it delegates to. The point is that the interesting number is the **tree
RSS**, because that is what the OOM killer sees. A single agent's "1 process" is really 4.

Once you have that, you can make the budget a real queue: start a new agent only when
`sum(treeRss) + expectedRss < budget`.

**3. Hard limits (Linux cgroups).** `Bun.spawn` takes a `cgroup` option:

> On Linux, pass `cgroup` to start the subprocess inside a control group. The child joins the cgroup
> before it begins executing, so limits configured on the cgroup (memory, pids, CPU) apply from the
> first instruction. They also apply to every process the child spawns in turn. When a memory limit
> is exceeded the kernel OOM-kills a process *inside* the cgroup instead of reclaiming memory from
> the parent.

`coder/xum` (formerly Mux) does the same thing without Bun: it prefixes the agent's shell with a line
that writes `$$` into `cgroup.procs` (`src/node/runtime/agentCgroupEnrollment.ts`):

```ts
return `{ echo $$ > ${shellQuote(procsFile)}; } 2>/dev/null || echo ${shellQuote(ENROLLMENT_WARNING)} >&2\n`;
```

Two details from their comment that are easy to miss: the line prints nothing to stdout ("which
background spawns read for the PID"), and a failed move warns on stderr instead of stdout. Any
prelude you inject must not pollute stdout.

Cgroups are Linux only. For macOS and Windows, admission control is the whole answer.

One implementation detail if you wrap rather than spawn directly (T3 Code does this): the wrapper
must be a tiny program that enrolls itself and then `exec`s the agent, so the agent **replaces** the
wrapper PID rather than becoming its child. Otherwise every agent costs two processes, and your
process-tree accounting is off by one. T3 sets `ELECTRON_RUN_AS_NODE=1` plus
`T3_ACP_CGROUP_WRAPPER=1` for its wrapper and passes the real command as arguments
(`wrapCommandForLinuxCgroup(...)` in `packages/provider-acp/src/server/AcpSessionRuntime.ts`).

---

## 13. Logging and replay

You cannot debug a failover product from "it didn't work". You need the wire, byte for byte.

**Append-only NDJSON journal, one file per attempt.** `acpx` has a versioned schema for this
(`src/session/journal.ts`):

```ts
export const SESSION_JOURNAL_SCHEMA = 'acpx.session.journal.v1';
type SessionWatchEvent = { cursor: string } & (
  | { type: 'message'; requestId: string | null; message: AcpJsonRpcMessage }
  | { type: 'turn_started'; requestId: string }
  | { type: 'turn_result'; requestId: string; result: SessionWatchResult }
);
```

Properties worth copying:

- **Both directions**, with a direction tag. Zed does this too (`AcpDebugLog` records `Incoming`,
  `Outgoing`, `Stderr`).
- **Sequence numbers and a cursor**, so a UI can resume reading without holding the file open.
- **Segments with rotation** (`MAX_EVENT_SEGMENTS`, `retainedEventMaxSegments`), so a 4-hour session
  does not produce one 2 GB file.
- **A schema string in every marker**, so a future version can read old files.

**Replay is a test strategy, not just a debugging tool.** T3 Code stores provider transcripts as
fixtures (`testkit/fixtures/provider_thread_resume/codex_transcript.ndjson`,
`.../cursor_transcript.ndjson`) and has a `ProviderReplayHarness`. `acpx` ships a whole replay viewer
(`examples/flows/replay-viewer`) with `record.json`, `binding.json`, `events.ndjson` per session.

For `freecode`, the minimum viable version:

1. `<state>/runs/<runId>/<attempt>/wire.ndjson` with `{t, dir, line}` per record.
2. `<attempt>/meta.json` with the resolved command (redacted), cwd, env keys (not values), agent
   version, exit code, signal, duration, and the classified failure.
3. `freecode replay <runId>` that re-emits the stream through your parser. If the parser changed and
   the replay now fails, you found a regression for free.

Redaction rule: never write env values. Write keys. For argv, run the same `redact_command` used in
error messages.

---

## 14. How the orchestrators actually do it

All of these are from source I read on 2026-12-12. File paths are exact.

### 14.1 Zed: `agent_servers` crate (Rust)

- **Spawn:** `crates/agent_servers/src/acp/transport.rs`. Builds a `std::process::Command` via
  `ShellBuilder::new(&Shell::System, cfg!(windows)).non_interactive().literal_args()`. `.literal_args()`
  matters: it stops the shell builder from adding its own quoting on top. Uses `cfg!(windows)` so
  Windows goes through the system shell (which is how `.cmd` gets launched at all).
- **Framing:** `BufReader::new(stdout).lines()` for in, newline appended for out, `read_line` loop for
  stderr with `log::warn!`.
- **Tree kill:** `crates/util/src/process.rs`. POSIX:
  `set_pre_exec_to_start_new_session(&mut command)` then `libc::killpg(pid, SIGKILL)`. Windows: Job
  Object with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` and `TerminateJobObject`, with the assignment race
  documented in the comment quoted in section 3.2.
- **Ownership:** `OwnedChild` implements `Drop { self.0.kill() }`. The `output()` method has a
  pointed comment: keep `self` alive across the await, because on Windows dropping the job handle
  early triggers `KILL_ON_JOB_CLOSE` and kills the child before its output is collected.
- **Crash during startup:** `crates/agent_servers/src/acp/runtime.rs`, `race_startup` (section 8.2).

### 14.2 T3 Code (TypeScript)

- **Tree kill, POSIX:** `packages/provider-core/src/server/processGroup.ts`, `process.kill(-pid, signal)`
  with a `pid <= 1` guard (section 3.1). The spawn site sets `detached` only off Windows.
- **Tree kill, Windows:** `apps/server/src/provider/acp/AcpSessionRuntime.ts` runs
  `%System32%\taskkill.exe /PID <pid> /T /F` and raises `AcpProcessGroupTerminationError` if it
  fails, because "a missing leader cannot prove that inherited descendants exited".
- **Backstop:** `forceKillAfter: "5 seconds"` on the spawn: "Without it, closing the runtime waits
  forever on an agent that ignores SIGTERM."
- **Hard memory limits:** it can wrap the agent in a Linux cgroup helper, setting
  `ELECTRON_RUN_AS_NODE=1` and `T3_ACP_CGROUP_WRAPPER=1` for the wrapper process (section 12).
- **Resource accounting:** `apps/server/src/diagnostics/ProcessResourceMonitor.ts` plus
  `resourceTelemetry`, keyed by `pid:startTimeMs` (section 12).
- **Failure taxonomy:** `packages/provider-core/src/server/failure.ts` (413, EPERM, Codex goal
  validation, and more).
- **ACP support:** `apps/server/src/orchestration-v2/Adapters/AcpAdapterV2.ts`, plus
  `AcpRegistryAdapterV2` which reads the ACP agent registry.
- **Provider drivers:** `apps/server/src/provider/Drivers/{ClaudeDriver,CodexDriver,AntigravityDriver}.ts`,
  with per-provider "home" handling (`ClaudeHome.ts`) and model routing (`ClaudeCodeModelRoutes.ts`).
  It also has `packages/provider-cursor/src/server/CursorAgentSdkProcessRunner.ts`, i.e. it drives the
  Cursor SDK as a process.
- **Notable artifact:** `apps/server/scripts/acp-thread-spawn-helper.c`, a C helper for spawning ACP
  threads. `UNVERIFIED`: I did not read it closely enough to describe what it does.

### 14.3 Claude Squad (Go)

- **Spawn:** a detached `tmux` session, not a child process:
  `exec.Command("tmux", "new-session", "-d", "-s", name, "-c", workDir, program)`
  (`session/tmux/tmux.go`). Then it attaches a PTY (`github.com/creack/pty`) for the UI.
- **Read:** `exec.Command("tmux","capture-pane","-p","-e","-J","-t", name)` and a SHA-256 hash for
  change detection.
- **Status detection:** hardcoded English prompt strings (section 10.4).
- **Kill:** `tmux kill-session -t <name>`. The whole tree dies with the session. Elegant, and
  POSIX-only.

### 14.4 vibe-kanban (Rust)

- **Spawn:** `tokio::process::Command` with `.kill_on_drop(true)`,
  `.stdin(Stdio::piped())`, `.stdout(Stdio::piped())`, `.stderr(Stdio::piped())`, then
  `command.group_spawn_no_window()` from `command-group` 5 with the `with-tokio` feature
  (`crates/executors/src/executors/claude.rs`, `crates/executors/Cargo.toml`).
- **Claude invocation:** it speaks the bidirectional stream: `--output-format=stream-json
  --input-format=stream-json`, then a `ProtocolPeer::spawn(child_stdin, child_stdout, client, cancel)`
  and an `initialize` control handshake. This is the "one long-lived agent process, many turns"
  pattern, not "one process per turn".
- **Framing:** a `String` buffer plus `split_inclusive('\n').filter(|l| l.ends_with('\n'))`, skipping
  empty lines and router noise (section 5.2e).
- **Stdout tee:** `create_stdout_pipe_writer(&mut child)` lets it log the raw stream *and* parse it,
  which is the replay mechanism.
- **Executable resolution:** `workspace_utils::shell::resolve_executable_path`, called from
  `CommandParts::into_resolved()` (`crates/executors/src/command.rs`).
- **Note:** `command-group` is now superseded by `process-wrap`. If you start fresh, use the latter.

### 14.5 opencode (TypeScript)

- **Subagents are not OS processes.** `packages/core/src/tool/plugin/subagent.ts` creates a child
  **session** in the same server (`Session.Service`, `Job.Service`, `SubagentJob`, `SubagentDepth`).
  Concurrency and isolation are in-process, which is why opencode can run dozens of subagents on a
  laptop while a subprocess-per-agent design would OOM.
- **`opencode run` is a client of a local server**, not a standalone runner: it resolves a
  `ServerConnection` and aborts the session on SIGINT/SIGTERM
  (`packages/cli/src/commands/handlers/run.ts`).
- **Durable restart:** `packages/core/src/session/execution/restart.ts`, `DEFAULT_MAX_ATTEMPTS = 10`
  (section 9.1).
- **JSON output:** `--format json` emits one JSON object per line:
  `process.stdout.write(JSON.stringify({ type, timestamp, sessionID, ...data }) + EOL)`
  (`packages/cli/src/run/noninteractive.ts`).
- **stdin grace:** `PIPED_INPUT_GRACE_MS = 1000` (section 7).

### 14.6 acpx (TypeScript)

The most directly useful codebase for `freecode`, because it does exactly one thing: supervise ACP
agents. Read these five files in this order:

1. `src/spawn-command-options.ts`: Windows command resolution and escaping (section 2.3).
2. `src/acp/client-process.ts`: timed `execFile` helpers, `PROCESS_HELPER_TIMEOUT_MS = 8_000`,
   `PROCESS_HELPER_MAX_BUFFER_BYTES = 32 MiB`, and the "Windows cannot launch shell script executable"
   error.
3. `src/acp/ndjson-stream.ts`: framing with `TextDecoder(..., { stream: true })`, a 64 MiB cap, and
   the quadratic-rescan comment (section 5.2).
4. `src/acp/process-descendants.ts`: birth-identity tracking and safe signalling (section 3.4).
5. `src/acp/client.ts`: the shutdown ladder (section 3.3) and the per-agent grace constants.

It also has `src/cli/broken-pipe.ts`, which is a reminder that a supervisor must survive `EPIPE` when
the user pipes your output into `head`.

### 14.7 Toad (`batrachianai/toad`, Python)

- **A declarative agent registry** in `src/toad/data/agents/*.toml`, one file per agent, with
  `protocol`, `run_command."*"`, and install commands. Examples (verbatim):

  ```toml
  # claude.com.toml
  protocol = "acp"
  run_command."*" = "claude-agent-acp"
  [actions."*".install_acp]
  command = "npm install -g @agentclientprotocol/claude-agent-acp"

  # geminicli.com.toml
  protocol = "acp"
  run_command."*" = "gemini --experimental-acp"
  ```

  This is the shape `freecode` should adopt for its own capability table: data, not code.

- **Spawn:** `asyncio.create_subprocess_shell(command, stdin=PIPE, stdout=PIPE, stderr=PIPE, env=env,
  cwd=..., limit=10 * 1024 * 1024)` (`src/toad/acp/agent.py`). Note `create_subprocess_**shell**`:
  it goes through a shell, with all the quoting consequences.
- **Framing:** `while line := await process.stdout.readline()`.
- **Two weaknesses worth not copying:**
  1. It reads stderr **only after** the process exits (`await process.stderr.read()` in the failure
     path). A child that writes more than the pipe buffer to stderr before exiting deadlocks. Read
     stderr concurrently.
  2. `stop()` calls `process.terminate()` and nothing else. No escalation, no tree.

### 14.8 Crystal (TypeScript/Electron, now "Nimbalyst")

- PTY layer is `@homebridge/node-pty-prebuilt-multiarch` `^0.12.0` (`package.json`, both root and
  `main/`). That is a prebuilt fork of node-pty, chosen so the Electron app does not need a compiler.
  It confirms the packaging point in section 10.2.
- Repo is archived-ish in practice: description now reads "(Crystal is now Nimbalyst)". Last push
  2026-02-26.

### 14.9 Mux, now `coder/xum` (TypeScript)

- Renamed: `coder/mux` redirects to `coder/xum`, "A desktop app for isolated, parallel agentic
  development".
- Runtimes are pluggable: `src/node/runtime/{LocalRuntime,WorktreeRuntime,DockerRuntime,
  DevcontainerRuntime,SSHRuntime,CoderSSHRuntime}.ts`. The local runtime is one implementation among
  several, which is the right seam for `freecode` too (local now, container later).
- Cgroup enrollment for agent shells: `src/node/runtime/agentCgroupEnrollment.ts` (section 12).

### 14.10 Conductor (closed source)

- macOS only, closed source. What the docs say (fetched): "Run parallel Claude Code, Codex, Cursor
  agents in isolated workspaces", "Each task gets its own workspace, branch, files, terminal, diff,
  and review path". Docs mention Cursor, OpenCode, Muse Code and Antigravity, so it is a
  multi-harness launcher, not a single-agent wrapper. Latest release mentioned: 0.105.0.
- `UNVERIFIED`: how it spawns (Electron `child_process` vs PTY). No source available, so any claim
  would be a guess. The interesting design point is the isolation unit: one git worktree plus one
  branch per task, which is how it avoids agents fighting over files.

### 14.11 Sculptor (`imbue-ai/sculptor`, 290 stars)

- "Build product with grounded, parallel coding agents." `UNVERIFIED`: I located the repo but did not
  read its spawn path in this session. Treat as a lead, not a citation.

### 14.12 Summary table

| Project | Language | Spawn unit | Tree kill | Framing | Notable idea to steal |
|---|---|---|---|---|---|
| Zed | Rust | `std::process::Command` via shell builder | POSIX `killpg`, Windows Job Object | `BufReader::lines()` | Race handshake vs. death; drain stderr into the error |
| T3 Code | TS | `node:child_process` | POSIX `detached` + `kill(-pid)`, `pid>1` guard; Windows `taskkill /T /F` + typed error on failure | per-driver | Resource telemetry keyed by `pid:startTime`; `forceKillAfter` backstop |
| Claude Squad | Go | `tmux` session + PTY | `tmux kill-session` | `capture-pane` scrape | Pane hash for change detection |
| vibe-kanban | Rust | `tokio` + `command-group` | process group / job object | buffer + `split_inclusive('\n')` | `--input-format stream-json` long-lived peer; stdout tee |
| opencode | TS | **in-process child session** | n/a | NDJSON events | Durable per-turn restart budget (10) |
| acpx | TS | `node:child_process` | descendants + birth identity | `TextDecoder(stream:true)` + cap | Whole shutdown ladder; per-agent grace |
| Toad | Python | `create_subprocess_shell` | `terminate()` only | `readline()` | TOML agent registry |
| Crystal | TS/Electron | node-pty (prebuilt fork) | PTY hangup | PTY | Prebuilt pty fork for distribution |
| Mux/xum | TS | pluggable runtime | per-runtime | per-runtime | Runtime seam; cgroup enrollment |
| Conductor | closed | unknown | unknown | unknown | Worktree+branch per task |

---

## 15. Headless modes: the non-ACP path

Use these when a tool has no ACP support, or when ACP is broken on the installed version. All
commands below were verified on 2026-12-12 unless marked.

### 15.1 Claude Code

```bash
claude -p "$PROMPT" --output-format stream-json --verbose
```

- `--output-format text | json | stream-json`. `--input-format text | stream-json`.
- The official recipe is `--output-format stream-json --verbose --include-partial-messages`. Quote:
  "Use `--output-format stream-json` with `--verbose` and `--include-partial-messages` to receive
  tokens as they're generated." Treat `--verbose` as required.
- **There can be more than one `result` message in a run.** Quote: "Find each `result` message by
  `type`, because a message such as a task notification can follow a result and start another turn."
  So do not treat the first `result` as end of run if you are driving a long-lived process with
  `--input-format stream-json`.
- Useful flags for a supervisor: `--include-partial-messages`, `--forward-subagent-text`,
  `--replay-user-messages` (requires both stream formats), `--max-turns`, `--max-budget-usd`,
  `--json-schema`, `--session-id`, `--resume`, `--fork-session`, `--no-session-persistence`,
  `--permission-prompts none` (unattended), `--bare` (skip hooks/skills/MCP/CLAUDE.md for faster
  start), `--exclude-dynamic-system-prompt-sections` (better prompt-cache reuse).
- **Auth probe:** `claude auth status` (JSON, exit 0/1, fields `authMethod`, `configDirectory`,
  and from v2.1.318 `loginExpiresAt`).
- **Account isolation:** `CLAUDE_CONFIG_DIR` gives each account its own settings, history, and login
  (section 11).
- **Background sessions exist:** `claude --bg`, `claude agents --json`, `claude attach <id>`,
  `claude logs <id>`, `claude respawn <id>`. Those are a supervisor API you did not have to write.
- Sources: https://docs.claude.com/en/docs/claude-code/cli-reference and
  https://code.claude.com/docs/en/headless

### 15.2 Gemini CLI

```bash
gemini -p "$PROMPT" --output-format stream-json
```

- "Headless mode is triggered when the CLI is run in a non-TTY environment or when providing a query
  with the `-p` (or `--prompt`) flag."
- `json` returns one object `{response, stats, error?}`. `stream-json` returns JSONL with event types
  `init`, `message`, `tool_use`, `tool_result`, `error`, `result`.
- **Exit codes** (use these, they are stable): `0` success, `1` general error or API failure, `42`
  input error, `53` turn limit exceeded.
- Source: `google-gemini/gemini-cli`, `docs/cli/headless.md`

### 15.3 Codex CLI

```bash
codex exec "$PROMPT" --json
```

- Without `--json`, "Codex streams progress to **stderr** and prints only the final agent message to
  **stdout**." That asymmetry alone breaks naive readers.
- With `--json`, stdout is JSONL with `thread.started`, `turn.started`, `item.started`,
  `item.completed`, `turn.completed` (carries `usage`), `turn.failed`, `error`.
- `-o/--output-last-message <path>`, `--output-schema <schema.json>`, `--ephemeral`,
  `--sandbox read-only|workspace-write|danger-full-access`, `--skip-git-repo-check`, `--trust`,
  `--ignore-user-config`, `--ignore-rules`.
- **Breaking change to know:** "`--full-auto` is no longer supported. Update scripts to use
  `--sandbox workspace-write`."
- Default sandbox is read-only. Default requirement: run inside a git repo.
- Resume: `codex exec resume --last` or `codex exec resume <SESSION_ID>`.
- Env: `CODEX_API_KEY` for a single run.
- There is also `codex app-server` with JSON schemas
  (`codex-rs/app-server-protocol/schema/json/...`), which is the richer IDE-facing surface. T3 Code
  drives Codex that way.
- Source: https://developers.openai.com/codex/noninteractive

### 15.4 opencode

```bash
opencode run "$PROMPT" --format json
```

- `--format json` emits one JSON object per line with `{type, timestamp, sessionID, ...}`. The flag is
  declared as `Flag.Literals("format", ["default","json"])` in `packages/cli/src/commands/commands.ts`.
- `opencode run` needs a server: it connects to a running one or starts a private one.
- Reads stdin as the prompt when no message argument is given, and as extra context when one is.
- **ACP is a first-class subcommand:** `opencode acp` ("Start an Agent Client Protocol server"),
  with `--login` to run auth login instead of starting the server. Same file.

### 15.5 Qwen Code

```bash
qwen -p "$PROMPT"
```

- A fork of Gemini CLI, so it keeps `--input-format stream-json` / `--output-format stream-json`
  (confirmed in `packages/cli/src/config/config.ts`, which parses `argv.prompt`, `argv.inputFormat`,
  `argv.outputFormat`, and treats `inputFormat === 'stream-json'` as non-interactive).
- Because it is a fork, expect the flag surface to drift from Gemini over time. Probe `--help` at
  startup and cache the capability set.

### 15.6 GitHub Copilot CLI

```bash
copilot -p "$PROMPT" --allow-all-tools
```

- "To use the CLI programmatically, include the `-p` or `--prompt` command-line option." It completes
  the task and exits. You can also pipe the prompt.
- Approval flags: `--allow-all-tools`, `--allow-tool='shell(git log)'`, `--deny-tool` (takes
  precedence). `--model`.
- **No documented JSON output format for headless mode.** Treat it as text-only headless, or use ACP
  (`copilot --acp`, per `acpx`'s `isCopilotAcpCommand`). `acpx` has a dedicated
  `CopilotAcpUnsupportedError` for old versions, which tells you that support is version-gated.
- **Big one for a free-model router:** Copilot CLI can be pointed at any OpenAI-compatible,
  Azure, or Anthropic endpoint with `COPILOT_PROVIDER_BASE_URL`, `COPILOT_PROVIDER_TYPE`
  (`openai`/`azure`/`anthropic`), `COPILOT_PROVIDER_API_KEY`, `COPILOT_MODEL`. The docs say the model
  must support tool calling and streaming, 128k context recommended. That turns Copilot CLI into a
  harness for any free endpoint.
- Source: https://docs.github.com/en/copilot/concepts/agents/about-copilot-cli

### 15.7 `cursor-agent` and the Grok rename

`cursor-agent -p "$PROMPT" --output-format stream-json` is the historically documented invocation.
On 2026-12-12 that documentation is no longer served at the old URL. `https://cursor.com/docs/cli/headless`
now returns "Grok Build" documentation, describing a `grok` command with:

```bash
grok -p "$PROMPT" --output-format streaming-json     # plain | json | streaming-json
grok agent stdio                                     # ACP over JSON-RPC on stdin/stdout
grok --no-auto-update -p "..."                       # skip background update checks in CI
```

- The ACP example on that page is directly useful as a reference client: it shows `initialize`
  with `clientCapabilities.fs` and `terminal`, an `authenticate` call with `_meta: { headless: true }`,
  `session/new` with `cwd` and `mcpServers`, then `session/prompt`, collecting text from
  `session/update` where `update.sessionUpdate === 'agent_message_chunk'`.
- `UNVERIFIED`: whether `cursor-agent` still ships as a separate binary, or is fully replaced by
  `grok`. I did not install either. **Action for whoever owns the Cursor lane: verify against an
  installed binary before publishing a command.**
- The `--no-auto-update` pattern generalises: any self-updating CLI can rewrite its own binary
  mid-flight, which breaks a long-lived supervisor. Look for and disable auto-update in every tool
  (`CLAUDE_CODE_...` equivalents, `auto_update = false` in `~/.grok/config.toml`).

### 15.8 ACP-native commands, as mapped by `acpx`

From `src/acp/agent-command.ts` (the same file that holds the noise filter):

| Agent | Command | Detection helper |
|---|---|---|
| Gemini | `gemini --acp` or `gemini --experimental-acp` | `isGeminiAcpCommand` |
| Claude Code | `claude-agent-acp` (npm `@agentclientprotocol/claude-agent-acp`) | `isClaudeAcpCommand` |
| Copilot | `copilot --acp` | `isCopilotAcpCommand` |
| Qoder | `qoder --acp` / `qodercli --acp` | `isQoderAcpCommand` |
| Cursor | `cursor-agent` or `agent acp` | `isCursorAcpCommand` |
| Devin | `devin acp` / `devin --acp` | `isDevinAcpCommand` |

Version gating is real: `acpx` has `GEMINI_ACP_FLAG_VERSION = [0, 33, 0]` and probes
`gemini --version` (2 s timeout) before deciding which flag to pass.

### 15.9 Exit-code and error-signal table

| Agent | Success | Failure signals worth matching |
|---|---|---|
| Gemini | `0` | `1` general/API, `42` input, `53` turn limit. Quota becomes a JSON-RPC 429 with text and the retry delay is **dropped** (ACP quota RFD) |
| Codex | `0` | non-zero; `turn.failed` / `error` JSONL events; `Budget limit reached` when a spend cap is hit |
| Claude Code | `0` | non-zero; APICallFailed style `result` events; `Free usage limit reached` (observed in this project, see `00-observed-signals.md`) |
| ACP agents | `session/prompt` result with `stopReason` | JSON-RPC error, and `-32003 Quota exceeded` once quota is stable |
| opencode | `0` | `reportRunError` emits a JSON error object in `--format json` mode |

Note the Gemini line: "A quota error becomes a JSON-RPC 429 error with text, and the retry delay is
dropped." If you need the retry delay, you must parse the agent's own log, not the protocol.

---

## 16. The ACP quota surface (important for `freecode`)

This is the single most valuable thing I found and it changes the failover design.

ACP now defines:

- `quota/status` (request, no session required, callable before session creation)
- `quota/status_update` (notification, connection-scoped, full snapshot each time)
- error code `-32003`, "Quota exceeded", with `QuotaExceededErrorData` carrying `pool_id` and
  `meter_id`
- a `quota: {}` agent capability

Shape: a snapshot is an ordered list of **pools** ("Plan usage", "Opus weekly", "Extra usage", "AI
credits"), each with **meters** ("5-hour window", "weekly window", balance, spend cap). Meter fields
are all optional: `usedPercent`, `used`, `limit`, `remaining`, `unit`, `window`, `resetsAt`, `status`.

Where it lives: `agent-client-protocol-schema/src/v1/quota.rs`, plus `docs/rfds/quotas-and-limits.mdx`.
Changelog: added in 1.23.0 (2026-12-07), pools gained a `url` in 1.25.0 (2026-12-11).
**Status: unstable.** The Rust types and the `QuotaExceeded` error are behind
`feature = "unstable_quota"` (`#[cfg(feature = "unstable_quota")]` in `src/v1/error.rs`). Do not
assume a given agent's adapter exposes it yet.

The RFD also contains a survey of what eleven agents know today, which is a roadmap for your
fallback detection. Highlights, quoted:

| Agent | What it knows | Over ACP today |
|---|---|---|
| Claude Code | 5-hour, 7-day, per-model weekly windows with utilization and reset time; extra-usage pool with monthly spend cap | a raw SDK object in a vendor `_meta` key, "which is not always sent"; otherwise Markdown from a slash command |
| Codex | per-bucket primary and secondary windows, percent used, window length, reset time; credits balance; spend cap; "limit reached" reason | "Not forwarded. Only Markdown from `/status`" |
| Gemini CLI | per-model daily buckets with remaining fraction and reset time; AI credits balance | "A quota error becomes a JSON-RPC 429 error with text, and the retry delay is dropped" |
| Copilot CLI | monthly entitlement per category (`chat`, `completions`, `premium_interactions`) with used/remaining/overage/reset | "Nothing" |
| Kimi CLI | rows with used, limit, remaining, window length, reset time | "Nothing" |
| Cursor | two monthly pools plus on-demand spend limit | "Nothing" (undocumented dashboard endpoint) |
| Cline | credit balance, daily/monthly spend limit | "Nothing. Errors are plain text" |
| OpenCode, Amp, Goose, Qwen Code | no structured quota | "Errors as plain text. Goose has a structured 'credits exhausted' error" |

Design consequences for `freecode`:

1. Prefer `quota/status` when the capability is present. It is the only signal that tells you
   *before* a turn fails.
2. Fall back to `quota/status_update` notifications if the agent pushes them.
3. Fall back to the `-32003` error data, which at least names the pool/meter.
4. Fall back to text matching, with a per-agent, versioned pattern list, and match the stable prefix
   only (as `00-observed-signals.md` recommends for `"Free usage limit reached"`).
5. Never treat "no quota data" as "quota available". It means unknown, and unknown should get a lower
   ranking weight, not a free pass.

---

## 17. SDKs are subprocess supervisors too

Both first-party SDKs are thin wrappers over the CLIs, which means every reliability problem in this
document still applies. They are a convenience, not an escape.

- `@openai/codex-sdk` 0.177.3 depends on `@openai/codex` 0.177.3. The source is explicit about the
  transport: `sdk/typescript/src/exec.ts` sets
  `const commandArgs: string[] = ['exec', '--experimental-json'];` and then
  `spawn(this.executablePath, commandArgs, ...)` with `node:child_process.spawn` and `readline` on
  stdout. It also resolves a platform package (`@openai/codex-linux-x64`,
  `@openai/codex-darwin-arm64`, `@openai/codex-win32-x64`, ...) so there is no global install
  requirement, and it sets `CODEX_INTERNAL_ORIGINATOR_OVERRIDE=codex_sdk_ts` for telemetry.
  https://github.com/openai/codex/tree/main/sdk/typescript
- `@anthropic-ai/claude-agent-sdk` 0.3.346. It wraps the Claude Code CLI in stream-json mode and adds
  in-process hooks, permission callbacks, and session stores. `UNVERIFIED` in this session: the exact
  spawn call, because the source is not in the public repo (`anthropics/claude-agent-sdk-typescript`
  holds only README and examples). The SDK's documented behaviour (bundled CLI, stdio transport) is
  consistent with everything in section 15.1.

When to use an SDK instead of the CLI: you want typed events and permission callbacks, and you are
willing to accept that the SDK pins a CLI version. When not to: `freecode` must support whatever
version the user has installed, across six vendors. The CLI contract (`--help` + JSONL) is the only
common denominator.

---

## 18. A reference architecture for `freecode`

Five modules, each with one job. Names are illustrative.

```
agents/
  registry.ts        # data: per-agent spawn spec, ACP command, headless command, quota patterns
  resolve.ts         # PATH/PATHEXT resolution, .exe preference, install probe, version probe
  launch.ts          # spawn with detached/pgid/job object, env allowlist, cwd
  kill.ts            # escalation ladder, birth-identity check, tree signalling
  wire.ts            # line reader, size cap, noise filter, per-agent parsers
  supervise.ts       # clocks, handshake race, restart budget, journal
```

### 18.1 The one data structure that removes most of the bugs

```ts
export type SpawnSpec = {
  id: string;                        // 'claude-code'
  acp?: { command: string; args: string[]; versionFlag?: string; minVersion?: [number,number,number] };
  headless?: { command: string; args: (prompt: string, opts: RunOpts) => string[]; stdinPrompt?: boolean };
  pty?: { command: string; readyPattern: RegExp; promptPattern: RegExp };  // last resort
  auth: { probe: string[]; okExitCodes: number[] };                        // e.g. claude auth status
  env: { keep: string[]; remove: string[]; required: string[] };           // credential isolation
  quota: { acpCapability: boolean; patterns: RegExp[]; exitCodes: number[] };
  timeouts: { startupMs: number; inactivityMs: number; wallMs: number };
};
```

Everything in section 15 becomes one row of this table. Nothing in the supervisor branches on
`if (agent === 'claude')`.

### 18.2 The supervisor loop, in words

1. Resolve and probe the agent (cached). If `ENOENT`, skip permanently.
2. Probe auth. If not logged in, skip and tell the user what to run.
3. Acquire a concurrency slot (memory-aware).
4. Spawn with env allowlist, cwd, and tree ownership.
5. Attach readers to stdout **and** stderr in the same tick.
6. Race the handshake against the exit future.
7. Stream lines through the parser. Reset the inactivity timer on each line.
8. On quota signal: journal it, release the slot, pick the next candidate. Do not retry this one.
9. On crash: backoff, retry up to the per-turn budget, then fail over.
10. On user cancel: stdin close, grace, SIGTERM, grace, SIGKILL, destroy handles.
11. Always: journal, classify, release.

### 18.3 A launch helper that is correct on both platforms

```ts
import { spawn, type ChildProcess } from 'node:child_process';
import { buildAgentSpawnCommand } from './windows'; // section 2.3

export function launch(cmd: string, args: string[], env: NodeJS.ProcessEnv, cwd: string): ChildProcess {
  const isWin = process.platform === 'win32';
  const plan = isWin ? buildAgentSpawnCommand(cmd, args, 'win32', env, cwd) : { command: cmd, args };

  const child = spawn(plan.command, plan.args, {
    cwd,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
    // POSIX: make the child a group leader so kill(-pid) reaches the tree.
    // Windows: detached has different semantics (own console). Do not use it there.
    detached: !isWin,
    windowsHide: true,
    windowsVerbatimArguments: (plan as any).windowsVerbatimArguments,
  });

  // Windows: assign to a job object here (see 3.2). Node has no API for it,
  // so this is the one place where a small native addon or a worker helper is justified.
  return child;
}
```

That comment is the honest bottom line for Node: **Job Objects need native code.** If you refuse a
native dependency, then your Windows tree kill is `taskkill /T /F` and you must accept its
"only while alive" limit. `execa`'s `killDescendants` makes that choice for you, which is another
reason to use it. If Job Object semantics are a requirement, use Rust (`process-wrap`) or Go
(`windows` package) for the supervisor.

---

## 19. Verification checklist for `freecode`

Run these before you trust the supervisor. Each one fails silently if you get it wrong.

**Windows, launching**
- [ ] `gemini` installed via npm, `spawn('gemini')` without `shell` throws `EINVAL`. Assert your
      resolver turns it into a working launch.
- [ ] A prompt containing `"` `&` `|` `%PATH%` `^` arrives byte-identical in the child. Test with a
      fake `.cmd` shim that echoes `%*` back.
- [ ] An agent whose path contains a space works.
- [ ] `PATHEXT` with a trailing `;` does not make the resolver pick a random file.

**Windows, killing**
- [ ] Agent spawns a grandchild that sleeps 600 s. Kill the agent. The grandchild is gone within 2 s.
- [ ] Same test, but kill 200 ms after the agent crashes on its own. Observe whether the grandchild
      leaks. This is where `taskkill` fails and a Job Object wins.
- [ ] Kill an agent while it writes to stdout. No hang, no `EPIPE` crash.

**POSIX, killing**
- [ ] `kill(-pid)` reaches a `sh -c` wrapper's child.
- [ ] A child that calls `setsid()` survives. Confirm you detect and report that rather than looping.
- [ ] Kill the supervisor with SIGKILL. Decide and test whether agents survive. Document it.

**Framing**
- [ ] 10 MB single-line message, delivered in 1 KB chunks, parsed once.
- [ ] Message split inside a 4-byte UTF-8 sequence.
- [ ] `\r\n` line endings.
- [ ] Banner line before the first JSON message.
- [ ] Two JSON objects in one chunk, and one object split across three chunks, at the same time.

**Backpressure**
- [ ] Agent writes 50 MB to stderr while writing nothing to stdout. Supervisor stays responsive.
- [ ] Agent writes 50 MB to stdout while you are "busy". It blocks, then resumes when you read. If it
      crashes, you are not reading.

**Timeouts**
- [ ] Agent that never answers `initialize`. Detected at `startupMs`, with stderr in the error.
- [ ] Agent that answers `initialize` then goes silent. Detected at `inactivityMs`, not `startupMs`.
- [ ] Agent that streams a spinner forever on stderr. Still detected (do not reset on stderr alone).

**Restart and quota**
- [ ] Agent that crashes 100% of the time stops after the per-turn budget, with a clear message.
- [ ] One quota-exhausted agent fails over to the next candidate in under 5 s, and the exhausted one is
      not retried in the same run.
- [ ] Killing the supervisor mid-run and restarting resumes or cleanly fails, without duplicating a
      patch.

**PTY (if you ship one)**
- [ ] Windows 10 1809 and Windows 11 24H2 both start an agent.
- [ ] Resize the terminal mid-run. No crash, no duplicate output.
- [ ] `close()` on a running child terminates within 2 s on 24H2 and behaves predictably on 21H2.

---

## 20. Sources

Vendor docs and specs (all fetched 2026-12-12):

- Node.js `child_process` (v26.15.0): https://nodejs.org/api/child_process.html
- Node.js `child_process.md` (v22.x source, `subprocess.kill` Windows note):
  https://github.com/nodejs/node/blob/v22.x/doc/api/child_process.md
- Node.js security release, CVE-2024-27980:
  https://nodejs.org/en/blog/vulnerability/april-2024-security-releases-2
- Rust security advisory, CVE-2024-24576: https://blog.rust-lang.org/2024/04/09/cve-2024-24576/
- Microsoft, Job Objects: https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects
- execa 10.2.1, `docs/termination.md`: https://github.com/sindresorhus/execa/blob/main/docs/termination.md
- execa `lib/terminate/kill-descendants.js`:
  https://github.com/sindresorhus/execa/blob/main/lib/terminate/kill-descendants.js
- Bun `Bun.spawn` and `Bun.Terminal` (ConPTY notes): https://bun.com/docs/runtime/child-process
- Deno `Deno.Command`: https://docs.deno.com/api/deno/~/Deno.Command
- tokio 1.54.2 `Command` (`kill_on_drop` zombie caveat, `process_group`, `creation_flags`):
  https://docs.rs/tokio/latest/tokio/process/struct.Command.html
- Go `os/exec` source (`Cancel`, `WaitDelay`, `ErrWaitDelay`):
  https://github.com/golang/go/blob/master/src/os/exec/exec.go
- Linux `MAX_ARG_STRLEN`: https://github.com/torvalds/linux/blob/master/include/uapi/linux/binfmts.h
- `process-wrap` 11.1.0: https://github.com/watchexec/process-wrap
- `command-group` 5 (superseded): https://github.com/watchexec/command-group
- `portable-pty` 0.9.0 (wezterm): https://github.com/wezterm/wezterm/tree/main/pty
- node-pty 1.1.0 README (Windows 1809+, winpty removed):
  https://github.com/microsoft/node-pty/blob/main/README.md
- ACP transports (v1 and v2): https://github.com/zed-industries/agent-client-protocol/blob/main/docs/protocol/v1/transports.mdx
  and `.../v2/transports.mdx`
- ACP changelog (1.23.0 quota added, 1.25.0 pools url):
  https://github.com/zed-industries/agent-client-protocol/blob/main/CHANGELOG.md
- ACP quotas RFD (the eleven-agent survey): https://github.com/zed-industries/agent-client-protocol/blob/main/docs/rfds/quotas-and-limits.mdx
- ACP v1 quota schema and error codes:
  `agent-client-protocol-schema/src/v1/quota.rs`, `.../v1/error.rs`
- Claude Code CLI reference: https://docs.claude.com/en/docs/claude-code/cli-reference
- Claude Code headless mode: https://code.claude.com/docs/en/headless
- Claude Code multiple accounts (`CLAUDE_CONFIG_DIR`):
  https://code.claude.com/docs/en/authentication#log-in-with-multiple-accounts
- Claude Code docs search endpoint (used to verify `CLAUDE_CONFIG_DIR` and the stream-json recipe):
  https://code.claude.com/docs/.well-known/search?q=...
- Gemini CLI headless: https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/headless.md
- Codex non-interactive mode: https://developers.openai.com/codex/noninteractive
- Codex TypeScript SDK (`exec.ts`, `exec --experimental-json`):
  https://github.com/openai/codex/tree/main/sdk/typescript
- GitHub Copilot CLI: https://docs.github.com/en/copilot/concepts/agents/about-copilot-cli
- Grok CLI / headless + ACP (served at the old Cursor CLI docs URL): https://cursor.com/docs/cli/headless
- Qwen Code CLI config: https://github.com/QwenLM/qwen-code/blob/main/packages/cli/src/config/config.ts

Orchestrator source read for this lane:

- Zed `crates/agent_servers/src/acp/{transport,runtime}.rs`,
  `crates/util/src/process.rs`
- T3 Code `packages/provider-core/src/server/{processGroup,failure}.ts`,
  `apps/server/src/diagnostics/ProcessResourceMonitor.ts`,
  `packages/provider-core/src/server/ProviderHost.ts`
- claude-squad `session/tmux/{tmux,tmux_unix,tmux_windows}.go`
- vibe-kanban `crates/executors/src/{executors/claude.rs,executors/mod.rs,command.rs}`,
  `crates/executors/Cargo.toml`
- opencode `packages/core/src/tool/plugin/subagent.ts`,
  `packages/core/src/session/execution/restart.ts`,
  `packages/cli/src/run/{run,noninteractive}.ts`,
  `packages/cli/src/commands/handlers/run.ts`
- acpx `src/acp/{ndjson-stream,client-process,process-descendants,agent-command}.ts`,
  `src/acp/client.ts`, `src/session/journal.ts`, `src/spawn-command-options.ts`,
  `src/cli/broken-pipe.ts`
- Toad `src/toad/acp/agent.py`, `src/toad/data/agents/*.toml`
- coder/xum `src/node/runtime/{agentCgroupEnrollment,LocalRuntime}.ts`
- cross-spawn `src/parse.js`, `src/util/{command,escape}.js`

---

## 21. Leads not chased

- `codex app-server` protocol in detail. It is the richest Codex surface (JSON schemas under
  `codex-rs/app-server-protocol/schema/`), and T3 Code already drives it. `UNVERIFIED`: the method
  list and lifecycle. Whoever owns the Codex lane should read it before deciding between
  `codex exec --json` and app-server.
- `PROC_THREAD_ATTRIBUTE_JOB_LIST` on modern Windows, as the race-free alternative to
  `CREATE_SUSPENDED`. The Microsoft attribute table did not render for me. Worth one hour with MSDN
  and a test on Windows 11 24H2.
- Conductor's internals (closed source). Only its observable behaviour is documented here.
- Sculptor (`imbue-ai/sculptor`). Repo located, spawn path not read.
- `cursor` vs `grok` binary naming on Windows and macOS. Verify against an installed binary.
- Windows named-pipe buffer sizes. My statements about pipe capacity are from the Node docs
  ("limited and platform-specific"), not from a measured Windows number.
- The exact Windows command-line length limit for `CreateProcess` (32767). Widely repeated, not
  verified here. Test it before you depend on it.
- ACP "streamable HTTP" transport RFD (`docs/rfds/streamable-http-websocket-transport`). Irrelevant
  for subprocess supervision, but relevant if `freecode` ever hosts agents remotely.
