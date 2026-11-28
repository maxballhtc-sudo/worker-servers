# Worker server directory

Public bootstrap directory for the shared Worker Android/iOS application.
`servers.json` is the single source of consumer API addresses; no app source,
user data, passwords, invitation keys, SSH keys or GitHub tokens belong here.

The application anonymously reads:
https://raw.githubusercontent.com/maxballhtc-sudo/worker-servers/main/servers.json

Schema 1 uses an increasing positive `revision`, unique server `id` and public
HTTPS `origin`, account authentication and an existing `defaultServerId`.
The current default is the synthetic test environment, not a production system.

To change an address, edit `servers.json` and increment `revision`. Existing apps
refresh on startup or on connection retry. A changed origin signs the user out
before any request can carry their old session to the replacement server.
Only a previously verified selection cached for at most 24 hours may bridge a
transient GitHub outage. A malformed/missing catalog does not authorize fallback.

Last source update: 2026-11-28.
