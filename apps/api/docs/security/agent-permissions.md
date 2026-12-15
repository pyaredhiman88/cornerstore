# Agent permissions

Coding agents work in this repository with the rules in `.claude/settings.json` (shared, committed).

## The three tiers
- **Allowed without asking:** reading source files, running the tests.
- **Asks every time:** editing files, any other command, web requests, commits and pushes.
- **Never:** reading `.env` and other secret files, pushing to main, resetting or dropping the database.

## What the settings don't do
- A deny rule covers the agent's own tools and the file commands it recognises. A script or an unusual command can still read a
  file, so secrets that matter never live on this laptop: production keys stay in the host's settings.
- Our local database account can drop tables. The wall that stops that is in production (lesson 18.4: the API's account can't).
- Main is protected on GitHub: nothing reaches it without a pull request.

## Habits
- Read every permission question. "Always allow" is a decision with a long tail.
- Work on a branch, and read the diff.
- No "skip all permissions" mode in a folder with secrets or push access.
- Check these settings when the tool updates: defaults change.
