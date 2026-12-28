# Healthy API copies restarted again and again under load

**Date:** 22 December 2026, practice cluster (Kubernetes, laptop). **Customers affected:** none (a load test), but in
production this would have dropped requests every few minutes during a sale.

## What happened

| Time (min) | |
|---|---|
| 0 | Load test starts: 400 pretend customers, climbing over four minutes. Autoscaler set to 2-10 copies. |
| about 5 | Kubernetes' health checks start getting 429 Too Many Requests. Readiness fails: copies are taken out of the service. |
| about 5-10 | Liveness fails three times in a row: Kubernetes restarts the copies. 4 to 7 restarts each; one in CrashLoopBackOff. |
| 6 | The autoscaler can't read CPU from copies that aren't ready, and stops at 3. |

## Why

Every health check comes from the same address (the node, 10.244.0.1). Our general rate limit, 300 requests per address
per 15 minutes, counted them like a customer. A check every 5 s (readiness) plus every 10 s (liveness) passes 300 in about
five minutes. From then on the checks were refused, and Kubernetes did exactly what it's built to do with a copy that
fails them.

The health routes sat after the rate limit since the deployment section. With Docker Compose (one check every 10 s) it
took longer than our tests ever ran to reach the limit, so nothing showed it.

## What we changed

- The health routes are answered before the rate limit and the request log (`apps/api/src/app.js`).
- A test checks that order: `test/probes.test.js`.
- The same load afterwards: 2 -> 8 copies, 436,548 requests, none failed, no restarts.

## What we learned

A health check should depend on nothing it doesn't need. Anything that runs before it (limits, logging, sign-in checks)
can make a healthy copy look sick.
