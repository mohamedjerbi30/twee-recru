const logger = require('../utils/logger');

/**
 * Validation middleware factory
 * Uses lenient validation: logs errors but does NOT reject requests.
 * All fields are optional — only sanitizes/passes through data.
 */
const validate = (schema, source = 'body', options = {}) => {
    return (req, res, next) => {
        if (!schema) return next();

        const strict = options.strict === true;

        const dataToValidate = req[source];

        const { error, value } = schema.validate(dataToValidate, {
            abortEarly: false,
            stripUnknown: false,   // Keep all fields — don't strip unknown keys
            allowUnknown: true,    // Allow extra fields not in schema
        });

        if (error) {
            if (strict) {
                return res.status(400).json({
                    success: false,
                    error: 'Validation Error',
                    message: 'Request validation failed',
                    details: error.details.map(d => ({
                        field: d.path.join('.'),
                        message: d.message,
                    })),
                    timestamp: new Date().toISOString()
                });
            }

            // Log validation errors but do NOT block the request
            const errors = error.details.map(d => ({
                field: d.path.join('.'),
                message: d.message,
            }));
            logger.warn(`Validation warning on ${req.method} ${req.path}:`, errors);
            // Pass through original data unchanged
            return next();
        }

        // Replace request data with validated/sanitized data
        req[source] = value;
        next();
    };
};

module.exports = validate;
