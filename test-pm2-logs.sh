#!/bin/bash

echo "=== PM2 Logging Test ==="
echo ""

# Stop any existing instance
echo "1. Stopping any existing PM2 processes..."
pm2 delete jtt808-server 2>/dev/null || true
sleep 1

# Start with ecosystem config
echo "2. Starting server with PM2 (ecosystem.config.cjs)..."
pm2 start ecosystem.config.cjs
sleep 2

# Check status
echo ""
echo "3. PM2 Status:"
pm2 status

# Show logs
echo ""
echo "4. Last 30 lines of logs:"
echo "---"
pm2 logs jtt808-server --lines 30 --nostream
echo "---"

# Check if server is listening
echo ""
echo "5. Checking if server is listening on port 7611:"
lsof -i :7611 2>/dev/null || echo "   (lsof not available, trying netstat...)"
netstat -an | grep 7611 2>/dev/null || echo "   Port check skipped"

echo ""
echo "=== Test Complete ==="
echo ""
echo "To follow logs in real-time, run:"
echo "  pm2 logs jtt808-server"
echo ""
echo "To check log files directly:"
echo "  tail -f logs/pm2-combined.log"

