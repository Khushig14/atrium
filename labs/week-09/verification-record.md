# Week 9 verification record

Your name: Khushi Ganatra
Date: 16/11/26
Atrium copy used for the before result: http://localhost:9090 (8/10/26)
Atrium copy used for the after result: http://localhost:9090 (19/11/26)

Fill this in as you work. Keep passwords and session cookies out of the record. If a check cannot be run, name the missing evidence instead of writing that it passed.

## 1. The claim I am checking

What must always be true about the directory search text and the database instruction?
The directory search text (q) must always be treated as data to search for, never as part of the SQL command. Whatever a user enters, it must not change the structure of the database query. The input should only be used as a value to match, not as an instruction for the database to execute.

## 2. Original evidence and change

- Account and starting data: alice.nolan (member, signed in); seed data — Alice Nolan (Operations), Bob Keane (Finance), Morgan Doyle (IT Services).
- Page or request: GET /directory — the Staff directory search.
- Exact original search text: Nolan'
- Expected result for an ordinary search: searching "Nolan" should return one row, the Alice Nolan row.
- Original status and result-table rows: Before the repair, the search returned `500 (SqliteError: near "'%'": syntax error)` and `0 rows`. This shows that the SQL query failed instead of returning the search results.
- Source file and lines changed in Week 8: In `src/handlers/directory.js`, I fixed the `searchDirectory` function by changing how it handles search terms. Instead of adding the user's input directly into the SQL query, I used placeholders (`?`) and passed the search term separately with `db.prepare(sql).all(pattern, pattern)`. This ensures the input is treated as data, not SQL code.
- How the change is meant to enforce the claim: The search term (q) is now passed separately, so the database treats it as data, not SQL code. The query itself stays the same, meaning user input cannot change how it runs. 

## 3. Original check repeated

- Same search text and account used? I tested the search using Nolan' while signed in as alice.nolan, matching the test used for the Week 8 before-repair result.
- Address or request: GET http://localhost:9090/directory?q=Nolan%27
- Expected result after repair: The search returned status 200 with 0 result rows. The apostrophe was treated as normal text, so no matches were found. Importantly, there was no 500 error.
- Actual status and result-table rows: The search returned status 200 with 0 rows. The page displayed Showing colleagues matching Nolan' and No colleagues found, confirming that the search handled the apostrophe correctly without causing an error.
- What changed from the original observation: Before the repair, this exact search caused a 500 error because it broke the SQL query. After the repair, it returns status 200 with no results. The apostrophe is now treated as normal search text, so the query runs correctly but finds no matches.

## 4. Targeted verification

Automated test file or repeatable manual procedure:

| Search text or empty search | Expected result-table rows or empty state | Actual result | Pass or fail |
|---|---|---|---|
| Original comparison input — `Nolan'` | 0 rows (empty state) | 200, 0 rows | pass |
| Name search — `Nolan` | Alice Nolan row only | 200, 1 row: Alice Nolan | pass |
| Department search — `Finance` | Bob Keane row only | 200, 1 row: Bob Keane | pass |
| No-match search — `zzzzz` | 0 rows (empty state) | 200, 0 rows | pass |

Could this check fail on the original handler? How do you know?
In the original handler, the search term was added directly to the SQL query. When I entered Nolan', it broke the query and returned a 500 error, as shown in my Week 8 results. My test expects status 200 with no colleague rows, so it fails on the original code but passes on the repaired version. It also checks which rows are returned, so it can catch incorrect results as well as errors.

## 5. Rescan

- Tool and command or scan settings: I ran Semgrep using npm run scan from the Atrium folder (~/dev/atrium). This uses the course's scan-rules ruleset to check the code for security issues.
- Was the directory reached as a signed-in user, if using ZAP? I used the local static code scan (npm run scan) instead of OWASP ZAP.
- Rule or alert, file or page, and result: The scan found two issues under the rule scan-rules.sql-built-by-joining-text: src/db/reset.js (INSERT_USER) and src/handlers/resources.js (RESOURCE_QUERY). It did not flag src/handlers/directory.js, confirming that our fix was recognised. The two remaining findings are false positives because they use fixed SQL queries with bound parameters.
- Before and after difference: The Week 3 saved scan and my Week 8 before-scan both flagged lines 8–11 in src/handlers/directory.js because the search term was added directly to the SQL query. After the repair, directory.js no longer appears in the scan results, showing that the issue has been fixed.
- What this tool result can and cannot establish: The scan confirms that the unsafe SQL code is no longer in directory.js. However, a clean scan does not prove the query is safe. The real proof is the updated code using ? placeholders, the runtime test (Nolan' returns 200 with 0 rows), and the automated test.

## 6. Ordinary behaviour and related path

- Empty search result: A GET /directory request without a search term returned status 200 and displayed all three colleagues: Alice Nolan, Bob Keane and Morgan Doyle.
- Name search result: Searching for Nolan returned status 200 with one matching result: Alice Nolan.
- Department search result: Searching for Finance returned status 200 with one matching result: Bob Keane.
- No-match result: Searching for zzzzz returned status 200 with 0 rows ("No colleagues found").
- `npm test` result, including failing test names if any: All 23 tests passed, with 0 failures. This includes the new test confirming that a search containing an apostrophe is treated as normal text, not SQL code.
- Related input or route chosen and why: I entered a search value (q) directly into the browser address bar instead of using the search form. I used a department name containing a space to confirm that the same handler works.
- Expected and actual result for that variation: The request returned status 200 with one result: Morgan Doyle (IT Services, Admin). This confirms that the search works with a department name containing a space, even when entered directly in the browser address bar.
- Code path it reached: The route GET /directory in src/routes/directory.js calls showDirectory after checking the user is logged in. The handler reads req.query.q and calls searchDirectory(db, q) in src/handlers/directory.js. This confirms that searches entered directly in the browser also use the repaired query.

## 7. Final judgement

Choose one: **Repaired for the checked property**.

Explain your answer using the original comparison, targeted check, rescan and ordinary search results:
The directory search now treats user input as data, not SQL code. The test input Nolan' went from a 500 error before the fix to status 200 with no results afterwards. All 23 automated tests pass, and the security scan no longer flags src/handlers/directory.js. Normal searches for names and departments also work correctly, including multi-word searches entered directly in the URL. These results confirm that the fix works in the running application.

State how far the answer reaches:
This only confirms that the directory search query is protected against SQL injection. It does not cover other routes or inputs, or the separate reflected XSS issue in the directory search summary discussed in Section 8.

## 8. Residual risk and limits

- One issue outside this repair: The directory page still displays the search term as raw HTML. When I searched for <h1>hi</h1>, it appeared as a large heading on the page instead of plain text. This shows a separate reflected XSS vulnerability. The SQL injection fix from Week 8 does not fix this issue.
- One check not run or uncertainty remaining: I confirmed that an apostrophe no longer breaks the query, but I did not test other SQL injection inputs, such as UNION, -- or boolean conditions. I also did not run the test against a separate copy of the original code to confirm that it fails.
- What another engineer should check next: Change <%- to <%= in the directory view to stop the search term from being treated as HTML. Then check the other routes and views for similar issues and confirm that the remaining scan warnings in reset.js and resources.js are false positives.