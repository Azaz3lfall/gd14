# Diagnosing: No Packets Received

## Step 1: Test with Simple UDP Listener

On your server, run this simple listener (it shows ANY UDP packet):

```bash
node test-udp-listener.js
```

Then from your Mac, send a simple test:
```bash
echo "test" | nc -u 50.30.32.171 7611
```

**If you see the packet in the listener:** Network is working, issue is with message format
**If you see nothing:** Network/firewall issue

## Step 2: Check Server Binding

Make sure server is bound to `0.0.0.0` (all interfaces), not just `127.0.0.1`.

Check server startup log - should show:
```
JT/T 808 Server listening on 0.0.0.0:7611
```

If it shows `127.0.0.1:7611`, it won't accept remote connections.

## Step 3: Check Firewall on Server

```bash
# Check UFW status
sudo ufw status

# Allow UDP port 7611
sudo ufw allow 7611/udp

# Check if port is actually listening
sudo netstat -ulnp | grep 7611
# Should show: udp  0  0  0.0.0.0:7611  ...
```

## Step 4: Test from Server Itself

On the server, test locally first:

```bash
# Terminal 1: Start server
node src/server.js

# Terminal 2: Send test
node test-netcat.js heartbeat | nc -u localhost 7611
```

If this works locally but not remotely, it's a firewall/network issue.

## Step 5: Use tcpdump on Server

On the server, capture packets:

```bash
sudo tcpdump -i any -n udp port 7611 -v
```

Then send from your Mac. If tcpdump shows nothing, packets aren't reaching the server.

## Step 6: Check Message Format

The message should be:
- Starts with: `7e`
- Ends with: `7e`
- Length: ~15-18 bytes for heartbeat

Verify with:
```bash
node test-netcat.js heartbeat | xxd
```

## Step 7: Test with Verbose Netcat

```bash
node test-netcat.js heartbeat | nc -u -v 50.30.32.171 7611
```

The `-v` flag will show connection attempts.

## Common Issues

1. **Server bound to localhost only**
   - Fix: Server should bind to `0.0.0.0`

2. **Firewall blocking UDP**
   - Fix: `sudo ufw allow 7611/udp`

3. **Cloud provider firewall**
   - Check AWS/GCP/Azure security groups
   - Allow UDP port 7611

4. **NAT/Router blocking**
   - UDP packets might be getting dropped
   - Check router port forwarding

5. **Message format**
   - Use the test script, not manual hex
   - `node test-netcat.js heartbeat | nc -u ...`

## Quick Test Sequence

**On Server:**
```bash
# Start simple listener
node test-udp-listener.js
```

**On Your Mac:**
```bash
# Send simple test
echo "test123" | nc -u 50.30.32.171 7611
```

If the listener shows the packet, network is fine. Then test with the actual JT/T 808 message.

