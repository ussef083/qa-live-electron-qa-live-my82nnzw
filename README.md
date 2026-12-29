# QA Vault Desktop

Production-like Electron desktop vault with local auth/session handling, context-isolated preload bridge and notes API server.

## Security model

- contextIsolation and sandbox enabled, nodeIntegration disabled
- scrypt password hashes and HttpOnly session cookies
- IPC bridge exposed through a narrow preload allowlist
