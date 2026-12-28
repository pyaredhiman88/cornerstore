# Review checklist

Small pull requests, one purpose each. Read in this order.

## 1. What is it for?
- Does the description say what changed, why, and how to try it?
- Is everything in the diff part of that one purpose?

## 2. Does it work?
- Did I run it? Reading isn't running.
- What happens with nothing: an empty cart, an empty field, a new customer?
- What happens at the edges: exactly fifty dollars, the last one in stock, a very long name?
- What happens when something fails: the request, the database, the payment?

## 3. Is it safe?
- Routes, sign in or money: apps/api/docs/security/checklist.md, every line.
- Does it log anything private?
- Does a response send more than the screen uses?
- A new package: why, and did someone look at it?
- New personal data, or a new outside company that receives some? Then docs/data-map.md changes in this same pull request.

## 4. Will the next person understand it?
- Are the names honest? Does getOrder only get an order?
- Is anything repeated that already exists?
- Is there a number or a string typed in place that needs a name?
- Any leftovers: console logs, commented-out code, to do notes with no issue?
- Does every comment say why, not what?

## 5. Is it tested?
- A test for the new behaviour, and one for each new refusal?
- Did an existing test change? If an assertion got weaker, why?
- Do the tests, the lint and the type check all pass?

## Architecture: for every new box
- What number says we need this? Requests a second, the size of a table, a count of teams.
- What is the simplest thing that would work for the next year?
- How many teams are there? Services follow teams.
- What does it take away? A transaction, a simple backup, one place to look?
- Who gets up at three in the morning when it breaks?
- What happens if we don't add it, and how would we find out in time?
- Can we add it later, without a rewrite? Then later is the right time.
