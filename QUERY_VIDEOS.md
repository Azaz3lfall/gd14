# How to Query Video List

## Quick Command

Once your server is running and devices are connected:

```bash
node src/cli.js query-videos
```

Or using npm:
```bash
npm run cli query-videos
```

## Command Options

### Query All Videos (Last 24 Hours)
```bash
node src/cli.js query-videos
```

### Query Videos from Specific Channel
```bash
node src/cli.js query-videos 1        # Channel 1
node src/cli.js query-videos 2        # Channel 2
```

### Query Videos from Last N Days
```bash
node src/cli.js query-videos 0xFF 7   # All channels, last 7 days
node src/cli.js query-videos 1 30     # Channel 1, last 30 days
```

### Query All Media Types
```bash
node src/cli.js query-media           # All media types
node src/cli.js query-media 2         # Videos only (0=Image, 1=Audio, 2=Video)
```

## Interactive Mode

Run without arguments for interactive mode:

```bash
node src/cli.js
```

Then type commands:
```
> query-videos
> query-videos 1 7
> query-media 2
> help
> exit
```

## Using Node.js Script

You can also create a simple script:

```javascript
import JT808Server from './src/server.js';

const server = new JT808Server(7611);
server.start();

// Wait for device to connect
setTimeout(() => {
  const devices = server.getRegisteredDevices();
  if (devices.length > 0) {
    const devicePhone = devices[0];
    
    // Query all videos
    server.queryVideos(devicePhone);
    
    // Or query with specific parameters
    // server.queryVideos(devicePhone, 1, startTime, endTime);
  }
}, 3000);
```

## What Happens

1. Server sends query command (0x8801) to device
2. Device responds with video list (0x0801)
3. Device automatically uploads each video (0x9101)
4. Videos are saved to `media/` directory as `{phone}_{mediaId}.mp4`

## Check Results

After querying, check the `media/` directory:

```bash
ls -lh media/
```

## All Available Commands

```bash
node src/cli.js help
```

Output:
- `query-videos [channelId] [days]` - Query videos
- `query-media [type] [channel] [days]` - Query all media
- `request-video <mediaId> [channel]` - Request specific video
- `delete-media <id1> [id2] ...` - Delete media files
- `query-location` - Query device location
- `list-devices` - List connected devices

