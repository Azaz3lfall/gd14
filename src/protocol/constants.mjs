/**
 * JT/T 808 Protocol Constants
 * Message IDs and Protocol Definitions
 */

// Protocol Constants
export const PROTOCOL_HEAD = 0x7E;
export const PROTOCOL_ESCAPE = 0x7D;
export const PROTOCOL_ESCAPE_XOR = 0x20;

// Message IDs - GPS Features
export const MSG_ID_REGISTER = 0x0100;           // Terminal Registration
export const MSG_ID_REGISTER_RESP = 0x8100;      // Terminal Registration Response
export const MSG_ID_HEARTBEAT = 0x0002;          // Heartbeat
export const MSG_ID_HEARTBEAT_RESP = 0x8001;    // Heartbeat Response
export const MSG_ID_LOCATION_REPORT = 0x0200;   // Location Information Report
export const MSG_ID_LOCATION_QUERY = 0x8201;     // Location Query
export const MSG_ID_LOCATION_QUERY_RESP = 0x0201; // Location Query Response
export const MSG_ID_LOCATION_BATCH = 0x0704;      // Location Batch Upload
export const MSG_ID_LOCATION_BATCH_RESP = 0x8704; // Location Batch Upload Response
export const MSG_ID_PARAM_SETTING = 0x8103;       // Server Parameter Setting
export const MSG_ID_PARAM_SETTING_RESP = 0x0104;  // Parameter Setting Response

// Message IDs - Media Features (JT808)
export const MSG_ID_MEDIA_UPLOAD = 0x0800;        // Media Upload (device → server)
export const MSG_ID_MEDIA_UPLOAD_RESP = 0x8800;   // Media Upload Response (server → device)
export const MSG_ID_MEDIA_QUERY = 0x8801;         // Media Query (server → device)
export const MSG_ID_MEDIA_QUERY_RESP = 0x0801;    // Media Query Response (device → server)
export const MSG_ID_MEDIA_DELETE = 0x8802;        // Media Delete (server → device)
export const MSG_ID_MEDIA_DELETE_RESP = 0x0802;   // Media Delete Response (device → server)

// Legacy aliases used by client.js (device simulator)
export const MSG_ID_VIDEO_UPLOAD = 0x9101;
export const MSG_ID_AUDIO_UPLOAD = 0x9102;
export const MSG_ID_IMAGE_UPLOAD = 0x9103;

// Message IDs - JT/T 1078 Video Extension (server → device)
export const MSG_ID_JT1078_REALTIME_REQ = 0x9101;      // Start real-time audio/video
export const MSG_ID_JT1078_REALTIME_STOP = 0x9102;     // Stop real-time audio/video
export const MSG_ID_JT1078_PLAYBACK_REQ = 0x9201;      // Playback request
export const MSG_ID_JT1078_PLAYBACK_CTRL = 0x9202;     // Playback control
export const MSG_ID_JT1078_RESOURCE_QUERY = 0x9205;    // Query SD card resource list
export const MSG_ID_JT1078_FILE_UPLOAD_CMD = 0x9206;   // File upload command
export const MSG_ID_JT1078_FILE_UPLOAD_CTRL = 0x9207;  // File upload control

// Message IDs - JT/T 1078 Video Extension (device → server)
export const MSG_ID_JT1078_RESOURCE_LIST = 0x1205;     // SD card resource list response
export const MSG_ID_JT1078_FILE_UPLOAD_DONE = 0x1206;  // File upload complete notification
export const MSG_ID_JT1078_FILE_UPLOAD_CTRL_RESP = 0x1207; // Upload control response

// Media Types (JT808 0x0800)
export const MEDIA_TYPE_IMAGE = 0x00;
export const MEDIA_TYPE_AUDIO = 0x01;
export const MEDIA_TYPE_VIDEO = 0x02;

// JT1078 Resource Types (for 0x9205 query)
export const JT1078_RESOURCE_AV = 0x00;       // Audio + Video
export const JT1078_RESOURCE_AUDIO = 0x01;    // Audio only
export const JT1078_RESOURCE_VIDEO = 0x02;    // Video only
export const JT1078_RESOURCE_ALL = 0x03;      // Audio/Video + Images

// Storage Types
export const STORAGE_PRIMARY = 0x00;   // Primary/internal storage
export const STORAGE_SD = 0x01;        // SD/memory card
export const STORAGE_USB = 0x02;       // USB storage
export const STORAGE_CLOUD = 0x03;     // Cloud storage

