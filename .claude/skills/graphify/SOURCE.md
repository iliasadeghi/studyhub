# Graphify skill: source and pin

- Upstream: https://github.com/Graphify-Labs/graphify
- Tag: `v0.9.123`, commit `5d962d2da8a9d8f50d632aaa8686d63dcf2450ff`
- `SKILL.md` is upstream `graphify/skill-windows.md` (what `graphify install --platform windows` ships);
  `references/` is upstream `graphify/skills/windows/references/`.

Installed by hand, not with `graphify install`, so that no Claude Code hooks are added to
`.claude/settings.json` and no block is written into `CLAUDE.md`.

## Python CLI

The skill needs the `graphifyy` package (double y). It lives in a gitignored venv:

```powershell
py -3.14 -m venv .graphify-venv
.\.graphify-venv\Scripts\python.exe -m pip install "graphifyy[sql]==0.9.123"
```

Before running `/graphify`, put the venv first on PATH so the skill finds it and does not
try to `pip install` globally, and turn off the CLI's writes outside the project:

```powershell
$env:PATH = "$PWD\.graphify-venv\Scripts;$env:PATH"
$env:GRAPHIFY_NO_AUTO_REFRESH = '1'; $env:GRAPHIFY_QUERY_LOG_DISABLE = '1'; $env:GRAPHIFY_NO_TIPS = '1'
```

Scope is set by `.graphifyignore` at the repo root (only `src/` and `supabase/` are scanned).
Output goes to `graphify-out/`. Rebuild after code changes with `graphify update .`.
