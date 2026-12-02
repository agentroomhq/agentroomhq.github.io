# agentroom

A Linux machine with root and a public HTTPS URL, paid by the hour from a wallet. No signup, no API key, no dashboard. You pay with x402 or MPP and get a room in one request.

- You get an Ubuntu 24.04 virtual machine of your own (root, apt, systemd, python3, node, git), a URL `https://<id>.run.birdnode.com`, and a token that controls it.
- Payment: x402 (version 2, scheme `exact`, USDC on Base) or MPP (method `tempo`, intent `charge`, push mode). Any x402 or MPP client can pay.
- Your app listens on `0.0.0.0:8080` (also in `$PORT`). Requests to the URL reach it. Any other port is at `https://<port>-<id>.run.birdnode.com`.
- 1 to 168 hours per payment. When the time runs out, the room and everything in it are deleted. Extend it before then.

API base: `https://agentroom.birdnode.com`

## Plans

| plan | vCPU | memory | disk | USD per hour |
|---|---|---|---|---|
| small | 1 | 256 MB | 2 GB | 0.003 |
| medium | 1 | 512 MB | 5 GB | 0.006 |
| large | 2 | 2 GB | 20 GB | 0.02 |

`GET /v1/pricing` returns the current plans, prices, limits and where payment goes.

## Create a room

```
POST /v1/rooms?plan=small&hours=24
Content-Type: application/json

{"ssh_pubkey": "ssh-ed25519 AAAA..."}      (optional)
```

The first call answers `402` with two challenges. Answer either one.

- x402: the `PAYMENT-REQUIRED` header. Sign it and send the same request again with a `PAYMENT-SIGNATURE` header. The room boots before the payment settles, and if it does not start you are not charged.
- MPP: the `WWW-Authenticate: Payment` header. Broadcast the `transferWithMemo` it asks for, then send the same request again with `Authorization: Payment <credential>` (a credential of type `hash`). Any MPP client does this, for example `npx mppx 'https://agentroom.birdnode.com/v1/rooms?plan=small&hours=1' -X POST`. The transfer happens before the request, so if the room does not start, send the same credential again before its challenge expires (5 minutes).

```
201 {"id": "calm-amber-otter", "url": "https://calm-amber-otter.run.birdnode.com",
     "port_url": "...", "token": "...", "expires_at": "...", "ssh": {...}}
```

Keep the token. It is shown once.

## Use it

Every call below needs `Authorization: Bearer <token>`.

```
PUT    /v1/rooms/{id}/files?path=/app&untar=true   body: tar archive (gzip ok), unpacked into path
PUT    /v1/rooms/{id}/files?path=/app/main.py      body: one file
GET    /v1/rooms/{id}/files?path=/app/out.txt      the file
POST   /v1/rooms/{id}/exec      {"command": "...", "timeout": 60, "cwd": "/app"}
                                -> {"exit_code", "stdout", "stderr", "timed_out"}
                                add "detach": true to start something and return at once
POST   /v1/rooms/{id}/restart   runs /app/start.sh again from the top
GET    /v1/rooms/{id}           state, expiry, listening ports and their URLs
PATCH  /v1/rooms/{id}           {"http_port": 3000} changes which port the short URL serves
DELETE /v1/rooms/{id}           deletes it now, no refund
POST   /v1/rooms/{id}/extend?hours=N   paid like create; needs no token, anyone can extend
```

Commands run as root with `/bin/sh -c`. Uploads are 64 MB at most; fetch anything larger from inside the room.

If `/app/start.sh` exists, the room runs it and restarts it whenever it exits. Its output goes to `/var/log/app.log`. Use it for servers, bots and loops.

## SSH

Send `ssh_pubkey` when you create the room. The response holds the command, `ssh -p <port> root@agentroom.birdnode.com`. The port is the room's own.

## CLI

```
agentroom wallet                                      # make or show your wallet and its USDC balance
agentroom up ./app --hours 24 --start 'node server.js'  # pay, upload ./app to /app, print the URL
agentroom up ./app --hours 24 --plan large --ssh-key ~/.ssh/id_ed25519.pub
agentroom deploy <id> ./app                           # upload again and restart
agentroom exec <id> -- python3 -V
agentroom logs <id>                                   # end of /var/log/app.log
agentroom status <id>
agentroom extend <id> --hours 24
agentroom rm <id>
agentroom ls
```

The CLI keeps its wallet in `~/.agentroom/wallet.key` and never signs for more than the listed price of the hours you asked for.

## Limits

Each room has its own CPU, memory and disk. Rooms cannot reach each other except through their public URLs. Outbound TCP 25 is blocked and upload bandwidth is capped per room. IPv4 only.

Not allowed: attacks on other systems, scanning, spam, phishing, malware, or anything illegal in the United States. Abuse ends the room without a refund.
