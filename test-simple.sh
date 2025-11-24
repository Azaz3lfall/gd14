#!/bin/bash
# Simple test script for netcat

# Generate heartbeat message and send via netcat
node test-netcat.js heartbeat | nc -u localhost 7611

echo "Message sent. Check server logs."

