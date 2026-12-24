import { test } from "node:test";
import assert from "node:assert/strict";
import { allowedTarget } from "../server/proxy.mjs";

test("allows only listed https provider hosts", () => {
  assert.ok(allowedTarget("https://api.openai.com/v1/images/generations"));
  for (const bad of ["http://api.openai.com/", "https://169.254.169.254/", "https://localhost/", "https://api.openai.com.evil.example/", "https://api.openai.com:8443/", "https://user@api.openai.com/", "not a url"]) {
    assert.equal(allowedTarget(bad), null, bad);
  }
});
