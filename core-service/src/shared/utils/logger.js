const winston = require('winston');

// Define log levels
const levels = {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
};

// Define colors for each level
const colors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'blue',
};

const util = require('util');

// Winston levels are lowercase; the shared Kubernetes config uses "INFO"
const logLevel = (process.env.LOG_LEVEL || 'info').toLowerCase();

winston.addColors(colors);

// Define log format
const format = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.colorize({ all: true }),
    winston.format.printf((info) => {
        const { timestamp, level, message, ...meta } = info;
        let metaString = '';
        if (Object.keys(meta).length > 0) {
            // Using util.inspect instead of JSON.stringify to safely handle circular structures
            // and provide better formatting for complex objects
            metaString = `\n${util.inspect(meta, { 
                showHidden: false, 
                depth: 2, 
                colors: false,
                breakLength: 80,
                compact: false
            })}`;
        }
        return `${timestamp} [${level}]: ${message}${metaString}`;
    })
);

// Define transports
const transports = [
    // Console transport
    new winston.transports.Console({
        level: logLevel,
    }),
    // File transport for errors
    new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
        ),
    }),
    // File transport for all logs
    new winston.transports.File({
        filename: 'logs/combined.log',
        format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
        ),
    }),
];

// Create logger
const logger = winston.createLogger({
    level: logLevel,
    levels,
    format,
    transports,
    exceptionHandlers: [
        new winston.transports.File({ filename: 'logs/exceptions.log' })
    ],
    rejectionHandlers: [
        new winston.transports.File({ filename: 'logs/rejections.log' })
    ],
});

module.exports = logger;
