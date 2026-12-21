# Checkout failure: unchanged preview rejected

The first hosted PostgreSQL smoke run failed at final placement on commit `79344a5`. The service returned `CART_CHANGED` although the seeded D2114 line and total had not changed. The run had already migrated the database, seeded twice, checked 120 restaurants and 3,000 dishes, denied a closed restaurant, added D2114, and issued a ₹272 preview.

The second run, commit `2180b79`, recorded the safe domain response: `{"status":400,"code":"CART_CHANGED","message":"Order facts changed. Preview again."}`. The failing assertion was `scripts/smoke.mjs:57`.

Root cause: placement compared a freshly built JavaScript object with a snapshot loaded from PostgreSQL `jsonb` using raw `JSON.stringify`. `jsonb` may reorder object keys. Key order is not part of the purchase facts, so this comparison rejected a valid approval.

Correction: `snapshotFingerprint` canonicalizes object keys recursively before hashing. Array order, dish ID, quantity, price, total, ETA and blockers remain bound. `apps/server/test/snapshot.test.mjs` proves key order has no effect and an equal-name, equal-price swap from D0601 to D0604 changes the fingerprint.

Local regression: 2/2 snapshot tests passed. Hosted workflow run `50880045360` on commit `5eddfc1` passed the complete PostgreSQL smoke after the fix, including placement, replay denial and cross-user order denial. The corrected checkout path is verified for that flow.
