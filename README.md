<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/7b641fb5-c3d0-4cf2-84cd-93cef0a23b59

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the integrated frontend and backend:
   `npm run dev`

## WhatsApp message API

Open **API Access** in the app on the server computer to create and revoke API tokens and test requests. Tokens are shown only once and stored as SHA-256 hashes in `data/api_tokens.json`. Token management is restricted to local-machine requests. Each newly created token is assigned a stable `ownerId`; the owner has an isolated WhatsApp connection, credentials, and data store. Create another token for the same owner by passing its `ownerId` to the local token-creation endpoint.

Use the token to link and manage that owner's WhatsApp session. The `ownerId` returned when creating a token is the tenant ID. Send it as `X-Tenant-ID` alongside `Authorization: Bearer <token>`; the server verifies that the tenant ID matches the token owner. Older clients may omit the tenant header because the bearer token still determines the owner.

```bash
# Get the owner's current session status and QR code
curl http://localhost:3000/api/v1/status \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "X-Tenant-ID: YOUR_TENANT_ID"
curl http://localhost:3000/api/v1/auth/qr \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "X-Tenant-ID: YOUR_TENANT_ID"

# Stream live QR and connection updates while pairing (Server-Sent Events)
curl -N http://localhost:3000/api/v1/auth/qr/stream \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "X-Tenant-ID: YOUR_TENANT_ID"

# Request a pairing code instead of scanning a QR code
curl -X POST http://localhost:3000/api/v1/auth/pairing-code \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "X-Tenant-ID: YOUR_TENANT_ID" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"919876543210"}'
```

The session is started when a token is created and restored on server startup. Owner data and Baileys authentication files are stored under a per-owner directory in `data/sessions/`; protect that directory as sensitive account data. Tokens that existed before this feature keep using the previous local WhatsApp session for compatibility. Create new tokens for newly isolated users. This implementation is for one backend instance; multiple server instances and encrypted credential storage are not supported yet.

The versioned API also supports `/api/v1/auth/disconnect`, `/api/v1/sync/start`, `/api/v1/conversations`, `/api/v1/conversations/:id/messages`, and `/api/v1/avatar/:jid`. Legacy unversioned app endpoints remain available only to requests from the server machine; use the authenticated versioned API for remote users.

Send a message with `POST /api/v1/messages/send` and an `Authorization: Bearer <token>` header. The WhatsApp account must be connected. Recipients can be international phone numbers with a country code or WhatsApp chat JIDs.

```bash
curl -X POST http://localhost:3000/api/v1/messages/send \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "X-Tenant-ID: YOUR_TENANT_ID" \
  -H "Content-Type: application/json" \
  -d '{"to":"919876543210","messageType":"text","content":"Hello from the API"}'
```

Supported `messageType` values are `text`, `image`, `audio`, `video`, `document`, `location`, and `contact`. Media messages accept an `attachment` object with `fileName`, `mimeType`, and base64 `dataBase64` (a data URL is also accepted); the file limit is 14 MB. Location messages use `location.latitude` and `location.longitude`; contact messages use `contact.name` and `contact.phone`.
