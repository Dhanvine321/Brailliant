// Copy this file to secrets.h (same folder) and fill in your phone hotspot.
// secrets.h is gitignored, so the password never goes to GitHub.
#pragma once

#define WIFI_SSID     "YOUR_HOTSPOT_NAME"
#define WIFI_PASSWORD "YOUR_HOTSPOT_PASSWORD"

// Leave "" to broadcast to every device on the hotspot (no setup needed).
// If the tutor never sees the board, put the IP the tutor prints here, e.g. "172.20.10.3".
#define LAPTOP_IP     ""
