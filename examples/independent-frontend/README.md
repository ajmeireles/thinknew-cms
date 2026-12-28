# Independent frontend demonstration

Milestone C bounded proof of concept. This example uses native Node HTTP and fetch, not a production frontend framework. No dependency installation, CMS credentials or database connection is required by this process.

With the existing local CMS running on port 3000, check that port 3300 is free and run from the repository root in a separate terminal:

```sh
node examples/independent-frontend/server.mjs
```

Open http://127.0.0.1:3300. The frontend lists up to 100 published page titles and slugs using the native REST API. Create a synthetic page in the existing admin, save as draft, refresh the independent frontend and verify absence. Publish and refresh to verify visibility. Stop only the example process with Ctrl-C when finished. Do not stop unrelated services or change the existing database.

The default backend URL is http://127.0.0.1:3000; THINKNEW_CONTENT_URL may override it for authorized local testing. The frontend binds to loopback only. No public deployment, full block rendering, pagination beyond 100, tenant isolation or production security is qualified by this example.

CI #30 passed all gates (23 integration, 16 E2E), including failure-path and edited-draft checks. PO local acceptance confirmed on 2026-12-28; see docs/VALIDATION.md. The broader architecture milestone remains active.
