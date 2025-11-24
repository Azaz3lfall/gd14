#!/bin/bash
# Test sending to remote server

SERVER_IP="50.30.32.171"
SERVER_SERVER_PORT="7611"

echo "Testing connection to $SERVER_IP:$SERVER_PORT"
echo ""

# Test 1: Simple UDP packet
echo "Test 1: Sending simple UDP packet..."
echo "test" | nc -u -w 1 $SERVER_IP $SERVER_PORT
echo ""

# Test 2: Heartbeat message
echo "Test 2: Sending heartbeat message..."
node test-netcat.js heartbeat | nc -u -w 1 $SERVER_IP $SERVER_PORT
echo ""

# Test 3: With verbose netcat
echo "Test 3: Sending with verbose netcat..."
node test-netcat.js heartbeat | nc -u -v -w 1 $SERVER_IP $SERVER_PORT
echo ""

echo "Done. Check server logs."

