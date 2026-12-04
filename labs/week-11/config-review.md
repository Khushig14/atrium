# Week 11 configuration review

Your name: Khushi Ganatra
Date: 04/12/26

Fill this in as you work. Keep the new session value, passwords and the whole cookie header out of this file. Record the cookie name and attributes only. If a check could not be run, say what prevented it.

## 1. Baseline session response

- Signed-in account: alice.nolan
- Request method and path: POST /login
- Response status and next page: 302 Found, which redirects on to /dashboard
- Cookie name, with value hidden: connect.sid (value hidden)
- HttpOnly present? No. The Set-Cookie header carries no HttpOnly, and typing document.cookie in the Console returned the connect.sid cookie, so a page script can read it.
- SameSite present? If so, what value? If so, what value? No. There is no SameSite attribute on the cookie.
- Secure present? No. The Set-Cookie header carries no Secure.
- Source file and line for the session value: src/config/session.js, line 5 
- Source file and lines for cookie settings: src/config/session.js, lines 11 to 14 
- Source file and line where the settings reach Express: src/app.js, line 35
- Do source and response agree? Explain any difference: Yes, both results match. The source code leaves all three cookie settings disabled, and the browser confirms this because the Set-Cookie header has no HttpOnly, SameSite or Secure flags. The document.cookie result also confirms that HttpOnly is off, as JavaScript can read the session cookie.

## 2. Failed request and risks

- Account and exact directory search text: Signed in as Alice. This was the failed-request check, not a directory search. The exact address requested was /api/profile/%E0%A4%A, where the last part is an incomplete percent-encoding rather than valid text.
- Request path and status: GET /api/profile/%E0%A4%A, status 500 
- Short description of response body, with no full stack: The page returned a plain-text error reading "Failed to decode param" followed by a URIError and a stack trace. The trace listed full file paths on the machine and the framework files it passed through, so it showed how the app is laid out rather than a short message.
- Error-handler file and line: src/middleware/errors.js, line 13 (res.status(500).type("text/plain").send(...), inside errorHandler which starts at line 10). This is the line that sends the error and its stack back to the visitor.

For each item, state a possible consequence. Say what you actually observed.

| Item | Possible consequence | What I observed locally |
|---|---|---|
| Session value | The signing key is written straight into the source, so anyone who can read the code knows it and could sign a forged session cookie and pose as another user. | The key sits in plain text in src/config/session.js at line 5, and check:session marks that line red. |
| Cookie settings | With HttpOnly off a page script can read the session cookie, with SameSite off the browser will send it on requests started by other sites, and with Secure off it can travel over plain HTTP. | Typing document.cookie in the Console returned the connect.sid cookie, which shows it is readable by a script, and the Set-Cookie header carried none of the three settings. |
| Error response | Sending the full error and stack to the visitor leaks file paths, the framework internals and the shape of the code, which helps an attacker learn how the app is built. | The malformed address returned a 500 with a URIError and a full stack trace showing real file paths on the machine, rather than a short message. |

- Assistant used, if any: Github copilot to work through what each check meant.
- One claim I checked against source or response:  I checked the claim that the session cookie has no HttpOnly by reading src/config/session.js line 12 and by running document.cookie in the browser.
- Was the claim right? false on line 12, and document.cookie returned the connect.sid cookie, so the cookie really is readable by a page script.

## 3. Session value repair

- File and lines changed: src/config/session.js, line 5 replaced with a block now at lines 5 to 9. 
- Environment variable name, without its value: ATRIUM_SESSION_SECRET
- How the application behaves if it is absent or too short: Atrium does not start. The guard throws an error and stops, so it never falls back to a key written into the code.
- Evidence for that behaviour, with no secret shown: In a terminal with the variable unset, npm start stopped at once and printed "Error: ATRIUM_SESSION_SECRET must be at least 32 characters." pointing at session.js line 7. No key was shown because there is none to show.
- Result of npm test when a local value is supplied: All 5 tests passed once a 64-character ATRIUM_SESSION_SECRET was set in the same terminal. (Before it was set, all 5 failed at load with the same guard message, which confirmed the guard works.)
- Result of a fresh Alice sign-in and GET /dashboard: Alice signed in normally and /dashboard loaded, showing her Operations profile, so ordinary sign-in still works with the key supplied from outside the code.
- What a source reader can see after the edit: Only the variable name, ATRIUM_SESSION_SECRET, and the rule that it must be at least 32 characters. The key itself is no longer in the source.
- What a real exposure would still require beyond this edit: The key must still be stored safely. It should stay out of version control, shell history and logs, use separate values for each environment, and be changed if leaked. Moving it out of the code is only the first step.

## 4. Cookie setting repair

- File and lines changed: src/config/session.js, line 16 - 17
- Which attributes I changed and why: I turned HttpOnly on so page scripts can no longer read the session cookie, and set SameSite to Lax so the browser will not send the cookie with most requests started by other sites. These cut the risk of the cookie being read by a script or carried along with a cross-site request.
- Which risk remains after the change: Secure is still off, so on plain HTTP the cookie could still travel unencrypted. That is left off on purpose for local HTTP, and would be turned on for an HTTPS deployment.

