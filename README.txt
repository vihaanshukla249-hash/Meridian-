Meridian Siri Connect — public static files only

Host index.html, app.js, style.css, manifest.webmanifest, sw.js and the three PNG
icons (and .nojekyll if available) together at the root of a NEW GitHub Pages
repository. Do not use your Chronicle or APEX repo. Use HTTPS.

Open the published site in Safari on your iPhone, then Share > Add to Home Screen.
Open the installed Siri Connect app. Paste the PUBLIC pairing key generated in
Meridian's Mac Connections tab and tap Enable notifications.

Share the private pairing file directly to your own Mac, e.g. AirDrop, and import
in Meridian. DO NOT upload pairing JSON to this public repository or send it in
chat. Never copy the Mac private VAPID key. The public site's code has no private
data and receives no commands. It stores the latest received status locally.

Remove pairing from the Mac and unsubscribe on iPhone to stop further delivery.
