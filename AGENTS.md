# Agents

Instructions for any AI agent working on Tower (Claude, Codex, Copilot, Cursor
and the rest). The project's rules, commands and conventions are in
[`CLAUDE.md`](CLAUDE.md): read it first, whatever agent you are. This file
adds the project's skills.

## Skills

Each skill is a short procedure for a job that comes up again and again, in
`.claude/skills/<name>/SKILL.md` (the Agent Skills layout Claude Code reads by
itself). Another agent can read the file and follow it the same way: open the
one whose line below fits the job before starting it.

- [`tower-validate-merge-deploy`](.claude/skills/tower-validate-merge-deploy/SKILL.md):
  when a PR is finished: validate it, merge to main, check the deploy and the
  live site, then report honestly to the owner.
- [`tower-design-mockups`](.claude/skills/tower-design-mockups/SKILL.md):
  when the owner asks for a UI or feature redesign: build 2-5 distinct
  mockups from the real game, shown on desktop and phone, before building.
- [`tower-balance-check`](.claude/skills/tower-balance-check/SKILL.md):
  for any balance, pacing or number change: simulate progression before and
  after, compare against main, and report measured effects.
- [`tower-ui-sweep`](.claude/skills/tower-ui-sweep/SKILL.md): when checking
  the UI for visual bugs across window sizes, or after a UI change: sweep
  every screen at many sizes and stages, fix, recheck.
- [`tower-playtest-loop`](.claude/skills/tower-playtest-loop/SKILL.md): when
  the owner asks for a playtest of the game or a part of it: simulated
  player profiles play, experts triage, devs fix, replay until feedback is
  mostly positive.
- [`tower-stage-saves`](.claude/skills/tower-stage-saves/SKILL.md): when work
  needs a save at a specific game stage (late towers, Blood Moon, ending):
  make or reuse bot-played saves instead of adding debug skips.

## Paths the skills name

- `/mnt/project-files/...` is the project's shared folder (tooling, saves,
  harnesses, screenshots, reports). It is reachable only from the owner's
  Claude cloud sessions in the project, not from a local checkout or another
  agent. Without it, rebuild what a step needs from the repository (the
  scripts in `scripts/`, saves made by the bot) or skip the step and say so.
- Memory notes the skills mention (`retune.md`, `slowdown.md` and the like)
  are the project's memory in those same sessions, not files in the
  repository.
- Words like "the owner" mean the repository's owner, and "the coordinator"
  the project's Claude session that hands out work.
