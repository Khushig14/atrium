import test from "node:test";
import assert from "node:assert/strict";
import { freshApp, signIn, ALICE, MORGAN } from "../helpers/app.js";

// The account list at /api/admin/users is for administrators only.

test("the account list refuses a signed-in staff member", async () => {
  const { app } = freshApp();
  const agent = await signIn(app, ALICE.username, ALICE.password);
  const res = await agent.get("/api/admin/users");
  assert.equal(res.status, 403);
});

test("the account list is served to an administrator", async () => {
  const { app } = freshApp();
  const agent = await signIn(app, MORGAN.username, MORGAN.password);
  const res = await agent.get("/api/admin/users");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /application\/json/);
  assert.ok(Array.isArray(res.body));
});