# Agora Chat Backend

Node.js backend that combines app auth with Agora Chat user registration and token issuance. One call to `/auth/signup` or `/auth/signin` returns everything the Android client needs to log into Agora Chat.

## Backend endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/auth/signup` | — | Create user on Agora + local store, return JWT + Agora chat token |
| `POST` | `/auth/signin` | — | Verify local credentials, return JWT + fresh Agora chat token |
| `POST` | `/chat/refresh-token` | Bearer JWT | Issue a fresh Agora user token for the signed-in user |
| `GET` | `/chat/users/:username` | — | Look up a user on Agora (debug) |
| `GET` | `/chat/app-token` | — | Mint a server App Token (debug) |
| `GET` | `/health` | — | Health check |

Both `/auth/signup` and `/auth/signin` return the same shape:

```json
{
  "success": true,
  "user":      { "id": "...", "username": "...", "nickname": "..." },
  "authToken": "<app JWT>",
  "chat": {
    "appKey":   "41745152#200015744",
    "userId":   "testuser01",
    "userToken": "<agora user token>",
    "expiresInSeconds": 86400
  }
}
```

## Android client setup

### 1. Add the Agora Chat SDK

`app/build.gradle.kts`:

```kotlin
dependencies {
    implementation("io.agora.rtc:chat-sdk:1.3.+")
    implementation("com.squareup.retrofit2:retrofit:2.11.0")
    implementation("com.squareup.retrofit2:converter-gson:2.11.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")
}
```

`AndroidManifest.xml` — internet + application class:

```xml
<uses-permission android:name="android.permission.INTERNET" />

<application
    android:name=".ChatApp"
    ... >
</application>
```

### 2. Initialize ChatClient once, in the Application class

```kotlin
// ChatApp.kt
package com.example.app

import android.app.Application
import io.agora.chat.ChatClient
import io.agora.chat.ChatOptions

class ChatApp : Application() {
    override fun onCreate() {
        super.onCreate()

        val options = ChatOptions().apply {
            appKey = "41745152#200015744"   // same as AGORA_APP_KEY on the backend
            autoLogin = false
            requireAck = true
            requireDeliveryAck = true
            acceptInvitationAlways = false
        }

        // Must be called on the main thread
        ChatClient.getInstance().init(this, options)
        ChatClient.getInstance().setDebugMode(BuildConfig.DEBUG)
    }
}
```

### 3. Define the backend API with Retrofit

```kotlin
// BackendApi.kt
package com.example.app.net

import retrofit2.http.Body
import retrofit2.http.POST

data class SignupRequest(val username: String, val password: String, val nickname: String?)
data class SigninRequest(val username: String, val password: String)

data class ChatCredentials(
    val appKey: String,
    val userId: String,
    val userToken: String,
    val expiresInSeconds: Long,
)

data class AuthUser(val id: String, val username: String, val nickname: String)

data class AuthResponse(
    val success: Boolean,
    val user: AuthUser?,
    val authToken: String?,
    val chat: ChatCredentials?,
    val error: String?,
)

interface BackendApi {
    @POST("auth/signup")
    suspend fun signup(@Body body: SignupRequest): AuthResponse

    @POST("auth/signin")
    suspend fun signin(@Body body: SigninRequest): AuthResponse
}
```

```kotlin
// RetrofitProvider.kt
object RetrofitProvider {
    private const val BASE_URL = "http://10.0.2.2:3000/"   // emulator -> host machine

    val api: BackendApi by lazy {
        val log = HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BODY }
        val client = OkHttpClient.Builder().addInterceptor(log).build()
        Retrofit.Builder()
            .baseUrl(BASE_URL)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(BackendApi::class.java)
    }
}
```

> Use `http://10.0.2.2:3000/` on the Android emulator, your LAN IP (e.g. `http://192.168.1.20:3000/`) on a real device, or your deployed URL in production. For `http://` you'll also need `android:usesCleartextTraffic="true"` in the manifest during development.

### 4. Sign up or sign in, then log into Agora Chat

```kotlin
// AuthRepository.kt
class AuthRepository(private val api: BackendApi = RetrofitProvider.api) {

    suspend fun signUp(username: String, password: String, nickname: String? = null): AuthResponse =
        api.signup(SignupRequest(username, password, nickname))

    suspend fun signIn(username: String, password: String): AuthResponse =
        api.signin(SigninRequest(username, password))
}
```

```kotlin
// LoginViewModel.kt
class LoginViewModel(
    private val repo: AuthRepository = AuthRepository(),
) : ViewModel() {

    fun signIn(username: String, password: String) = viewModelScope.launch {
        runCatching { repo.signIn(username, password) }
            .onSuccess { resp ->
                val chat = resp.chat ?: return@onSuccess
                // Persist resp.authToken for future calls (DataStore / EncryptedSharedPreferences)
                loginToAgora(chat.userId, chat.userToken)
            }
            .onFailure { e -> Log.e("Login", "signin failed", e) }
    }

    private fun loginToAgora(userId: String, userToken: String) {
        ChatClient.getInstance().loginWithToken(userId, userToken, object : CallBack {
            override fun onSuccess() {
                Log.d("Agora", "Chat login OK")
            }
            override fun onError(code: Int, error: String?) {
                Log.e("Agora", "Chat login failed: $code $error")
            }
            override fun onProgress(progress: Int, status: String?) {}
        })
    }
}
```

### 5. Refresh the Agora user token before expiry

Agora fires `onTokenWillExpire()` / `onTokenExpired()` on the `ConnectionListener`. Hit the protected refresh endpoint with the app JWT and call `renewToken`:

```kotlin
ChatClient.getInstance().addConnectionListener(object : ConnectionListener {
    override fun onTokenExpired()   { refreshChatToken() }
    override fun onTokenWillExpire() { refreshChatToken() }
    override fun onConnected() {}
    override fun onDisconnected(errorCode: Int) {}
})

private fun refreshChatToken() = viewModelScope.launch {
    // GET /chat/refresh-token with Authorization: Bearer <authToken>
    val newToken = backend.refreshChatToken(authToken).chat!!.userToken
    ChatClient.getInstance().renewToken(newToken)
}
```

### 6. Sign out

```kotlin
ChatClient.getInstance().logout(true, object : CallBack {
    override fun onSuccess() { /* clear local auth state */ }
    override fun onError(code: Int, error: String?) {}
    override fun onProgress(p: Int, s: String?) {}
})
```

## Running the backend

```bash
npm install
cp .env.example .env   # fill in your Agora credentials + JWT_SECRET
npm start              # http://localhost:3000
```
