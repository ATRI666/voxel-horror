# Game Feedback

Record confirmed Engine, SDK, template, build, asset, runtime, or browser issues
encountered while developing this game. This file and the root `README.md` are
shipped unchanged in the Web ZIP. Keep credentials and private URLs out of it.

```markdown
### YYYY-MM-DD — Short issue title

- Scope: Engine | SDK | template | build | asset | runtime | browser
- Reproduction: exact command or smallest user-visible sequence
- Expected: what should happen
- Actual: what happened
- Evidence: log, screenshot, URL, or commit path
- Status: open | workaround | fixed | blocked
```

### 2026-12-02 — Standard and imported material specialization conflict

- Scope: ForgeAX 0.5.0 runtime and asset cooking
- Reproduction: Build Voxel Horror with graybox Standard materials and the imported Brother GLB in the same startup scene. Open the served production page.
- Expected: Both material sources load and the graybox plugin starts.
- Actual: `material-artifact-conflict` during `prepareSourcePrograms` prevents scene loading. The reported dimension is `param-schema`, with identical existing and incoming digests.
- Evidence: specialization key `sha256:ba096d6673752015651d5559d801bb4288061f49111e9da75f785476e155b908`.
- Status: workaround. The graybox uses its own authored surface module and parameter schema. The same imported GLB and graybox then load together, and the browser renders the first game frame. The conflict also recurred with stock Standard bedroom finishes in the opening scene. The bedroom now uses its own authored surface module.

### 2026-12-02 — Startup diagnostics omit the failing script after a preview rebuild

- Scope: ForgeAX 0.5.0 browser startup in the local preview iframe.
- Reproduction: Leave the game preview open, then trigger an in-place rebuild and reload of the same project.
- Expected: The preview loads the rebuilt game, or startup diagnostics identify the script that failed to load.
- Actual: On one automatic reload, the game displayed `ScriptResourceError: startup resource failed to load` after its automatic recovery. `detail.source` was blank for both the first failure and the retry. The cause of the resource failure is unconfirmed.
- Evidence: The same preview session and build loaded after a manual top-level refresh, with the game producing frames and all five preview startup checks passing.
- Status: workaround. Refreshing the preview page after the rebuild completed recovered the session.

### 2026-12-02 — GLB scene joint resolution picks a same-named mesh before the bone

- Scope: ForgeAX 0.5.0 GLB scene and skin runtime.
- Reproduction: Instantiate a skinned GLB with a mesh node and a joint both named `Head` in the same scene.
- Expected: The skin resolves the imported joint identity to the bone node.
- Actual: The runtime warns `same-name sibling` and chooses the first matching node inside the scene.
- Status: workaround. The game's Sister runtime copy names the mesh node `HeadMesh` and retains the original `Head` bone and skin data.

### 2026-12-03 — Live owner disconnects after backend ready during local ruin review

- ForgeAX 0.5.0, Windows, existing project and managed write sandbox.
- `dev start` and `dev look` waited during source compilation; after sources settled, dev.log reported ready=true for generation 12.
- Observed: `dev look` returned `live-unreachable`, cause `read ECONNRESET`; `dev start` returned `live-not-ready` with the same cause; next `dev status` returned `phase: stopped`.
- Root cause is unconfirmed. Retrying a fresh headless owner after the final build; this is not a rendering acceptance pass.

### 2026-12-03 — Local browser acceptance blocked by workspace loopback access

- Scope: ForgeAX 0.5.0 DevKit and project play in the managed Windows workspace.
- Production build, type check, project tests and static preview startup succeeded. The workspace cannot connect to its own HTTP listener. The minimal Node listen/connect check and the DevKit endpoint both report `EACCES`.
- `project play` timed out waiting for the Pack catalog before the first browser frame with `browser-capture-catalog-not-ready`. The static preview starts, but HTTP retrieval from this workspace fails with the same socket access restriction.
- Status: blocked in this workspace. This is an acceptance-environment failure and does not establish a game rendering failure.
