# JT/T 808 Protocol Implementation

A complete Node.js implementation of the JT/T 808 protocol for GPS vehicle tracking systems with full GPS and media features.

## Features

### GPS Features
- ✅ Terminal Registration
- ✅ Heartbeat
- ✅ Location Information Report
- ✅ Location Query
- ✅ Location Batch Upload
- ✅ Real-time GPS tracking

### Media Features
- ✅ Image Upload
- ✅ Audio Upload
- ✅ Video Upload
- ✅ Media Query
- ✅ Media Delete
- ✅ Media Storage Management

## Installation

```bash
npm install
```

## Usage

### Start the Server

```bash
npm start
# or
node src/server.js
```

The server will listen on UDP port 7611 by default.

### Run the Client Simulator

```bash
npm run client
# or
node src/client.js
```

## Protocol Structure

### Message Format

```
+--------+--------+--------+--------+--------+--------+--------+--------+
|  0x7E  | Message Header (12 bytes) | Message Body (variable) | Check | 0x7E |
+--------+--------+--------+--------+--------+--------+--------+--------+
```

### Message Header (12 bytes)

- Message ID (2 bytes)
- Message Body Property (2 bytes)
- Terminal Phone Number (6 bytes, BCD)
- Message Serial Number (2 bytes)

### Supported Message IDs

#### GPS Messages
- `0x0100` - Terminal Registration
- `0x8100` - Terminal Registration Response
- `0x0002` - Heartbeat
- `0x8001` - Heartbeat Response
- `0x0200` - Location Information Report
- `0x8201` - Location Query
- `0x0201` - Location Query Response
- `0x0704` - Location Batch Upload
- `0x8704` - Location Batch Upload Response

#### Media Messages
- `0x0800` - Media Upload
- `0x8800` - Media Upload Response
- `0x8801` - Media Query
- `0x0801` - Media Query Response
- `0x8802` - Media Delete
- `0x0802` - Media Delete Response
- `0x9101` - Video Upload
- `0x9102` - Audio Upload
- `0x9103` - Image Upload

## API Usage

### Server Example

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();
```

### Client Example

```javascript
import JT808Client from './src/client.js';

const client = new JT808Client('localhost', 7611);

// Register device
client.register();

// Send location report
client.sendLocationReport(39.9042, 116.4074, 60, 50);

// Send image upload
client.sendImageUpload('/path/to/image.jpg', 1, 1);
```

### GPS Location

```javascript
import { GPSLocation } from './src/index.js';

const location = new GPSLocation({
  latitude: 39.9042,
  longitude: 116.4074,
  altitude: 50,
  speed: 600, // 0.1 km/h (60 km/h)
  direction: 90,
  time: new Date()
});

const message = GPSLocation.createLocationReport(
  '13800138000',
  1,
  location
);
```

### Media Upload

```javascript
import { MediaInfo, MEDIA_TYPE_IMAGE } from './src/index.js';
import fs from 'fs';

const imageData = fs.readFileSync('/path/to/image.jpg');
const mediaInfo = new MediaInfo({
  mediaId: Date.now(),
  mediaType: MEDIA_TYPE_IMAGE,
  channelId: 1,
  eventCode: 1,
  data: imageData,
  size: imageData.length
});

const message = MediaInfo.createImageUpload(
  '13800138000',
  1,
  mediaInfo
);
```

## Protocol Details

### Location Data Format

- Alarm Flag (4 bytes)
- Status Flag (4 bytes)
- Latitude (4 bytes, degrees * 1000000)
- Longitude (4 bytes, degrees * 1000000)
- Altitude (2 bytes, meters)
- Speed (2 bytes, 0.1 km/h)
- Direction (2 bytes, degrees)
- Time (6 bytes, BCD format: YYMMDDHHmmss)

### Media Data Format

- Media ID (4 bytes)
- Media Type (1 byte): 0=Image, 1=Audio, 2=Video
- Channel ID (1 byte)
- Event Code (1 byte)
- Location (28 bytes, same as GPS location)
- Data Length (4 bytes)
- Media Data (variable)

## File Structure

```
gd14/
├── src/
│   ├── protocol/
│   │   ├── constants.js    # Protocol constants and message IDs
│   │   ├── message.js       # Message encoding/decoding
│   │   ├── gps.js          # GPS location features
│   │   ├── media.js        # Media upload/query features
│   │   └── auth.js         # Authentication and registration
│   ├── server.js           # JT/T 808 server
│   ├── client.js           # Client simulator
│   └── index.js            # Main exports
├── media/                  # Media storage directory (created automatically)
├── package.json
└── README.md
```

## Testing

1. Start the server in one terminal:
   ```bash
   npm start
   ```

2. Run the client simulator in another terminal:
   ```bash
   npm run client
   ```

3. The client will:
   - Register with the server
   - Send periodic heartbeat messages
   - Send location reports every 10 seconds
   - Upload sample media files

## Media Storage

Uploaded media files are stored in the `media/` directory with the naming format:
- Images: `{phone}_{mediaId}.jpg`
- Audio: `{phone}_{mediaId}.mp3`
- Video: `{phone}_{mediaId}.mp4`

## Notes

- The protocol uses UDP for communication
- Messages are escaped to handle special bytes (0x7E, 0x7D)
- Checksum is calculated using XOR of all bytes
- Terminal phone numbers are encoded in BCD format
- Time is encoded in BCD format (YYMMDDHHmmss)

## License

MIT

