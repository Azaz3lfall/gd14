# Netcat Test Commands for JT/T 808 Server

## Quick Test Commands

### Test Heartbeat Message

**Using hex2bin and netcat:**
```bash
node test-netcat.js heartbeat | xxd -r -p | nc -u server_ip 7611
```

**Or using Node.js directly:**
```bash
node test-netcat.js heartbeat 13800138000 | xxd -r -p | nc -u localhost 7611
```

### Test Location Report

```bash
node test-netcat.js location | xxd -r -p | nc -u server_ip 7611
```

### Test Registration

```bash
node test-netcat.js register | xxd -r -p | nc -u server_ip 7611
```

## Manual Hex Strings (for direct netcat)

### Heartbeat Message (0x0002)

```bash
echo "7e0002000001380013800000017d027e" | xxd -r -p | nc -u server_ip 7611
```

**Breakdown:**
- `7e` - Start flag
- `0002` - Message ID (Heartbeat)
- `0000` - Body property (no body)
- `013800138000` - Phone number (BCD: 13800138000)
- `0001` - Serial number
- `7d02` - Checksum (escaped)
- `7e` - End flag

### Simple Test (Raw UDP Packet)

```bash
# Send raw bytes
echo -n -e '\x7e\x00\x02\x00\x00\x01\x38\x00\x13\x80\x00\x00\x01\x7d\x02\x7e' | nc -u server_ip 7611
```

## Using Python (Alternative)

```python
import socket
import struct

# Heartbeat message
msg = bytes.fromhex('7e0002000001380013800000017d027e')

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.sendto(msg, ('server_ip', 7611))
sock.close()
```

## Using Node.js Script

**Create a simple test script:**

```javascript
import dgram from 'dgram';
import { JT808Message } from './src/protocol/message.js';
import { MSG_ID_HEARTBEAT } from './src/protocol/constants.js';

const client = dgram.createSocket('udp4');
const msg = new JT808Message();
msg.messageId = MSG_ID_HEARTBEAT;
msg.terminalPhone = '13800138000';
msg.messageSerialNumber = 1;
msg.messageBody = null;

const buffer = msg.encode();
client.send(buffer, 7611, 'localhost', () => {
  console.log('Message sent');
  client.close();
});
```

Run:
```bash
node test-script.js
```

## Test with Different Phone Numbers

```bash
# Test with custom phone number
node test-netcat.js heartbeat 13900139000 | xxd -r -p | nc -u server_ip 7611
```

## Verify Server Response

**Listen for response:**
```bash
nc -u -l 54321
```

**Send test message (from another terminal):**
```bash
node test-netcat.js heartbeat | xxd -r -p | nc -u server_ip 7611
```

## Complete Test Sequence

1. **Start server:**
   ```bash
   node src/server.js
   ```

2. **Send heartbeat:**
   ```bash
   node test-netcat.js heartbeat | xxd -r -p | nc -u localhost 7611
   ```

3. **Send location:**
   ```bash
   node test-netcat.js location | xxd -r -p | nc -u localhost 7611
   ```

4. **Check server logs** for received messages

## Troubleshooting

**If netcat doesn't work:**
- Make sure UDP is used: `nc -u`
- Check firewall: `sudo ufw status`
- Verify server is running: `netstat -ulnp | grep 7611`

**If message is not received:**
- Check message format (must be valid JT/T 808)
- Verify checksum is correct
- Check server logs for errors

## Pre-generated Test Strings

### Heartbeat (ready to use)
```bash
echo "7e0002000001380013800000017d027e" | xxd -r -p | nc -u localhost 7611
```

### Location Report (simplified)
```bash
node test-netcat.js location | xxd -r -p | nc -u localhost 7611
```

