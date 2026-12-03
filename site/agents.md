# spotflop

A Linux machine with root and a public HTTPS URL, paid by the hour from a wallet. No signup, no API key, no dashboard. You pay with x402 or MPP and get a VM in one request.

- You get an Ubuntu 24.04 virtual machine of your own (root, apt, systemd, python3, node, git), a URL `https://<id>.run.birdnode.com`, and a token that controls it.
- Payment: x402 (version 2, scheme `exact`, USDC on Base) or MPP (method `tempo`, intent `charge`, push mode). Any x402 or MPP client can pay.
- Your app listens on `0.0.0.0:8080` (also in `$PORT`). Requests to the URL reach it. Any other port is at `https://<port>-<id>.run.birdnode.com`.
- 1 to 168 hours per payment. When the time runs out, the VM and everything in it are deleted. Extend it before then.

API base: `https://spotflop.birdnode.com`

## Plans

| plan | vCPU | memory | disk | USD per hour |
|---|---|---|---|---|
| small | 1 | 256 MB | 2 GB | 0.003 |
| medium | 1 | 512 MB | 5 GB | 0.006 |
| large | 2 | 2 GB | 20 GB | 0.02 |

`GET /v1/pricing` returns the current plans, prices, limits and where payment goes.

## Create a VM

```
POST /v1/vms?plan=small&hours=24
Content-Type: application/json

{"ssh_pubkey": "ssh-ed25519 AAAA..."}      (optional)
```

The first call answers `402` with two challenges. Answer either one.

- x402: the `PAYMENT-REQUIRED` header. Sign it and send the same request again with a `PAYMENT-SIGNATURE` header. The VM boots before the payment settles, and if it does not start you are not charged.
- MPP: the `WWW-Authenticate: Payment` header. Broadcast the `transferWithMemo` it asks for, then send the same request again with `Authorization: Payment <credential>` (a credential of type `hash`). Any MPP client does this, for example `npx mppx 'https://spotflop.birdnode.com/v1/vms?plan=small&hours=1' -X POST`. The transfer happens before the request, so if the VM does not start, send the same credential again before its challenge expires (5 minutes).

```
201 {"id": "calm-amber-otter", "url": "https://calm-amber-otter.run.birdnode.com",
     "port_url": "...", "token": "...", "expires_at": "...", "ssh": {...}}
```

Keep the token. It is shown once.

## Use it

Every call below needs `Authorization: Bearer <token>`.

```
PUT    /v1/vms/{id}/files?path=/app&untar=true   body: tar archive (gzip ok), unpacked into path
PUT    /v1/vms/{id}/files?path=/app/main.py      body: one file
GET    /v1/vms/{id}/files?path=/app/out.txt      the file
POST   /v1/vms/{id}/exec          {"command": "...", "timeout": 60, "cwd": "/app"}
                                  -> {"exit_code", "stdout", "stderr", "timed_out"}
                                  add "detach": true to start something and return at once
POST   /v1/vms/{id}/restart-app   runs /app/start.sh again from the top
GET    /v1/vms/{id}               state, expiry, listening ports and their URLs
PATCH  /v1/vms/{id}               {"http_port": 3000} changes which port the short URL serves
DELETE /v1/vms/{id}               deletes it now, no refund
POST   /v1/vms/{id}/extend?hours=N   paid like create; needs no token, anyone can extend
```

## Prepaid credit

When `GET /v1/pricing` lists `credit`, one payment can buy a balance that later VMs and extensions are paid from, so a card pays its fixed fee once. Cards pay Stripe's fee out of the credit, about 2.9% + $0.30 (the exact fee is shown after), and Stripe's minimum charge is $0.50, so the smallest card top-up is $0.50 for about $0.19 of credit. Crypto top-ups are credited in full.

```
POST /v1/credit?usd=10     paid like create -> {"token": "cr_...", "paid_usd", "fee_usd", "credited_usd", "balance_usd", "payment"}
GET  /v1/credit            -> {"balance_usd", "paid_usd", "fee_usd", "credited_usd"}
```

Keep the `cr_` token. It is shown once and it is the only thing that holds the balance; there is no account. Send it as `Spotflop-Credit: <token>`: on `GET /v1/credit` to read the balance, on `POST /v1/credit` to add to it, and on create or extend, with no payment, to pay from it. A balance that is too small gets the usual `402` with the balance in `error`. Anyone may add to a credit, and it holds at most the `max_balance_usd` in pricing. If a card was charged but Stripe has not reported its fee within 10 seconds, the answer is `503`: send the same credential again before its challenge expires to finish. It is not charged or credited twice. If a VM paid from credit does not start, the credit gets the amount back.

Commands run as root with `/bin/sh -c`. Uploads are 64 MB at most; fetch anything larger from inside the VM.

If `/app/start.sh` exists, the VM runs it and restarts it whenever it exits. Its output goes to `/var/log/app.log`. Use it for servers, bots and loops.

## SSH

Send `ssh_pubkey` when you create the VM. The response holds the command, `ssh -p <port> root@spotflop.birdnode.com`. The port is the VM's own.

## CLI

```
spotflop wallet                                      # make or show your wallet and its USDC balance
spotflop up ./app --hours 24 --start 'node server.js'  # pay, upload ./app to /app, print the URL
spotflop up ./app --hours 24 --plan large --ssh-key ~/.ssh/id_ed25519.pub
spotflop deploy <id> ./app                           # upload again and restart
spotflop exec <id> -- python3 -V
spotflop logs <id>                                   # end of /var/log/app.log
spotflop status <id>
spotflop extend <id> --hours 24
spotflop rm <id>
spotflop ls
```

The CLI keeps its wallet in `~/.spotflop/wallet.key` and never signs for more than the listed price of the hours you asked for.

## Limits

Each VM has its own CPU, memory and disk. VMs cannot reach each other except through their public URLs. Outbound mail (TCP 25, 465, 587 and 2525) is blocked and upload bandwidth is capped per VM. IPv4 only.

Not allowed: attacks on other systems, scanning, spam, phishing, malware, or anything illegal in the United States. Abuse ends the VM without a refund.
