# PM2 Logging Fix

## Problem
PM2 wasn't showing logs because console.log output was being buffered.

## Solution
Added a `log()` function that writes to both stdout and stderr, ensuring PM2 captures all logs immediately.

## Usage

```bash
# Start server
pm2 start src/server.mjs --name jtt808-server

# View logs (should show everything now)
pm2 logs jtt808-server

# Follow logs in real-time
pm2 logs jtt808-server --lines 100
```

## What Changed

- All `console.log()` calls replaced with `log()` function
- `log()` writes to both stdout and stderr
- Logs are immediately flushed (no buffering)
- All protocol, GPS, and media events are logged

## Verify Logs Are Working

1. Start server: `pm2 start src/server.mjs --name jtt808-server`
2. Send test message: `node test-netcat.js heartbeat | nc -u 50.30.32.171 7611`
3. Check logs: `pm2 logs jtt808-server`

You should see:
- Server startup messages
- UDP/TCP packet received
- Message decoded
- All GPS and media events

