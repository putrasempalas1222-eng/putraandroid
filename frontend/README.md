# Putra Android Developer Portal

Portal resmi developer **Putra Android** untuk mengelola autentikasi dan pembuatan API Key yang digunakan pada VS Code Extension **Putra Android**.

## Fitur Utama
- **Premium Dark Mode UI**: Desain modern, bersih, dan responsif.
- **Firebase Auth**: Login/Register menggunakan Email & Password serta Google Sign-In.
- **API Key Generator**: Membuat key unik berformat `pa_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`.
- **Keamanan Tinggi**: Key lengkap hanya ditampilkan sekali saat pertama kali dibuat.
- **Extension Simulator**: Uji coba validasi API key langsung di browser dengan simulasi response JSON.

## Cara Install & Menjalankan Lokal

1. **Install Dependensi**
   ```bash
   npm install
   ```

2. **Jalankan Server Pengembangan**
   ```bash
   npm run dev
   ```

## Cara Deploy ke Firebase

1. **Login ke Firebase CLI**
   ```bash
   firebase login
   ```

2. **Inisialisasi Project (jika belum)**
   ```bash
   firebase use extensions-android-vscode
   ```

3. **Deploy Aturan Firestore, Cloud Functions, dan Hosting**
   ```bash
   firebase deploy
   ```

## Integrasi VS Code Extension

Extension VS Code dapat memanggil endpoint berikut untuk memvalidasi API key:

- **Endpoint**: `POST https://us-central1-extensions-android-vscode.cloudfunctions.net/validateApiKey` (atau custom domain Anda `/validate-api-key`)
- **Request Body**:
  ```json
  {
    "apiKey": "pa_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  }
  ```
- **Response (Valid)**:
  ```json
  {
    "valid": true,
    "uid": "user_uid",
    "email": "user@email.com",
    "status": "active"
  }
  ```
