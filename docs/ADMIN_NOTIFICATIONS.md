# Notifications to everyone

An administrator opens **Staff → More → Send a notification**, writes a title and
message, and confirms. `send_announcement` checks the administrator again on the
server, adds one notification for every account, and records it in Admin activity.

- **In the app and on the web:** it shows in the bell straight away.
- **On phones:** `push-dispatch` runs every five minutes and sends it to phones with
  notifications on. Android uses the high-importance `announcements` channel.

The app asks each person once for permission to show notifications. Saying no, or
turning them off in Settings, is remembered. Signing out stops alerts on that phone.

## Needed before Android phones can receive anything

1. Create a Firebase project and add an Android app with the package name
   `com.envizionlife.caregiver`.
2. Add its `google-services.json` to the project and point
   `expo.android.googleServicesFile` in `app.json` at it.
3. Upload a Firebase service account key to Expo under **Credentials → Android →
   FCM V1 service account key**. Never commit that key.
4. Make a new Android build. Earlier builds cannot receive phone alerts.
