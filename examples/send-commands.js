/**
 * Example: Sending Commands to Devices
 * Demonstrates how to send commands to devices to query videos and request uploads
 */

import JT808Server from '../src/server.mjs';

// Create and start server
const server = new JT808Server(7611);
server.start();

console.log('JT/T 808 Server started on port 7611');
console.log('Waiting for devices to connect...\n');

// Wait a bit for devices to register
setTimeout(() => {
  const devices = server.getRegisteredDevices();
  
  if (devices.length === 0) {
    console.log('No devices registered yet. Make sure to run the client first.');
    console.log('Run: npm run client');
    return;
  }

  const devicePhone = devices[0];
  console.log(`\n=== Sending Commands to Device: ${devicePhone} ===\n`);

  // Example 1: Query all videos from the device
  console.log('1. Querying all videos from device...');
  try {
    const serial1 = server.queryVideos(devicePhone);
    console.log(`   Command sent with serial number: ${serial1}`);
    console.log('   Device will respond with list of available videos\n');
  } catch (error) {
    console.error('   Error:', error.message);
  }

  // Example 2: Query videos from specific channel
  setTimeout(() => {
    console.log('2. Querying videos from channel 1...');
    try {
      const serial2 = server.queryVideos(devicePhone, 1);
      console.log(`   Command sent with serial number: ${serial2}\n`);
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 2000);

  // Example 3: Query videos from specific time range
  setTimeout(() => {
    console.log('3. Querying videos from last 7 days...');
    try {
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);
      const serial3 = server.queryVideos(devicePhone, 0xFF, startTime, endTime);
      console.log(`   Command sent with serial number: ${serial3}`);
      console.log(`   Time range: ${startTime.toISOString()} to ${endTime.toISOString()}\n`);
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 4000);

  // Example 4: Request specific video upload
  setTimeout(() => {
    console.log('4. Requesting video upload for media ID 12345...');
    try {
      const serial4 = server.requestVideoUpload(devicePhone, 12345, 1);
      console.log(`   Command sent with serial number: ${serial4}`);
      console.log('   Device should upload the requested video\n');
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 6000);

  // Example 5: Query all media types
  setTimeout(() => {
    console.log('5. Querying all media (videos, audio, images)...');
    try {
      const serial5 = server.queryMedia(devicePhone, 0xFF, 0xFF);
      console.log(`   Command sent with serial number: ${serial5}\n`);
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 8000);

  // Example 6: Query device location
  setTimeout(() => {
    console.log('6. Querying device location...');
    try {
      const serial6 = server.queryLocation(devicePhone);
      console.log(`   Command sent with serial number: ${serial6}`);
      console.log('   Device will respond with current location\n');
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 10000);

  // Example 7: Delete media from device
  setTimeout(() => {
    console.log('7. Deleting media IDs [100, 101, 102] from device...');
    try {
      const serial7 = server.deleteMedia(devicePhone, [100, 101, 102]);
      console.log(`   Command sent with serial number: ${serial7}`);
      console.log('   Device will delete the specified media files\n');
    } catch (error) {
      console.error('   Error:', error.message);
    }
  }, 12000);

}, 5000);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  server.stop();
  process.exit(0);
});

