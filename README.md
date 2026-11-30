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

Open **API Access** in the app on the server computer to create and revoke API tokens and test requests. Tokens are shown only once and stored as SHA-256 hashes in `data/api_tokens.json`. Token management is restricted to local-machine requests.

Send a message with `POST /api/v1/messages/send` and an `Authorization: Bearer <token>` header. The WhatsApp account must be connected. Recipients can be international phone numbers with a country code or WhatsApp chat JIDs.

```bash
curl -X POST http://localhost:3000/api/v1/messages/send \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"to":"919876543210","messageType":"text","content":"Hello from the API"}'
```

Supported `messageType` values are `text`, `image`, `audio`, `video`, `document`, `location`, and `contact`. Media messages accept an `attachment` object with `fileName`, `mimeType`, and base64 `dataBase64` (a data URL is also accepted); the file limit is 14 MB. Location messages use `location.latitude` and `location.longitude`; contact messages use `contact.name` and `contact.phone`.
