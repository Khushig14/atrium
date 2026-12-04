# Week 10 access control review

Your name: Khushi Ganatra
Date: 02/12/26

Keep the account, method, path, status and identifying response details together.
Do not copy passwords or a whole profile response into this record. If a result
surprises you, record what you actually saw before trying to explain it.

## 1. The rule for one profile

- Principal: a signed-in colleague
- Action: read a profile record via GET /api/profile/:id.
- Resource: the profile record identified by the :id in the path.
- Context that matters: whether the requested :id is the signed-in colleague's own account id.
- My rule, in one testable sentence: A signed-in colleague may read only their own profile record.

## 2. Profile requests before the change

| Signed-in account | Method and path | Status | Identifying response details |
|---|---|---|---|
| Alice, own record | GET /api/profile/17 | 200 | id 17, Alice Nolan |
| Alice, other record | GET /api/profile/18 | 200 | id 18, Bob Keane |
| Bob, own record | GET /api/profile/18 | 200 | id 18, Bob Keane |

What do these three results show about my rule?
The rule is not enforced. Signed in as Alice, I received Bob's full record just by changing the id to 18 not a refusal; so the server does not check whether the requested id is my own. The only check is that someone is signed. 

## 3. Route and decision point

- Route declaration, file and line: The route is set up in src/routes/api.js on line 8, where it reads apiRoutes.get("/api/profile/:id", requireAuth, profileJson). So the request first goes through requireAuth, which only checks that someone is signed in, and then it is handled by the profileJson function.
- Where the server gets the signed-in identity: The signed in identity comes from requireAuth in src/middleware/auth.js. This reads the logged in user from the session and attaches that colleague to the request as req.currentUser. Because it comes from the session, the person making the request cannot change it.
- Where the requested record ID comes from: The requested ID comes from req.params.id, which is the number in the URL path. This value is typed by whoever makes the request, so the caller is fully in control of it. It is read inside profileJson in src/handlers/api.js.
- Where the record is looked up: The record is looked up inside profileJson in src/handlers/api.js, on the line const person = db.prepare(PROFILE_QUERY).get(req.params.id). This takes the ID from the URL and fetches that colleague straight from the database.
- Where the rule is enforced, or where the check is missing: At first there was no check at all. The handler looked up whatever ID was in the path and returned it, without ever comparing it to the signed in user. The right place for the check is inside profileJson, just after the record is loaded and before res.json sends it back. That is also where my Week 10 repair now puts the ownership check.
- One sentence joining my code reading to my request evidence: Because profileJson fetches the record using the ID from the path and never compares it to the signed in user's own ID, my request as Alice for /api/profile/18 returned Bob's record with status 200, which shows the missing check in the code and the result I saw in the browser are the same problem.

## 4. The administrator operation

My rule for listing staff accounts:

| Signed-in account | Method and path | Status | Was account data returned? |
|---|---|---|---|
| Alice | GET /admin/users | 403 | The page refused her with "Administrators only." |
| Alice | GET /api/admin/users | 200 | The full staff list came back, all three accounts, including Morgan the administrator. |
| Morgan | GET /admin/users | 200 | The Staff accounts page loaded with its table. |
| Morgan | GET /api/admin/users | 200 | The full staff list came back. |

- Route lines that explain the difference: The page route is defined in src/routes/admin.js as adminRoutes.get("/admin/users", requireAdmin, showAdminUsers), so it runs requireAdmin and checks the admin role. The API route is defined in src/routes/api.js as apiRoutes.get("/api/admin/users", requireAuth, staffAccountsJson), so it runs only requireAuth and checks nothing more than that someone is signed in. Both routes serve the same staff list, but the page asks for an administrator while the API asks only for a signed in user, and that one difference in the guard is why Alice is refused by the page but served by the API.
- Why the navigation link does or does not settle this: It does not settle it. Hiding the administration link from a member only takes it out of the menu, but they can still type /api/admin/users straight into the address bar and the API will still answer them. The link only controls what the page shows, so the real decision has to be made on the server, on the route itself.

## 5. Profile repair

- File and lines changed: src/handlers/api.js, inside the profileJson function. I added an ownership check just after the record is loaded and before the response is sent. Line 16 - 18.
- How the server now makes the decision: After it loads the record for the requested id, the server compares that record's id with the signed in user's id, which it gets from req.currentUser. If the two match, it returns the profile with the same fields as before. If they do not match, it refuses the request with 403 and sends no profile. So the decision is made from the session identity, which the caller cannot change, and not from the id in the URL.
- Why this check is on the route I tested: The check sits inside profileJson, which is the handler for GET /api/profile/:id, the exact route whose request returned Bob's record in task two. I put it right after the database lookup, because that is the one place where both the signed in id and the requested id are available, so it is the natural point to decide whether the caller owns the record.

| Signed-in account | Method and path | Status after change | Relevant response |
|---|---|---|---|
| Alice, own record | GET /api/profile/17 | 200 | Details of her own record came back |
| Alice, other record | GET /api/profile/18 | 403 | Refused with "You can only view your own profile." |
| Bob, own record | GET /api/profile/18 | 200 | Details of his own record came back |
| No account | GET /api/profile/17 | 401 | Refused with "You need to sign in to use this part of Atrium." |

- Does Alice's /profile page still show her details? Yes. When Alice opens /profile, the page still loads her name, email and department, because it fetches her own id (17), and the new check allows a colleague to read their own record.
- Result of npm test: 23 tests passed, 0 failed
- Does the existing test suite cover the denied case? How do you know? The test suite does not check the denied case. It only tests the signed-in user's ID (17) and a missing ID (4242), not another real colleague's record. The missing record test still passes because the ownership check runs after the database lookup, so missing records return 404, while existing records belonging to someone else return 403.
- What can I now claim, and how far does that claim reach? I confirmed that GET /api/profile/:id follows the task one rule in my tests: users can access their own records, are refused access to other users' records, and unsigned requests are blocked. This only covers this route and the accounts tested locally. It does not cover the administrator API or profile save form (POST /profile), and the denied case was checked manually rather than with an automated test.

## Optional: the profile form

- Which value chooses the row that POST /profile changes? The issue is in the hidden userId field in the form. In src/handlers/profile.js, saveProfile runs UPDATE users SET email = ?, department = ?, bio = ? WHERE id = ? and uses body.userId to choose the record. This means the browser can decide which user's profile gets updated, because the server does not use the signed-in user's ID.
- A test using Alice and Bob, with a reversible biography change: Sign in as Alice, open /profile and change the hidden userId from 17 to 18 in the Elements panel. Enter Hacked by alice in the biography and save. Then sign in as Bob and check whether his biography changed. If it shows Alice's marker, the issue is confirmed. Run npm run reset to restore the original data.
- What I observed, if I ran it: When I tested it while signed in as Alice, Bob's profile was changed. His email and department were replaced with Alice's details, and his biography became "Hacked by alice". This happened because the server used the submitted userId (18) instead of the signed-in user's ID, allowing Alice to edit Bob's profile.
- Whether I reset the local data afterwards: Yes. After the test I ran npm run reset to restore the starting records, so Bob's real email, department and biography were put back before I carried on.
