# PM2 Deployment Guide

## Quick Start

```bash
# Start server with PM2
pm2 start src/server.mjs --name jtt808-server

# Or use npm script
npm run pm2:start

# View logs
pm2 logs jtt808-server

# Check status
pm2 status
```

## PM2 Commands

### Start Server
```bash
pm2 start src/server.mjs --name jtt808-server
# or
npm run pm2:start
```

### Stop Server
```bash
pm2 stop jtt808-server
# or
npm run pm2:stop
```

### Restart Server
```bash
pm2 restart jtt808-server
# or
npm run pm2:restart
```

### View Logs
```bash
pm2 logs jtt808-server
# or
npm run pm2:logs

# Follow logs (like tail -f)
pm2 logs jtt808-server --lines 100

# Show only errors
pm2 logs jtt808-server --err
```

### Check Status
```bash
pm2 status
# or
npm run pm2:status
```

### Monitor
```bash
pm2 monit
```

## Troubleshooting

### No Logs Appearing

1. **Check if PM2 is running the process:**
   ```bash
   pm2 status
   ```

2. **Check PM2 logs:**
   ```bash
   pm2 logs jtt808-server --lines 50
   ```

3. **Restart with fresh logs:**
   ```bash
   pm2 delete jtt808-server
   pm2 start src/server.mjs --name jtt808-server
   ```

### Server Not Starting

1. **Check Node.js version:**
   ```bash
   node --version
   # Should be v14+ for ES modules
   ```

2. **Test server directly:**
   ```bash
   node src/server.mjs
   ```

3. **Check for errors:**
   ```bash
   pm2 logs jtt808-server --err
   ```

### Port Already in Use

```bash
# Find process using port 7611
sudo lsof -i :7611
# or
sudo netstat -tulpn | grep 7611

# Kill process if needed
kill -9 <PID>
```

## Auto-Start on Boot

To start server automatically on system boot:

```bash
# Save current PM2 process list
pm2 save

# Generate startup script
pm2 startup

# Follow the instructions shown
```

## Update Server

```bash
# Pull latest code
git pull

# Restart server
pm2 restart jtt808-server

# Check logs
pm2 logs jtt808-server --lines 50
```
