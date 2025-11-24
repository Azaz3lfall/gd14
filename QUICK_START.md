# Quick Start: Sending Commands to Devices

## How to List Videos from a Device

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();

// After device connects, query videos
const devicePhone = '13800138000';

// Query all videos (last 24 hours)
server.queryVideos(devicePhone);

// Query videos from specific channel
server.queryVideos(devicePhone, 1); // Channel 1

// Query videos from specific time range
const endTime = new Date();
const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000); // Last 7 days
server.queryVideos(devicePhone, 0xFF, startTime, endTime);
```

**What happens:**
1. Server sends query command (0x8801) to device
2. Device responds with list of videos (0x0801)
3. Device automatically uploads each video (0x9101)
4. Videos are saved to `media/` directory

## How to Request Specific Video Upload

```javascript
// Request video with media ID 12345 from channel 1
server.requestVideoUpload(devicePhone, 12345, 1);
```

**What happens:**
1. Server sends media query for recent videos
2. Device responds with video list
3. Device uploads the requested video if found
4. Video is saved to `media/{phone}_{mediaId}.mp4`

## Complete Working Example

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();

console.log('Server started. Waiting for devices...');

// Wait for device to register
setTimeout(() => {
  const devices = server.getRegisteredDevices();
  
  if (devices.length === 0) {
    console.log('No devices connected. Start client with: npm run client');
    return;
  }
  
  const devicePhone = devices[0];
  console.log(`\nDevice connected: ${devicePhone}\n`);
  
  // 1. List all videos
  console.log('1. Querying all videos...');
  server.queryVideos(devicePhone);
  
  // 2. Request specific video
  setTimeout(() => {
    console.log('\n2. Requesting video upload (media ID: 12345)...');
    server.requestVideoUpload(devicePhone, 12345, 1);
  }, 2000);
  
}, 3000);
```

## Run the Example

1. **Terminal 1 - Start Server:**
   ```bash
   npm start
   ```

2. **Terminal 2 - Start Client (Device):**
   ```bash
   npm run client
   ```

3. **Terminal 3 - Send Commands:**
   ```bash
   node examples/send-commands.js
   ```

## API Reference

### `server.queryVideos(phone, channelId, startTime, endTime)`
Query videos from device.

### `server.requestVideoUpload(phone, mediaId, channelId)`
Request device to upload specific video.

### `server.queryMedia(phone, mediaType, channelId, startTime, endTime)`
Query all media types (videos, audio, images).

### `server.deleteMedia(phone, mediaIds)`
Delete media files from device.

### `server.queryLocation(phone)`
Query current device location.

### `server.getRegisteredDevices()`
Get list of connected device phone numbers.

## See Also

- `COMMANDS.md` - Detailed command documentation
- `examples/send-commands.js` - Complete example with all commands

