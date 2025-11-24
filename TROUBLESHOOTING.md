# Troubleshooting: No Server Logs

## Issue: Nothing appears in server logs when sending test messages

### Step 1: Verify Server is Running

```bash
# Check if server is listening
netstat -ulnp | grep 7611
# or
ss -ulnp | grep 7611
```

### Step 2: Test with Enhanced Debugging

The server now has raw packet logging. Restart your server and you should see:

```
[RAW] Received X bytes from IP:PORT
[RAW] Hex: 7e0002...
[DEBUG] Attempting to decode X bytes...
```

### Step 3: Use Correct Test Command

**Option 1: Direct binary output (recommended)**
```bash
node test-netcat.js heartbeat | nc -u localhost 7611
```

**Option 2: Using the test script**
```bash
./test-simple.sh
```

**Option 3: Manual hex with xxd**
```bash
echo -n "7e000200000138001380000001a97e" | xxd -r -p | nc -u localhost 7611
```

### Step 4: Check Common Issues

1. **Firewall blocking UDP:**
   ```bash
   sudo ufw status
   sudo ufw allow 7611/udp
   ```

2. **Wrong protocol (must use UDP):**
   ```bash
   # Correct (with -u flag)
   nc -u localhost 7611
   
   # Wrong (TCP, won't work)
   nc localhost 7611
   ```

3. **Server not bound to correct interface:**
   - Check server logs: should show `0.0.0.0:7611` or your IP
   - If testing from remote, use server's IP not localhost

4. **Message format issues:**
   - Check raw hex output in server logs
   - Verify message starts with `7e` and ends with `7e`
   - Check checksum is correct

### Step 5: Test with tcpdump/wireshark

```bash
# Capture UDP packets on port 7611
sudo tcpdump -i any -n udp port 7611 -X

# In another terminal, send test message
node test-netcat.js heartbeat | nc -u localhost 7611
```

### Step 6: Test with Node.js Client

Instead of netcat, use the built-in client:

```bash
node src/client.js
```

This will send proper messages that the server will definitely receive.

### Step 7: Check Server Error Logs

Look for:
- Decode errors
- Checksum errors
- Buffer length issues

The server now logs raw packets, so you should see something even if decoding fails.

## Expected Output

When working correctly, you should see:

**Server logs:**
```
[RAW] Received 18 bytes from 127.0.0.1:54321
[RAW] Hex: 7e000200000138001380000001a97e
[DEBUG] Attempting to decode 18 bytes...
[DEBUG] Successfully decoded message ID: 0x2
[2024-01-15T10:30:45.123Z] Received message from 13800138000:
  Message ID: 0x0002
  Serial: 1
  From: 127.0.0.1:54321
  Heartbeat from: 13800138000
  Response sent to 127.0.0.1:54321
```

## Quick Test Sequence

1. **Start server:**
   ```bash
   node src/server.js
   ```

2. **In another terminal, send test:**
   ```bash
   node test-netcat.js heartbeat | nc -u localhost 7611
   ```

3. **Check server terminal** - you should see raw packet logs

4. **If nothing appears:**
   - Check firewall
   - Verify UDP protocol (-u flag)
   - Try from same machine first (localhost)
   - Check server is actually running and bound to port

