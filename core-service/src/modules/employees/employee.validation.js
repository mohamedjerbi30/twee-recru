const Joi = require('joi');

/**
 * Validation schemas for Employee module
 * Accepts FLAT structure from frontend for easy use
 */

// Create employee validation - flat structure
const createEmployeeSchema = Joi.object({
    // Flat fields (from frontend)
    firstName: Joi.string().optional().trim().min(2).max(50),
    lastName: Joi.string().optional().trim().min(2).max(50),
    email: Joi.string().optional().email().lowercase(),
    phone: Joi.string().optional().trim().allow(''),
    position: Joi.string().optional().trim().min(2).max(100),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    hireDate: Joi.date().optional(),
    status: Joi.string().optional().valid('ACTIVE', 'ON_LEAVE', 'INACTIVE', 'RESIGNED', 'TERMINATED').default('ACTIVE'),
    contractType: Joi.string().optional().valid('CDI', 'CDD', 'Stage', 'Freelance').default('CDI'),
    salary: Joi.number().optional().min(0),
    dateOfBirth: Joi.date().optional().max('now'),
    address: Joi.string().optional().trim().max(200).allow(''),

    // Nested structure (legacy support)
    personalInfo: Joi.object({
        firstName: Joi.string().optional().trim().min(2).max(50),
        lastName: Joi.string().optional().trim().min(2).max(50),
        email: Joi.string().optional().email().lowercase(),
        phone: Joi.string().optional().trim(),
        dateOfBirth: Joi.date().optional().max('now'),
        address: Joi.string().optional().trim().max(200)
    }).optional(),
    professionalInfo: Joi.object({
        position: Joi.string().optional().trim().min(2).max(100),
        department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
        startDate: Joi.date().optional(),
        contractType: Joi.string().optional().valid('CDI', 'CDD', 'Stage', 'Freelance'),
        status: Joi.string().optional().valid('ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED').default('ACTIVE'),
        salary: Joi.number().optional().min(0),
    }).optional(),
    skills: Joi.object({
        technical: Joi.array().optional().items(Joi.object({
            name: Joi.string().required().trim(),
            level: Joi.number().min(1).max(5).required()
        })),
        softSkills: Joi.array().optional().items(Joi.object({
            name: Joi.string().required().trim(),
            level: Joi.number().min(1).max(5).required()
        })),
        languages: Joi.array().optional().items(Joi.object({
            language: Joi.string().required().trim(),
            level: Joi.string().valid('A1', 'A2', 'B1', 'B2', 'C1', 'C2').required()
        }))
    }).optional()
});

// Update employee validation (all fields optional)
const updateEmployeeSchema = Joi.object({
    firstName: Joi.string().optional().trim().min(2).max(50),
    lastName: Joi.string().optional().trim().min(2).max(50),
    email: Joi.string().optional().email().lowercase(),
    phone: Joi.string().optional().trim().allow(''),
    position: Joi.string().optional().trim().min(2).max(100),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    hireDate: Joi.date().optional(),
    status: Joi.string().optional().valid('ACTIVE', 'ON_LEAVE', 'INACTIVE', 'RESIGNED', 'TERMINATED'),
    contractType: Joi.string().optional().valid('CDI', 'CDD', 'Stage', 'Freelance'),
    salary: Joi.number().optional().min(0),
    // Nested support
    personalInfo: Joi.object().optional(),
    professionalInfo: Joi.object().optional(),
    skills: Joi.object().optional()
}).min(1);

// Add skill validation
const addSkillSchema = Joi.object({
    type: Joi.string().required().valid('technical', 'softSkills', 'languages'),
    skill: Joi.when('type', {
        is: 'languages',
        then: Joi.object({
            language: Joi.string().required().trim(),
            level: Joi.string().valid('A1', 'A2', 'B1', 'B2', 'C1', 'C2').required()
        }),
        otherwise: Joi.object({
            name: Joi.string().required().trim(),
            level: Joi.number().min(1).max(5).required()
        })
    }).required()
});

// Add contract event validation
const addContractSchema = Joi.object({
    type: Joi.string().required().valid('INITIAL', 'PROMOTION', 'TRANSFER', 'RENEWAL', 'MODIFICATION'),
    position: Joi.string().optional().trim(),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    effectiveDate: Joi.date().required(),
    description: Joi.string().optional().trim().max(500),
    documentUrl: Joi.string().optional().trim()
});

// Query params validation
const listQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'),
    position: Joi.string().optional().trim(),
    status: Joi.string().optional().valid('ACTIVE', 'ON_LEAVE', 'INACTIVE', 'RESIGNED', 'TERMINATED'),
    search: Joi.string().optional().trim()
});

// Search query validation
const searchQuerySchema = Joi.object({
    skill: Joi.string().required().trim(),
    department: Joi.string().optional().valid('Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations')
});

module.exports = {
    createEmployeeSchema,
    updateEmployeeSchema,
    addSkillSchema,
    addContractSchema,
    listQuerySchema,
    searchQuerySchema
};
