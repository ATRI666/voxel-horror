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
- Status: workaround. The graybox uses its own authored surface module and parameter schema. The same imported GLB and graybox then load together, and the browser renders the first game frame.
