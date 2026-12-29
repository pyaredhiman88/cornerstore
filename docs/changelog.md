# Changelog

What changed in the course and in this repository, newest first. A lesson's entry has three parts: the date, the lesson, and what changed and why.

## January 2027: first edition

No lesson has been replaced yet.

## Find the code for a section

A tag is a saved version of the store. Each one below is the store as that section left it.

| Tag | The store at the end of |
|---|---|
| `section-08` | Modern JavaScript, before the section's exercise. It's also where Section 9 begins |
| `section-09` | Git and GitHub |
| `section-20` | Deployment, with the first of Section 21's pipeline files already in place |
| `section-21` | CI/CD |
| `section-22` | A day as an AI-native developer |
| `section-23` | Final release. The same version as `v1.0.0` |
| `section-23b` | Running a real shop |
| `section-24` | Scaling, part 1 |

To look at one:

```
git switch --detach section-24
```

To come back: `git switch main`.

Sections 10 to 19 were built before this repository followed the store step by step, so they have no tag. Their code is in the starter and solution downloads in the course. Sections 25 to 28 get their tags when their pull requests are merged.
