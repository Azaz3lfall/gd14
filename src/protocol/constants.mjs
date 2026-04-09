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

// Message IDs - Media Features
export const MSG_ID_MEDIA_UPLOAD = 0x0800;        // Media Upload
export const MSG_ID_MEDIA_UPLOAD_RESP = 0x8800;  // Media Upload Response
export const MSG_ID_MEDIA_QUERY = 0x8801;        // Media Query (Server -> Device)
export const MSG_ID_MEDIA_QUERY_RESP = 0x0801;   // Media Query Response (Device -> Server)
export const MSG_ID_MEDIA_DELETE = 0x8802;       // Media Delete (Server -> Device)
export const MSG_ID_MEDIA_DELETE_RESP = 0x0802;  // Media Delete Response (Device -> Server)
export const MSG_ID_VIDEO_UPLOAD = 0x9101;        // Video Upload
export const MSG_ID_AUDIO_UPLOAD = 0x9102;       // Audio Upload
export const MSG_ID_IMAGE_UPLOAD = 0x9103;       // Image Upload

// Media Types
export const MEDIA_TYPE_IMAGE = 0x00;
export const MEDIA_TYPE_AUDIO = 0x01;
export const MEDIA_TYPE_VIDEO = 0x02;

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

