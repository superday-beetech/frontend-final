# ACN Device & LAN Network Setup

This guide exposes the development server to trusted devices on the same LAN without disabling Vite host validation or browser security.

## 1. Local DNS

Prefer one stable hostname for all clients, for example `cakra.test`. Configure the router's local DNS so `cakra.test` resolves to the laptop/server LAN IP. Keep the same hostname in every phone browser; do not alternate between the IP address and hostname because session cookies and TLS certificates are host-specific.

Allow inbound TCP ports 443 (Apache/backend) and 5173 (Vite development server) on the host firewall only for the trusted private network.

## 2. Trusted local HTTPS certificate

Camera access requires a secure browser context. `localhost` is a special case only on the same device; opening an HTTP LAN IP from a phone is not secure.

On the development laptop, install mkcert and create a local CA/certificate:

```powershell
mkcert -install
New-Item -ItemType Directory -Force .certs
mkcert -key-file .certs/cakra.test-key.pem -cert-file .certs/cakra.test.pem cakra.test localhost 127.0.0.1 ::1
mkcert -CAROOT
```

Use the CA root certificate from the directory printed by `mkcert -CAROOT` to install/trust the CA on each test phone. Never copy the CA private key or the Vite TLS private key to phones or commit any certificate/private-key file to Git.

For the Apache backend vhost, configure a certificate whose SAN includes `cakra.test`. The backend base URL remains `https://cakra.test/`.

## 3. Vite LAN HTTPS

Create `.env.development.local` in the frontend repository (do not commit it):

```dotenv
VITE_DEV_HTTPS_KEY=.certs/cakra.test-key.pem
VITE_DEV_HTTPS_CERT=.certs/cakra.test.pem
VITE_DEV_ALLOWED_HOSTS=cakra.test
VITE_DEV_CORS_ORIGINS=https://cakra.test:5173
VITE_DEV_API_TARGET=https://cakra.test
```

Run:

```bash
npm run dev
```

Open `https://cakra.test:5173` from the laptop and phones. The browser should show a trusted certificate; camera permissions must be granted per browser/device. If you access through another hostname, add it to the certificate SAN, local DNS, `VITE_DEV_ALLOWED_HOSTS`, and `VITE_DEV_CORS_ORIGINS`. Do not use `allowedHosts: true` or wildcard CORS.

## 4. Production / Apache mode

For production-like testing, build the frontend and serve it through the existing Apache HTTPS vhost at `https://cakra.test/acn/`. This avoids a separate Vite origin and uses the backend session cookie on the same hostname.

## 5. Important boundaries

- A browser can report its own connection, browser APIs, permissions and heartbeat. It cannot enumerate every device on the LAN.
- Every phone/tablet/workstation must open ACN, sign in, and enroll itself. Admin approval is required before POS API requests are accepted from that terminal.
- USB/Bluetooth scanners in keyboard-wedge mode do not require a browser package. WebHID is not a universal fallback and is intentionally not assumed.
- The Device Management screen's camera test verifies secure context, permission and live camera stream. Full cross-browser barcode decoding requires the ZXing browser package; it is a separate dependency from the current ERP stack.
- IP addresses are diagnostic metadata, not device identity or authorization credentials.
