# Putra Android Developer Portal

Website React + Vite untuk login, generate API key `pa_live_...`, dan validasi API key extension VS Code Putra Android.

## Run Lokal

```bash
npm install
npm run dev
```

Vite akan berjalan di:

```txt
http://localhost:5173
```

## Build

```bash
npm run build
```

Output ada di:

```txt
frontend/dist
```

## Deploy Firebase

Jalankan dari folder `frontend`:

```bash
cd frontend
firebase login
firebase use extensions-android-vscode
firebase deploy
```

Endpoint validasi extension:

```txt
https://extensions-android-vscode.web.app/validate-api-key
```

Request:

```json
{
  "apiKey": "pa_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

## Catatan Penting

- Aktifkan Firebase Auth Email/Password atau Google di Firebase Console.
- Deploy `firestore.rules` agar user bisa membuat API key.
- Setelah deploy, extension Putra Android memakai API key dari dashboard website ini.

