# Incident plan

Cornerstore, 2026-12-14. Read this on a calm day. On the bad day, follow it.

## Who to call

- First: (your name, your phone)
- Someone who knows this work: (a name and a number)
- The payment company, if payments could be involved: Stripe's support, from the dashboard

## The six steps

1. **Take it seriously, and start writing.** Open a document. The time, what you know. Every action from now on, with a time.
2. **Contain.** Only close doors; the cleaning up comes later.
   - Accounts taken over: change `JWT_SECRET`. Every session is signed with it, so everybody is signed out.
   - A secret may have leaked: rotate it (`.env.example` lists every one by name; each is set in the host's settings).
   - An admin account involved: disable it.
   - Don't know how they're getting in: close the shop. (Write here which button, on which account.)
3. **Keep the evidence.** Save the logs, copy the database, note the version of the code that's running. Then clean up.
4. **Find out what happened.** How they got in, what they could reach, what they read or changed, since when: the security log
   (`"security"` lines) and the `audit_log` table. Close the door with a fix and a test. Look for anything left behind: an admin
   account nobody made, a changed email, an extra webhook address, an unknown key on the host.
5. **Tell people.** The customers affected, plainly: what happened, what information, what we've done, what they should do. The
   regulator, if the law requires it (in Europe, generally within 72 hours of finding out; find out which rules apply before the
   day). The payment company, if payments could be involved.
6. **Learn.** A week later, a write-up without blame: the timeline, how they got in, why our checks missed it, what we changed. Then
   a new line in `checklist.md`, a new test, a new row in `threat-model.md`.

## Ready beforehand

- Backups, and one restore tried (Section 20).
- Logs kept where an attacker can't delete them.
- The list of secrets and where each one is set.
- Two-step sign-in on GitHub, the host, the domain, the payment dashboard and email.
