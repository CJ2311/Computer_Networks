#pragma once
// Copy to scanner_config.local.h (Git-ignored). Never commit real credentials.
<<<<<<< HEAD
//
// 1. Register the scanner in the dashboard: Scanners -> Register scanner.
// 2. The dashboard shows SCANNER_UUID and SCANNER_DEVICE_SECRET ONCE. Paste them below.
// 3. Upload the sketch. No capture session is needed; the scanner works continuously.
=======
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
static const char WIFI_SSID[] = "REPLACE_WITH_WIFI_SSID";
static const char WIFI_PASSWORD[] = "REPLACE_WITH_WIFI_PASSWORD";
// Laptop RFC1918 LAN IPv4; no trailing slash or path. Never localhost.
static const char FASTAPI_BASE_URL[] = "http://192.168.1.100:8000";
static const char SCANNER_UUID[] = "REPLACE_WITH_PROVISIONED_SCANNER_UUID";
static const char SCANNER_DEVICE_SECRET[] = "REPLACE_WITH_PROVISIONED_DEVICE_SECRET";
<<<<<<< HEAD
=======
static const char CAPTURE_SESSION_UUID[] = "REPLACE_WITH_ACTIVE_CAPTURE_SESSION_UUID";
>>>>>>> 39507242e1bab4a996e0d62bb668bcc581d6dd10
// HTTP exposes device credentials to network observers. Explicit demo opt-in.
static const bool ALLOW_TRUSTED_LAN_HTTP = false;
