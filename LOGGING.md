# Server Logging Information

## Current Logging

Yes, the server logs all arriving information. Here's what gets logged:

### For Every Message:
- Timestamp
- Device phone number
- Message ID (hex format)
- Message serial number
- Source IP address and port

### Specific Message Types:

#### Registration (0x0100)
- Device registration confirmation

#### Heartbeat (0x0002)
- Heartbeat received from device

#### Location Report (0x0200)
- Latitude and Longitude
- Speed (km/h)
- Altitude (meters)
- Timestamp

#### Location Batch (0x0704)
- Number of locations
- Each location's coordinates

#### Media Upload (0x0800, 0x9101, 0x9102, 0x9103)
- Media ID
- Media Type (Image/Audio/Video)
- File size (bytes)
- Channel ID
- File save path

#### Media Query (0x8801)
- Media type
- Channel ID
- Time range

#### Media Delete (0x8802)
- Number of items to delete

#### Responses
- Response sent confirmation
- Error messages if sending fails

## Example Log Output

```
[2024-01-15T10:30:45.123Z] Received message from 13800138000:
  Message ID: 0x0200
  Serial: 1
  From: 192.168.1.100:54321
  Location Report:
    Lat: 39.9042, Lon: 116.4074
    Speed: 60 km/h
    Altitude: 50 m
    Time: 2024-01-15T10:30:45.000Z
  Response sent to 192.168.1.100:54321
```

## What's NOT Logged (by default)

- Raw hex dump of messages
- Full message body content
- Checksum values
- Message encoding details

## Enhanced Logging Options

If you want more detailed logging, you can:

1. **Enable verbose mode** - Log raw message data
2. **Log to file** - Save logs to file instead of console
3. **Structured logging** - JSON format for log aggregation
4. **Log levels** - Control what gets logged (DEBUG, INFO, WARN, ERROR)

Would you like me to add any of these features?

