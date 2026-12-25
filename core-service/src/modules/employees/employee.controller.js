const employeeService = require('./employee.service');
const logger = require('../../shared/utils/logger');

/**
 * Employee Controller - HTTP request handlers
 */
class EmployeeController {
    /**
     * Get all employees with pagination and filters
     * GET /api/v1/employees?page=1&limit=20&department=Engineering&status=ACTIVE&search=john
     */
    async getEmployees(req, res, next) {
        try {
            const result = await employeeService.getEmployees(req.query);

            res.status(200).json({
                success: true,
                ...result,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get employee by ID
     * GET /api/v1/employees/:id
     */
    async getEmployeeById(req, res, next) {
        try {
            const employee = await employeeService.getEmployeeById(req.params.id);

            res.status(200).json({
                success: true,
                data: employee,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Create new employee
     * POST /api/v1/employees
     */
    async createEmployee(req, res, next) {
        try {
            const employee = await employeeService.createEmployee(req.body);

            res.status(201).json({
                success: true,
                message: 'Employee created successfully',
                data: employee,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Update employee
     * PATCH /api/v1/employees/:id
     */
    async updateEmployee(req, res, next) {
        try {
            const employee = await employeeService.updateEmployee(req.params.id, req.body);

            res.status(200).json({
                success: true,
                message: 'Employee updated successfully',
                data: employee,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Add or update skill
     * POST /api/v1/employees/:id/skills
     */
    async addSkill(req, res, next) {
        try {
            const { type, skill } = req.body;
            const employee = await employeeService.addSkill(req.params.id, type, skill);

            res.status(200).json({
                success: true,
                message: 'Skill added successfully',
                data: employee,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get skill evolution history
     * GET /api/v1/employees/:id/skills/evolution?skillName=JavaScript
     */
    async getSkillEvolution(req, res, next) {
        try {
            const { skillName } = req.query;
            const employee = await employeeService.getEmployeeById(req.params.id);

            // Extract skill history from contractHistory and skills
            const history = [];

            // Current skill level
            const technicalSkill = employee.skills?.technical?.find(s => s.name === skillName);
            const softSkill = employee.skills?.softSkills?.find(s => s.name === skillName);

            if (technicalSkill) {
                history.push({
                    level: technicalSkill.level,
                    date: technicalSkill.lastUpdated
                });
            } else if (softSkill) {
                history.push({
                    level: softSkill.level,
                    date: softSkill.lastUpdated
                });
            }

            res.status(200).json({
                success: true,
                skillName,
                history: history.sort((a, b) => new Date(a.date) - new Date(b.date)),
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Add contract history event
     * POST /api/v1/employees/:id/contracts
     */
    async addContractEvent(req, res, next) {
        try {
            const employee = await employeeService.addContractEvent(req.params.id, req.body);

            res.status(200).json({
                success: true,
                message: 'Contract event added successfully',
                data: employee,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Search employees by skill
     * GET /api/v1/employees/search?skill=JavaScript&department=Engineering
     */
    async searchBySkill(req, res, next) {
        try {
            const { skill, department } = req.query;

            if (!skill) {
                return res.status(400).json({
                    success: false,
                    error: 'Bad Request',
                    message: 'Skill parameter is required',
                    timestamp: new Date().toISOString()
                });
            }

            const employees = await employeeService.searchBySkill(skill, department);

            res.status(200).json({
                success: true,
                data: employees,
                count: employees.length,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get employee statistics
     * GET /api/v1/employees/stats
     */
    async getStatistics(req, res, next) {
        try {
            const stats = await employeeService.getStatistics();

            res.status(200).json({
                success: true,
                data: stats,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }
    /**
     * Delete employee
     * DELETE /api/v1/employees/:id
     */
    async deleteEmployee(req, res, next) {
        try {
            const result = await employeeService.deleteEmployee(req.params.id);

            res.status(200).json({
                success: true,
                message: 'Employee deleted successfully',
                data: result,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new EmployeeController();
