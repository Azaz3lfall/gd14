# Sending Commands to Devices

This guide explains how to send commands from the server to devices to query videos, request uploads, and manage media.

## Quick Start

### 1. Start the Server

```bash
npm start
```

### 2. Run the Client (Device Simulator)

In another terminal:
```bash
npm run client
```

### 3. Send Commands

Use the example script or integrate into your code:

```bash
node examples/send-commands.js
```

## Available Commands

### Query Videos

Query all videos from a device:

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();

// Wait for device to register, then:
const devicePhone = '13800138000';

// Query all videos from last 24 hours
server.queryVideos(devicePhone);

// Query videos from specific channel
server.queryVideos(devicePhone, 1); // Channel 1

// Query videos from specific time range
const endTime = new Date();
const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000); // Last 7 days
server.queryVideos(devicePhone, 0xFF, startTime, endTime);
```

**Parameters:**
- `phone` (string): Device phone number
- `channelId` (number, default: 0xFF): Channel ID (0xFF = all channels)
- `startTime` (Date, optional): Start time (default: last 24 hours)
- `endTime` (Date, optional): End time (default: now)

**Response:**
The device will respond with `MSG_ID_MEDIA_QUERY_RESP` (0x0801) containing a list of available videos.

### Query All Media

Query videos, audio, and images:

```javascript
// Query all media types
server.queryMedia(devicePhone, 0xFF, 0xFF);

// Query only videos
server.queryMedia(devicePhone, 0x02, 0xFF); // 0x02 = video

// Query only audio
server.queryMedia(devicePhone, 0x01, 0xFF); // 0x01 = audio

// Query only images
server.queryMedia(devicePhone, 0x00, 0xFF); // 0x00 = image
```

**Parameters:**
- `phone` (string): Device phone number
- `mediaType` (number, default: 0xFF): 
  - `0x00` = Image
  - `0x01` = Audio
  - `0x02` = Video
  - `0xFF` = All types
- `channelId` (number, default: 0xFF): Channel ID (0xFF = all channels)
- `startTime` (Date, optional): Start time
- `endTime` (Date, optional): End time

### Request Video Upload

Request a device to upload a specific video:

```javascript
// Request video with media ID 12345
server.requestVideoUpload(devicePhone, 12345, 1); // Channel 1
```

**Note:** In JT/T 808 protocol, devices typically upload media automatically after receiving a query. This method sends a query that will trigger the device to upload the requested video.

**Parameters:**
- `phone` (string): Device phone number
- `mediaId` (number): Media ID to request
- `channelId` (number, default: 1): Channel ID

### Delete Media

Delete media files from device:

```javascript
// Delete specific media files
server.deleteMedia(devicePhone, [100, 101, 102]);
```

**Parameters:**
- `phone` (string): Device phone number
- `mediaIds` (number[]): Array of media IDs to delete

**Response:**
The device will respond with `MSG_ID_MEDIA_DELETE_RESP` (0x0802) indicating success/failure for each media ID.

### Query Device Location

Query current device location:

```javascript
server.queryLocation(devicePhone);
```

**Response:**
The device will respond with `MSG_ID_LOCATION_QUERY_RESP` (0x0201) containing current GPS location.

## Complete Example

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();

// Wait for device registration
setTimeout(() => {
  const devices = server.getRegisteredDevices();
  
  if (devices.length > 0) {
    const devicePhone = devices[0];
    
    console.log(`Sending commands to device: ${devicePhone}`);
    
    // 1. Query all videos
    server.queryVideos(devicePhone);
    
    // 2. Query videos from channel 1, last 7 days
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);
    server.queryVideos(devicePhone, 1, startTime, endTime);
    
    // 3. Request specific video upload
    server.requestVideoUpload(devicePhone, 12345, 1);
    
    // 4. Query all media
    server.queryMedia(devicePhone);
    
    // 5. Delete media
    server.deleteMedia(devicePhone, [100, 101, 102]);
    
    // 6. Query location
    server.queryLocation(devicePhone);
  }
}, 5000);
```

## Message Flow

### Video Query Flow

```
Server → Device: 0x8801 (Media Query - Video)
Device → Server: 0x0801 (Media Query Response - List of videos)
Device → Server: 0x9101 (Video Upload - for each video)
Server → Device: 0x8800 (Media Upload Response)
```

### Video Upload Request Flow

```
Server → Device: 0x8801 (Media Query - Video, specific time range)
Device → Server: 0x0801 (Media Query Response)
Device → Server: 0x9101 (Video Upload - requested video)
Server → Device: 0x8800 (Media Upload Response)
```

## Device Response Handling

The server automatically handles device responses:

- **Media Query Response (0x0801)**: Contains list of available media
- **Video Upload (0x9101)**: Video file is automatically saved to `media/` directory
- **Media Delete Response (0x0802)**: Confirms deletion status
- **Location Query Response (0x0201)**: Contains current GPS location

## Error Handling

Commands will throw errors if:
- Device is not registered (not connected)
- Invalid parameters provided
- Network errors occur

Always check if device is registered first:

```javascript
const devices = server.getRegisteredDevices();
if (devices.includes(devicePhone)) {
  server.queryVideos(devicePhone);
} else {
  console.error('Device not registered');
}
```

## Media Storage

Uploaded videos are automatically saved to the `media/` directory with the format:
- `{phone}_{mediaId}.mp4`

Example: `13800138000_12345.mp4`

## Notes

- Devices must be registered before sending commands
- Commands are sent via UDP
- Device addresses are automatically tracked when they connect
- Message serial numbers are automatically managed
- All commands are asynchronous (fire and forget)

