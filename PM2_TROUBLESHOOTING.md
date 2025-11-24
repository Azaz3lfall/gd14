# PM2 Troubleshooting Guide

## Problem: PM2 not showing logs

### Solution 1: Use Ecosystem Config (Recommended)

```bash
# Start with ecosystem config (better logging)
npm run pm2:start

# Or directly
pm2 start ecosystem.config.cjs
```

The ecosystem config:
- Sets up proper log files in `./logs/` directory
- Enables timestamped logs
- Merges stdout/stderr
- Better error handling

### Solution 2: Check PM2 Logs

```bash
# View all logs
pm2 logs jtt808-server

# View last 50 lines
pm2 logs jtt808-server --lines 50

# View only errors
pm2 logs jtt808-server --err

# View only output
pm2 logs jtt808-server --out

# Check log files directly
tail -f logs/pm2-combined.log
tail -f logs/pm2-error.log
tail -f logs/pm2-out.log
```

### Solution 3: Verify Server is Running

```bash
# Check PM2 status
pm2 status

# Check process info
pm2 info jtt808-server

# Check if port is listening
lsof -i :7611
# or
netstat -an | grep 7611
```

### Solution 4: Test Direct vs PM2

```bash
# Test direct (should work)
node src/server.mjs

# Test with PM2
pm2 delete jtt808-server  # Clean start
pm2 start ecosystem.config.cjs
pm2 logs jtt808-server --lines 20
```

### Solution 5: Force Log Flush

The `log()` function writes to `stderr` which PM2 captures. If logs still don't appear:

```bash
# Restart with fresh logs
pm2 delete jtt808-server
pm2 start ecosystem.config.cjs

# Immediately check logs
pm2 logs jtt808-server --lines 0
```

### Common Issues

1. **Server not starting**: Check `pm2 logs jtt808-server --err` for errors
2. **No logs appearing**: Ensure you're using `pm2 logs` not `pm2 show`
3. **Old logs**: Delete and restart: `pm2 delete jtt808-server && pm2 start ecosystem.config.cjs`

### Debug Mode

To see what PM2 is doing:

```bash
# Start with debug
pm2 start ecosystem.config.cjs --log-date-format="YYYY-MM-DD HH:mm:ss"

# Watch logs in real-time
pm2 logs jtt808-server --lines 0 --raw
```

### Verify Logging Function

The server uses a custom `log()` function that writes to `stderr`. This ensures PM2 captures everything. If you see logs when running directly but not with PM2:

1. Check if PM2 process is actually running: `pm2 status`
2. Check if there are errors: `pm2 logs jtt808-server --err`
3. Check log files: `ls -la logs/`