| Fresh POST /login response | Status | HttpOnly | SameSite | Secure | Did /dashboard load? |
|---|---|---|---|---|---|
| Before edit | 302 | No | No | No | Yes |
| After edit | 302 | Yes | Lax | No | Yes |

- Why my local HTTP setting differs from a public HTTPS deployment: Atrium uses local HTTP, so enabling Secure would stop the browser sending the cookie and break sign-in. In a real deployment, the site would use HTTPS and the Secure flag would be enabled to protect the cookie.

## 5. Cryptographic choices

| Situation | Hashing, encryption or signing? | Purpose | Value to protect |
|---|---|---|---|
| Store data to check a login password later |  Hashing | Keep a one-way fingerprint of the password so a later login can be checked against it, without ever storing the real password. | The password itself. The stored hash and its salt should also be guarded, but there is no key to undo a hash. |
| Send a confidential report across a network |  Encryption | Scramble the report so that only the intended recipient can turn it back into readable text, even if someone captures it in transit. | The decryption key the recipient uses to read it. |
| Check a token's issuer and whether it changed | Signing | Confirm the token was produced by the expected issuer and has not been altered since. The token does not need to be hidden to answer that. | The signing key the issuer uses. The token itself can be read by anyone. |
| Let users check a software package's origin | Signing | The publisher signs the package so any user can verify it really came from that publisher and was not tampered with. | The publisher's private signing key. |

- What part of a session protection design can be public? The parts that do not need to be hidden to stay safe. That includes which algorithm signs the session, the cookie name, the cookie settings, and the fact that the session identifier is signed at all. Someone can know all of this and still not be able to forge a session.
- What value must remain secret? The signing key, which in Atrium is the session secret. It is the one value that lets the server prove a session identifier is genuine, so anyone who has it could sign their own.
- Why would hiding the algorithm not repair an exposed key? Security depends on keeping the key secret, not hiding the algorithm. If the key leaks, anyone with it can create valid sessions. Hiding the algorithm only delays discovery. The real fix is to replace the exposed key with a new secret and keep it out of the code, as done in the session value repair.

## 6. Verification and limits

| Claim I want to make | Source or runtime evidence | What this evidence does not show |
|---|---|---|
| The signing value is outside source | src/config/session.js line 5 now reads the key from process.env.ATRIUM_SESSION_SECRET, with no key written in the file, and check:session shows "Where the session key comes from: the environment" green. | It does not show that the key is stored safely wherever it is actually kept, for example in shell history, an env file or a secret store. |
| Startup needs a supplied value | With the variable unset, npm start stopped at once with "ATRIUM_SESSION_SECRET must be at least 32 characters" pointing at session.js line 7, and check:session shows "Atrium started with no key: refuses to start" green. | It only shows that some value of at least 32 characters is required. It does not show that the value supplied is actually random or strong. |
| Ordinary sign-in still works | Alice signed in and /dashboard loaded showing her Operations profile, npm test reported all 5 passing, and check:session shows the sign-in line green. | It covers the signed-in paths that are tested. It does not show every user, role or unusual case. |
| The browser received the changed cookie attributes | The POST /login response carried Set-Cookie: connect.sid=...; Path=/; HttpOnly; SameSite=Lax, document.cookie returned an empty string, and check:session shows both cookie lines green. | It shows local HTTP behaviour only. It does not show how the cookie behaves over HTTPS with Secure turned on, or in other browsers. |

- Result of npm test: All 5 tests passed once ATRIUM_SESSION_SECRET was set in the same terminal. With no key set, all 5 failed at load with the guard message, which confirmed the guard works.
- What I would still need to check in a public deployment: A real deployment would need HTTPS so the Secure cookie flag can be enabled, a properly stored key that can be rotated if leaked, a separate key for each environment, and error pages that do not expose stack traces to visitors. These steps go beyond the local fixes made in this lab.

## Optional: error response

- Change made, if any: Yes. In src/middleware/errors.js, line 13 was replaced. The errorHandler no longer sends the error message and stack to the visitor. It now logs the full detail on the server with console.error and sends the visitor a short plain-text message, "Something went wrong.", instead.
- Result of malformed GET /directory?q=... after the change: I used the Task One address, GET /api/profile/%E0%A4%A, which is what actually triggers the error. After the change it returned a 500 with only the short message "Something went wrong." and no stack trace or file paths. check:session confirms this: the "A failed request shows" line expects "a short message" and now reads GREEN. (A malformed /directory?q= query does not throw, since Express handles a bad query string without failing, so the route-param address is the one that exercises the handler.)
- Result of ordinary GET /directory after the change: /directory loaded normally and showed the staff list, so the change did not break the normal page.
- Where diagnostic detail is kept and who may read it: The full error and stack are now written to the server's console log by console.error, so only someone with access to the server terminal can read them. The visitor only ever sees the short message.