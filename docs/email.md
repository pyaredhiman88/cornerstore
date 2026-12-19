# Email that arrives

The store hands every email to an email service over SMTP (`SMTP_URL`). On a laptop that's Mailpit: an inbox that keeps
everything and sends nothing on (`brew install mailpit`, then `mailpit`, then open http://127.0.0.1:8025).
Every email we send, or try to, is a row in the `emails` table (kind, to, status), so support can answer "did my email arrive?".

## Before real customers: a domain you own, and three DNS records

The values below use `cornerstore.example`, a name that can't exist. Copy the real values from your email service's set-up
page, never retype them. We send from a subdomain, `mail.cornerstore.example`, so a bad sending reputation stays off the main domain.

| Record | Name | Value (its shape) | What it proves |
| --- | --- | --- | --- |
| SPF | `mail.cornerstore.example` TXT | `v=spf1 include:<your email service> -all` | which servers may send for us |
| DKIM | `<selector>._domainkey.mail.cornerstore.example` TXT (or CNAME) | `v=DKIM1; k=rsa; p=<public key>` | each message is signed by us |
| DMARC | `_dmarc.mail.cornerstore.example` TXT | `v=DMARC1; p=none; rua=mailto:<reports address>` | what to do when the other two fail, and where reports go |

- One SPF record per name. A second service is added to the same record (another `include:`), never as a second record.
- DMARC starts at `p=none` (watch the reports), then `p=quarantine`, then `p=reject` once everything that's really ours passes.
- Check them with `dig +short TXT <name>`. A real message's headers then show `spf=pass`, `dkim=pass`, `dmarc=pass`.

## Habits
Send what people expect; marketing from another address, with a working unsubscribe; a from address people can reply to;
stop sending to addresses that bounce (the email service's webhook tells us); plain subjects ("Your Cornerstore order 12").
