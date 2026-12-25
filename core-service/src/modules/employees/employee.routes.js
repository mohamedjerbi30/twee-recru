const express = require('express');
const { cacheResponse } = require('../../shared/middleware/cache');
const router = express.Router();
const employeeController = require('./employee.controller');
const authMiddleware = require('../../shared/middleware/auth');
const { isHR, isHRAdmin } = require('../../shared/middleware/rbac');
const validate = require('../../shared/middleware/validator');
const {
    createEmployeeSchema,
    updateEmployeeSchema,
    addSkillSchema,
    addContractSchema,
    listQuerySchema
} = require('./employee.validation');

/**
 * All employee routes require authentication
 */
router.use(authMiddleware);

/**
 * @route   GET /api/v1/employees/search
 * @desc    Search employees by skill
 * @access  HR
 */
router.get('/search', isHR, employeeController.searchBySkill);

/**
 * @route   GET /api/v1/employees/stats
 * @desc    Get employee statistics
 * @access  HR
 */
router.get('/stats', isHR, cacheResponse(), employeeController.getStatistics);

/**
 * @route   GET /api/v1/employees
 * @desc    Get all employees with pagination and filters
 * @access  HR
 */
router.get('/', isHR, validate(listQuerySchema, 'query'), employeeController.getEmployees);

/**
 * @route   GET /api/v1/employees/:id
 * @desc    Get employee by ID
 * @access  HR
 */
router.get('/:id', isHR, employeeController.getEmployeeById);

/**
 * @route   POST /api/v1/employees
 * @desc    Create new employee
 * @access  HR Admin
 */
router.post('/', isHRAdmin, validate(createEmployeeSchema), employeeController.createEmployee);

/**
 * @route   PATCH /api/v1/employees/:id
 * @desc    Update employee
 * @access  HR Admin
 */
router.patch('/:id', isHRAdmin, validate(updateEmployeeSchema), employeeController.updateEmployee);

/**
 * @route   DELETE /api/v1/employees/:id
 * @desc    Delete employee
 * @access  HR Admin
 */
router.delete('/:id', isHRAdmin, employeeController.deleteEmployee);

/**
 * @route   POST /api/v1/employees/:id/skills
 * @desc    Add or update employee skill
 * @access  HR
 */
router.post('/:id/skills', isHR, validate(addSkillSchema), employeeController.addSkill);

/**
 * @route   GET /api/v1/employees/:id/skills/evolution
 * @desc    Get skill evolution history
 * @access  HR
 */
router.get('/:id/skills/evolution', isHR, employeeController.getSkillEvolution);

/**
 * @route   POST /api/v1/employees/:id/contracts
 * @desc    Add contract history event
 * @access  HR Admin
 */
router.post('/:id/contracts', isHRAdmin, validate(addContractSchema), employeeController.addContractEvent);

module.exports = router;