// JT1078 Playback methods
export const PLAYBACK_NORMAL = 0x00;
export const PLAYBACK_FAST_FORWARD = 0x01;
export const PLAYBACK_KEY_FRAME = 0x02;
export const PLAYBACK_SINGLE_FRAME = 0x03;
export const PLAYBACK_REWIND = 0x04;

// JT1078 Playback speeds
export const PLAYBACK_SPEED_1X = 0x00;
export const PLAYBACK_SPEED_2X = 0x01;
export const PLAYBACK_SPEED_4X = 0x02;
export const PLAYBACK_SPEED_8X = 0x03;
export const PLAYBACK_SPEED_16X = 0x04;

// JT1078 Playback/Upload control actions
export const CTRL_STOP = 0x00;
export const CTRL_PAUSE = 0x01;
export const CTRL_RESUME = 0x02;
export const CTRL_FAST_FORWARD = 0x03;
export const CTRL_REWIND = 0x04;
export const CTRL_JUMP_TO_TIME = 0x05;

// JT1078 Logical channels
export const CHANNEL_1 = 0x01;  // Front camera
export const CHANNEL_2 = 0x02;  // Rear camera
export const CHANNEL_3 = 0x03;  // Left camera
export const CHANNEL_4 = 0x04;  // Right camera
export const CHANNEL_5 = 0x05;  // Interior/cabin camera
export const CHANNEL_ALL = 0xFF; // All channels

// Known camera model identifiers (matched against terminalModel in registration)
export const CAMERA_MODEL_JIMI_JC181 = 'JC181';
export const CAMERA_MODEL_JIMI_JC400 = 'JC400';
export const CAMERA_MODEL_JIMI_JC200 = 'JC200';
export const CAMERA_MODEL_JIMI_JC261 = 'JC261';
export const CAMERA_MODEL_GENERIC = 'GENERIC';

// Camera capabilities flags
export const CAP_JT1078 = 0x01;       // Supports JT1078 video extension
export const CAP_SD_PLAYBACK = 0x02;  // Supports SD card playback
export const CAP_LIVE_STREAM = 0x04;  // Supports real-time video streaming
export const CAP_MULTI_CHANNEL = 0x08; // Supports multiple channels

// Known Jimi models and their capabilities
export const CAMERA_CAPABILITIES = {
  JC181: CAP_JT1078 | CAP_SD_PLAYBACK | CAP_LIVE_STREAM,
  JC400: CAP_JT1078 | CAP_SD_PLAYBACK | CAP_LIVE_STREAM | CAP_MULTI_CHANNEL,
  JC200: CAP_JT1078 | CAP_SD_PLAYBACK | CAP_LIVE_STREAM,
  JC261: CAP_JT1078 | CAP_SD_PLAYBACK | CAP_LIVE_STREAM | CAP_MULTI_CHANNEL,
  GENERIC: 0x00,
};

// Alarm Flags
export const ALARM_EMERGENCY = 0x0001;
export const ALARM_OVERSPEED = 0x0002;
export const ALARM_FATIGUE = 0x0004;
export const ALARM_DANGER = 0x0008;
export const ALARM_GNSS_FAULT = 0x0010;
export const ALARM_GNSS_ANTENNA_FAULT = 0x0020;
export const ALARM_POWER_UNDERVOLTAGE = 0x0040;
export const ALARM_POWER_DOWN = 0x0080;
export const ALARM_LCD_FAULT = 0x0100;
export const ALARM_TTS_FAULT = 0x0200;
export const ALARM_CAMERA_FAULT = 0x0400;
export const ALARM_IC_CARD_FAULT = 0x0800;
export const ALARM_OVERSPEED_WARNING = 0x1000;
export const ALARM_FATIGUE_WARNING = 0x2000;

// Status Flags
export const STATUS_ACC_ON = 0x0001;
export const STATUS_LOCATED = 0x0002;
export const STATUS_SOUTH_LATITUDE = 0x0004;
export const STATUS_WEST_LONGITUDE = 0x0008;
export const STATUS_PARKING = 0x0010;
export const STATUS_ENCRYPTED = 0x0020;

// Result Codes
export const RESULT_SUCCESS = 0x00;
export const RESULT_FAILURE = 0x01;
export const RESULT_MSG_ERROR = 0x02;
export const RESULT_UNSUPPORTED = 0x03;
export const RESULT_ALARM_PROCESSED = 0x04;

