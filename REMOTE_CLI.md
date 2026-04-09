# Remote CLI Usage Guide

The remote CLI allows you to control the JT/T 808 server from your Mac, connecting to a remote server.

## ⚠️ IMPORTANT: Configure Devices First!

**Before devices will automatically send location and media data, you MUST configure them using the `set-params` command:**

```bash
node src/cli-remote.js set-params
```

This enables:
- Automatic location uploads (every 30 seconds)
- Automatic media uploads (videos, images, audio)
- Location batch uploads
- Heartbeat intervals

**Without this configuration, devices will NOT automatically send data to the server.**

## Setup

The CLI connects to the server at `50.30.32.171:7611` (protocol) and `50.30.32.171:7612` (API) by default. You can override this with environment variables:

```bash
export JT808_SERVER_HOST=50.30.32.171
export JT808_SERVER_PORT=7611
export JT808_API_PORT=7612
```

## Automatic Device Discovery

The CLI automatically fetches device information from the server API when you start it or run `list-devices`. No manual registration needed!

```bash
node src/cli-remote.js
```

The CLI will automatically:
1. Connect to the server API
2. Fetch all connected devices
3. Auto-register UDP devices for command sending

## Usage

### Command Line Mode

```bash
# List devices (auto-fetches from server)
node src/cli-remote.js list-devices

# Query videos (all channels, last 1 day)
node src/cli-remote.js query-videos

# Query videos from specific channel, last 7 days
node src/cli-remote.js query-videos 1 7

# Query all media (videos only)
node src/cli-remote.js query-media 2

# Query location
node src/cli-remote.js query-location

# Request specific video upload
node src/cli-remote.js request-video 12345 1

# Delete media
node src/cli-remote.js delete-media 12345 12346
```

### Interactive Mode

```bash
node src/cli-remote.js
```

Then type commands interactively:
```
> list-devices
> query-videos
> query-location
> help
> exit
```

## Server API Endpoints

The server exposes HTTP API endpoints on port 7612:

- `GET /api/devices` - Get all connected devices
- `GET /api/device?phone=<phone>` - Get specific device info
- `GET /api/health` - Health check

Example:
```bash
curl http://50.30.32.171:7612/api/devices
```

## Commands

| Command | Description | Example |
|---------|-------------|---------|
| `list-devices` | List all devices (auto-fetches from server) | `list-devices` |
| `query-videos [channel] [days]` | Query videos | `query-videos 1 7` |
| `query-media [type] [channel] [days]` | Query all media | `query-media 2 1 7` |
| `request-video <mediaId> [channel]` | Request video upload | `request-video 12345 1` |
| `delete-media <id1> [id2] ...` | Delete media files | `delete-media 12345 12346` |
| `query-location` | Query device location | `query-location` |
| `set-params` | Configure device to auto-upload data | `set-params` |
| `register <phone> <address> <port>` | Manually register device (usually not needed) | `register 13800138000 192.168.1.100 7611` |
| `help` | Show help | `help` |

## Media Types

- `0` = Image
- `1` = Audio  
- `2` = Video
- `255` (0xFF) = All types

## Channel IDs

- `255` (0xFF) = All channels
- `1`, `2`, `3`, etc. = Specific channel

## Troubleshooting

### "Could not fetch devices from API" Error

1. **Check if server is running:**
   ```bash
   # On server
   pm2 status
   ```

2. **Check if API port is open:**
   ```bash
   # On server
   sudo ufw allow 7612/tcp
   sudo ufw status
   ```

3. **Check if API server is listening:**
   ```bash
   # On server
   lsof -i :7612
   # or
   netstat -an | grep 7612
   ```

4. **Check server logs:**
   ```bash
   # On server
   pm2 logs jtt808-server | grep API
   ```

You should see:
```
[API] HTTP API server listening on 0.0.0.0:7612
[API] Endpoints: http://0.0.0.0:7612/api/devices
```

### "Device not found" Error

Make sure devices are connected to the server. Check server logs:
```bash
# On server
pm2 logs jtt808-server | grep "Device registered"
```

### "Connection refused" Error

1. Verify server is running: `pm2 status`
2. Check firewall: `sudo ufw status`
3. Ensure port 7612 is open: `sudo ufw allow 7612/tcp`

### Commands Sent But No Response

- Commands are sent via UDP to devices
- Devices must be online and connected
- Check server logs to see if commands are being sent
- Check device logs to see if commands are received

## Environment Variables

```bash
# Set server host
export JT808_SERVER_HOST=50.30.32.171

# Set protocol port
export JT808_SERVER_PORT=7611

# Set API port
export JT808_API_PORT=7612

# Then run CLI
node src/cli-remote.js
```

## Example Workflow

```bash
# 1. Start CLI (auto-discovers devices)
node src/cli-remote.js

# 2. List devices (fetches from server)
> list-devices

# 3. IMPORTANT: Configure device to automatically upload data
> set-params
# This enables automatic location and media uploads

# 4. Query videos from last 7 days
> query-videos 255 7

# 5. Wait for device to respond, then view media list
> list-media

# 6. Query location
> query-location

# 7. Check server logs for responses
# (on server: pm2 logs jtt808-server)
```

## Server Parameter Setting (IMPORTANT!)

**Before devices will automatically send data, you must configure them using `set-params`:**

```bash
node src/cli-remote.js set-params
```

This command configures the device to:
- **Upload location every 30 seconds** - Automatic GPS location reports
- **Send heartbeat every 30 seconds** - Keep connection alive
- **Enable media upload** - Automatically upload videos/images when available
- **Enable location batch upload** - Upload multiple locations at once

**What this does:**
- Sets location upload interval to 30 seconds
- Sets heartbeat interval to 30 seconds  
- Enables automatic media upload
- Enables location batch upload

**After running `set-params`:**
- Device will automatically send location reports every 30 seconds
- Device will automatically upload media when available
- Server will receive and store all data automatically

**Note:** This is a one-time configuration. The device will remember these settings until changed.

## Manual Device Registration (if needed)

If automatic discovery doesn't work, you can manually register devices:

```bash
node src/cli-remote.js register <phone> <address> <port>
```

Get device info from server logs:
```bash
# On server
pm2 logs jtt808-server | grep "Device registered"
```

## Firewall Configuration

Make sure port 7612 (API) is open on the server:

```bash
sudo ufw allow 7612/tcp
sudo ufw reload
```

See `UFW_SETUP.md` for complete firewall setup.
