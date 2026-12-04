# Week 12 remediation record

Your name: Khushi Ganatra
Date: 04/12/26
Atrium copy and earlier edits that affect this route: http://localhost:9090

Fill this in as you work. Keep passwords, session cookie values and full personal records out of the file. Record what you actually observed. If a check could not be run, say which result is missing.

## 1. Chosen route and rule

- Choice A, B or C: C
- Signed-in accounts used: Alice and Morgan
- Request method and path, or page and form: GET /api/admin/users. The matching page route is GET /admin/users.
- My security property, in one testable sentence: Only an administrator may list every account, so a signed-in staff member such as Alice who requests GET /api/admin/users should be refused with 403, while an administrator such as Morgan should receive the full list.
- What should still be allowed: Morgan, as an administrator, can still open /admin/users and call GET /api/admin/users and see the complete account table. Staff keep their own normal access, they are only blocked from the admin-only account list.

## 2. Before evidence

| Case | Account | Method and path or form action | Input or changed field | Status | Meaningful result |
|---|---|---|---|---|---|
| Ordinary or allowed | Morgan | GET /api/admin/users | None | 200 | Morgan received the full account list which is correct because he is an administrator. His /admin/users page also showed the Staff accounts table. |
| Case under investigation | Alice | GET /api/admin/users | None | 200 | Alice received the full account list as JSON (every id, username, department and role) even though she is only staff, which she should not be able to see. |

- Where I saw the result, such as page, Network response or API JSON: At /api/admin/users, the browser returned JSON containing every account. The same issue appeared in my-work/week-12-before.txt from check:access: "Alice lists every account: expected refused, got allowed, RED". The /admin/users page correctly blocked Alice, so the vulnerability was limited to the API route.
- If B, what Bob's biography showed before and after the controlled post: Not applicable, this record is Choice C.
- If B, how I restored the seeded data before editing source: Not applicable, this record is Choice C.
- Does this result match the rule? Explain: No. The rule is that only an administrator may list every account. Before the change, Alice received the full list from GET /api/admin/users with a 200, which breaks the rule, while Morgan receiving it is correct. The before evidence shows the rule being broken on the API route even though the matching page route was already protected.

## 3. Cause and repair plan

- Route file and line: src/routes/api.js, line 9.
- Where the relevant value or signed-in identity comes from: The signed-in user comes from the session, as req.currentUser, and that user carries a role of either member or admin. The route's guard is what decides whether that role is allowed through.
- Check that already exists: requireAuth on the API route, which only confirms that someone is signed in, whatever their role. The matching page route in src/routes/admin.js (line 8) already uses the stronger requireAdmin.
- Decision or output step that needs to change, with file and line: src/routes/api.js, line 9, the middleware guarding GET /api/admin/users. It uses requireAuth, so it never checks that the user is an administrator before calling staffAccountsJson.
- Why this step causes the observed result: requireAuth only checks whether a user is signed in, so Alice passes and staffAccountsJson returns every account. The API should require an administrator role instead. This is why the /admin/users page blocks Alice using requireAdmin, while the API route does not.
- Small change I plan to make: Change the guard on line 9 from requireAuth to requireAdmin, matching the page route in admin.js, so only administrators reach staffAccountsJson. requireAdmin is already imported on line 4, so nothing else needs to change.
- Assistant used, if any, and one claim I checked myself: Claude, to explain the difference between requireAuth and requireAdmin. I checked the claim myself by reading src/routes/api.js line 9 and src/routes/admin.js line 8, and by seeing that the API route returned the list to Alice while the page route refused her.

## 4. Source change

- File and line changed: src/routes/api.js, line 9.
- What I changed, in my own words: I changed the guard on the GET /api/admin/users route from requireAuth to requireAdmin. Before, the route only checked that the request came from someone signed in. Now it checks that the signed-in user is an administrator before the account list is returned.
- Why this enforces my security property: requireAdmin only lets administrators through, so a signed-in staff member like Alice is now stopped before staffAccountsJson runs, and only an administrator like Morgan reaches the list. This matches the page route in admin.js, which already used requireAdmin, so both routes now enforce the same rule.
- Did I restart Atrium after editing? Yes. I stopped Atrium and ran npm start again so the route change took effect, since the source is not hot-reloaded.
## 5. After evidence

Repeat the same inputs and accounts from section 2.

| Case | Account | Method and path or form action | Input or changed field | Status | Meaningful result |
|---|---|---|---|---|---|
| Ordinary or allowed | Morgan (administrator) | GET /api/admin/users | None | 200 | Morgan still received the full account list, so the administrator's access was not affected, and /admin/users still showed the Staff accounts table. |
| Original case repeated | Alice (staff) | GET /api/admin/users | None | 403 | Alice was refused with {"error":"Administrators only."} and received no account list, which is the intended behaviour. |

- Additional ordinary feature check for my choice: Morgan's administration page at /admin/users still loaded and showed the Staff accounts table, so the allowed feature still works end to end.
- Result of npm test, including failing test names if any: All 23 tests passed, no tests failed.
- If I ran ZAP: Context User, scan scope, one signed-in directory response and relevant alert result: Not applicable, I did not run a ZAP rescan for this repair.
- If I did not run a rescan: why direct checks are the relevant evidence here: This fix only changes access control on one route, so the key test is whether staff are blocked and administrators are allowed. The results confirmed this: Alice received 403 with "Administrators only.", while Morgan received 200. The npm test results also confirmed that existing functionality still worked. These tests directly check the fix, rather than relying on a general security scan.
- If B, how I restored the seeded data after checking: Not applicable, this record is Choice C.

## 6. Judgement and limits

Choose one: **Repaired for the stated property / Not repaired / Not yet settled**.

- What the before and after results establish: Before the fix, Alice received 200 and could view all accounts. After using requireAdmin, she received 403, while Morgan could still access the list. The check:access result changed from red to green, and all 23 tests passed.
- How far this claim reaches, including route and accounts: The fix only covers GET /api/admin/users, tested with staff member Alice and administrator Morgan. It confirms that Alice is blocked, Morgan is allowed, and the /admin/users page still works correctly.
- One related issue outside my change: The directory summary still renders the search text as raw HTML which is a separate cross-site scripting problem on a different route and was not touched by this repair.
- One check I could not make or uncertainty that remains: I only tested two accounts, Alice and Morgan, and only this one API route. I did not test every other staff account, other admin-only routes, other HTTP methods, or a request with a tampered session, so I cannot claim those from this evidence alone.
- What another engineer should check next: Whether every other admin-only API route carries the same requireAdmin guard rather than just requireAuth, and whether the directory summary XSS is addressed, so the same class of problem is not left open elsewhere.

## Optional focused test

- Test file and assertion: tests/functional/admin-api.test.js. The assertion is that a signed-in staff member (Alice) requesting GET /api/admin/users gets status 403. A second test asserts that an administrator (Morgan) gets 200 with a JSON array so the allowed case is covered too.
- Would it fail on the original route? Why? Yes. On the original route the guard was requireAuth, which lets any signed-in user through, so Alice received a 200 and the full account list. The assertion expects 403, so it would fail on the old route, which is exactly what makes it a useful regression test.
- Result after the repair: Both tests passed. The suite went from 23 to 25 tests, all passing, with no failures.