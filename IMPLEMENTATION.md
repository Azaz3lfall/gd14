# JT/T 808 Protocol Implementation Summary

## Overview

This is a complete Node.js implementation of the JT/T 808 protocol for GPS vehicle tracking systems. The implementation includes all standard GPS features and all media functions as specified in the protocol.

## Implementation Status

### ✅ Completed Features

#### GPS Features
1. **Terminal Registration (0x0100/0x8100)**
   - Device registration with province, city, manufacturer info
   - Auth token generation and verification
   - Registration response handling

2. **Heartbeat (0x0002/0x8001)**
   - Periodic heartbeat messages
   - Server acknowledgment

3. **Location Information Report (0x0200)**
   - Real-time GPS location reporting
   - Includes latitude, longitude, altitude, speed, direction
   - Alarm and status flags
   - Extended fields: mileage, fuel, driving speed

4. **Location Query (0x8201/0x0201)**
   - Query current device location
   - Location query response

5. **Location Batch Upload (0x0704/0x8704)**
   - Batch upload of multiple location points
   - Efficient for historical data transmission

#### Media Features
1. **Media Upload (0x0800/0x8800)**
   - Generic media upload with location metadata
   - Supports images, audio, and video

2. **Image Upload (0x9103)**
   - Dedicated image upload message
   - Includes channel ID and event code

3. **Audio Upload (0x9102)**
   - Dedicated audio upload message
   - Supports audio recording uploads

4. **Video Upload (0x9101)**
   - Dedicated video upload message
   - Supports video file uploads

5. **Media Query (0x8801/0x0801)**
   - Query media by type, channel, and time range
   - Returns list of available media

6. **Media Delete (0x8802/0x0802)**
   - Delete media files by ID
   - Batch delete support

## Architecture

### Core Components

1. **Protocol Layer** (`src/protocol/`)
   - `constants.js`: Message IDs, flags, and constants
   - `message.js`: Message encoding/decoding, checksum, escaping
   - `gps.js`: GPS location data handling
   - `media.js`: Media upload/query/delete handling
   - `auth.js`: Device registration and authentication

2. **Server** (`src/server.js`)
   - UDP server listening on port 7611
   - Message routing and processing
   - Media file storage
   - Location data handling

3. **Client** (`src/client.js`)
   - Device simulator
   - Automatic registration
   - Periodic location reports
   - Media upload capabilities

## Protocol Implementation Details

### Message Structure
- **Header**: 12 bytes (Message ID, Body Property, Phone, Serial)
- **Body**: Variable length
- **Checksum**: 1 byte (XOR of all data)
- **Framing**: 0x7E at start and end

### Data Encoding
- **Phone Numbers**: BCD format (6 bytes)
- **Time**: BCD format (YYMMDDHHmmss, 6 bytes)
- **Coordinates**: Degrees * 1000000 (4 bytes each)
- **Speed**: 0.1 km/h units (2 bytes)
- **Special Bytes**: Escaped (0x7E → 0x7D 0x02, 0x7D → 0x7D 0x01)

### Message Flow

1. **Registration**
   ```
   Device → Server: 0x0100 (Register)
   Server → Device: 0x8100 (Register Response + Auth Token)
   ```

2. **Heartbeat**
   ```
   Device → Server: 0x0002 (Heartbeat)
   Server → Device: 0x8001 (Heartbeat Response)
   ```

3. **Location Report**
   ```
   Device → Server: 0x0200 (Location Report)
   Server → Device: 0x8001 (General Response)
   ```

4. **Media Upload**
   ```
   Device → Server: 0x0800/0x9101/0x9102/0x9103 (Media Upload)
   Server → Device: 0x8800 (Media Upload Response)
   ```

## File Structure

```
gd14/
├── src/
│   ├── protocol/
│   │   ├── constants.js      # Protocol constants
│   │   ├── message.js        # Message encoding/decoding
│   │   ├── gps.js           # GPS location features
│   │   ├── media.js         # Media features
│   │   └── auth.js          # Authentication
│   ├── server.js            # JT/T 808 server
│   ├── client.js            # Client simulator
│   ├── index.js             # Main exports
│   └── test.js              # Test suite
├── examples/
│   └── basic-usage.js       # Usage examples
├── media/                   # Media storage (auto-created)
├── package.json
├── README.md
└── IMPLEMENTATION.md        # This file
```

## Usage

### Start Server
```bash
npm start
# Server listens on UDP port 7611
```

### Run Client Simulator
```bash
npm run client
# Simulates device with periodic updates
```

### Run Tests
```bash
node src/test.js
# All tests should pass
```

## Testing

All core functionality has been tested:
- ✅ Message encoding/decoding
- ✅ GPS location encoding/decoding
- ✅ Media info encoding/decoding
- ✅ Phone number BCD conversion
- ✅ Checksum calculation

## Media Storage

Uploaded media files are stored in the `media/` directory:
- Format: `{phone}_{mediaId}.{ext}`
- Extensions: `.jpg` (images), `.mp3` (audio), `.mp4` (video)

## Protocol Compliance

This implementation follows the JT/T 808 protocol specification:
- Correct message structure and encoding
- Proper checksum calculation
- Message escaping for special bytes
- BCD encoding for phone numbers and time
- All standard GPS message types
- All standard media message types

## Next Steps (Optional Enhancements)

1. Database integration for location and media storage
2. Web dashboard for viewing locations and media
3. Real-time location tracking on map
4. Media playback interface
5. Command and control features
6. Alarm handling and notifications
7. Multi-device management
8. Historical data analysis

## Notes

- Uses UDP for communication (standard for JT/T 808)
- All message IDs match the protocol specification
- Supports both single and batch operations
- Media files are stored locally (can be extended to cloud storage)
- Location data includes all standard fields plus extended fields

