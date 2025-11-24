#!/bin/bash
# Test PM2 logging

echo "Stopping any existing PM2 processes..."
pm2 delete jtt808-server 2>/dev/null

echo "Starting server with PM2..."
pm2 start src/server.mjs --name jtt808-server

echo ""
echo "Waiting 2 seconds for server to start..."
sleep 2

echo ""
echo "PM2 Status:"
pm2 status

echo ""
echo "Last 20 lines of logs:"
pm2 logs jtt808-server --lines 20 --nostream

echo ""
echo "Now following logs (Ctrl+C to stop):"
pm2 logs jtt808-server --lines 0

