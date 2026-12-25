const Employee = require('./employee.model');
const logger = require('../../shared/utils/logger');

/**
 * Employee Service - Business logic layer
 */
class EmployeeService {
    /**
     * Get employees with pagination and filters
     */
    async getEmployees(queryParams) {
        const {
            page = 1,
            limit = 20,
            department,
            position,
            status,
            search
        } = queryParams;

        const skip = (page - 1) * limit;

        // Build query
        const query = {};

        if (department) {
            query['professionalInfo.department'] = department;
        }
        
        if (position) {
            query['professionalInfo.position'] = position;
        }

        if (status) {
            query['professionalInfo.status'] = status;
        }

        if (search) {
            query.$text = { $search: search };
        }

        const [employees, total] = await Promise.all([
            Employee.find(query)
                .select('-__v')
                .populate('professionalInfo.managerId', 'employeeId personalInfo.firstName personalInfo.lastName')
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 })
                .lean(),
            Employee.countDocuments(query)
        ]);

        return {
            data: employees,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        };
    }

    /**
     * Get employee by ID
     */
    async getEmployeeById(id) {
        const employee = await Employee.findById(id)
            .populate('professionalInfo.managerId', 'employeeId personalInfo.firstName personalInfo.lastName')
            .lean();

        if (!employee) {
            const error = new Error('Employee not found');
            error.statusCode = 404;
            throw error;
        }

        return employee;
    }

    /**
     * Normalize flat fields to nested MongoDB structure
     * Accepts both flat {firstName, lastName, ...} and nested {personalInfo: {...}, professionalInfo: {...}}
     */
    normalizeFlatToNested(data) {
        // If already nested, return as-is
        if (data.personalInfo || data.professionalInfo) {
            return data;
        }

        // Map flat fields to nested structure
        const normalized = {};

        if (data.firstName || data.lastName || data.email || data.phone || data.dateOfBirth || data.address) {
            normalized.personalInfo = {
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                phone: data.phone,
                dateOfBirth: data.dateOfBirth,
                address: data.address,
            };
        }

        if (data.position || data.department || data.hireDate || data.contractType || data.status || data.salary) {
            normalized.professionalInfo = {
                position: data.position,
                department: data.department,
                startDate: data.hireDate || data.startDate,
                contractType: data.contractType || 'CDI',
                status: data.status || 'ACTIVE',
                salary: data.salary,
            };
        }

        if (data.skills) {
            normalized.skills = data.skills;
        }

        return Object.keys(normalized).length > 0 ? normalized : data;
    }

    /**
     * Create employee
     */
    async createEmployee(employeeData) {
        // Normalize flat → nested
        const normalizedData = this.normalizeFlatToNested(employeeData);

        // Check if email already exists
        const email = normalizedData.personalInfo?.email || employeeData.email;
        const existingEmployee = await Employee.findOne({ 'personalInfo.email': email });
        if (existingEmployee) {
            const error = new Error('Email already exists');
            error.statusCode = 409;
            throw error;
        }

        const employee = new Employee(normalizedData);
        await employee.save();

        logger.info(`Employee created: ${employee.employeeId}`);
        return employee.toObject();
    }

    /**
     * Update employee
     */
    async updateEmployee(id, updateData) {
        const employee = await Employee.findById(id);

        if (!employee) {
            const error = new Error('Employee not found');
            error.statusCode = 404;
            throw error;
        }

        // Merge updates
        if (updateData.personalInfo) {
            employee.personalInfo = { ...employee.personalInfo, ...updateData.personalInfo };
        }
        if (updateData.professionalInfo) {
            employee.professionalInfo = { ...employee.professionalInfo, ...updateData.professionalInfo };
        }
        if (updateData.skills) {
            employee.skills = { ...employee.skills, ...updateData.skills };
        }

        employee.updatedAt = new Date();
        await employee.save();

        logger.info(`Employee updated: ${employee.employeeId}`);
        return employee.toObject();
    }

    /**
     * Add or update skill
     */
    async addSkill(id, type, skillData) {
        const employee = await Employee.findById(id);

        if (!employee) {
            const error = new Error('Employee not found');
            error.statusCode = 404;
            throw error;
        }

        if (!employee.skills) {
            employee.skills = { technical: [], softSkills: [], languages: [] };
        }

        const skillArray = employee.skills[type];

        // Check if skill already exists
        if (type === 'languages') {
            const existingIndex = skillArray.findIndex(s => s.language === skillData.language);
            if (existingIndex >= 0) {
                // Update existing
                skillArray[existingIndex] = { ...skillData, lastUpdated: new Date() };
            } else {
                // Add new
                skillArray.push({ ...skillData, lastUpdated: new Date() });
            }
        } else {
            const existingIndex = skillArray.findIndex(s => s.name === skillData.name);
            if (existingIndex >= 0) {
                // Update existing
                skillArray[existingIndex] = { ...skillData, lastUpdated: new Date() };
            } else {
                // Add new
                skillArray.push({ ...skillData, lastUpdated: new Date() });
            }
        }

        employee.updatedAt = new Date();
        await employee.save();

        logger.info(`Skill added to employee ${employee.employeeId}: ${type}`);
        return employee.toObject();
    }

    /**
     * Add contract history event
     */
    async addContractEvent(id, contractData) {
        const employee = await Employee.findById(id);

        if (!employee) {
            const error = new Error('Employee not found');
            error.statusCode = 404;
            throw error;
        }

        employee.contractHistory.push(contractData);
        employee.updatedAt = new Date();
        await employee.save();

        logger.info(`Contract event added to employee ${employee.employeeId}: ${contractData.type}`);
        return employee.toObject();
    }

    /**
     * Search employees by skill
     */
    async searchBySkill(skillName, department = null) {
        const query = {
            $or: [
                { 'skills.technical.name': { $regex: skillName, $options: 'i' } },
                { 'skills.softSkills.name': { $regex: skillName, $options: 'i' } }
            ]
        };

        if (department) {
            query['professionalInfo.department'] = department;
        }

        const employees = await Employee.find(query)
            .select('employeeId personalInfo professionalInfo.position professionalInfo.department skills')
            .lean();

        return employees;
    }

    /**
     * Get employee statistics
     */
    async getStatistics() {
        const [
            total,
            byDepartment,
            byStatus,
            avgTenure,
            topSkills
        ] = await Promise.all([
            // Total employees
            Employee.countDocuments(),

            // By department
            Employee.aggregate([
                {
                    $group: {
                        _id: '$professionalInfo.department',
                        count: { $sum: 1 }
                    }
                }
            ]),

            // By status
            Employee.aggregate([
                {
                    $group: {
                        _id: '$professionalInfo.status',
                        count: { $sum: 1 }
                    }
                }
            ]),

            // Average tenure (in months)
            Employee.aggregate([
                {
                    $match: { 'professionalInfo.status': 'ACTIVE' }
                },
                {
                    $project: {
                        tenure: {
                            $divide: [
                                { $subtract: [new Date(), '$professionalInfo.startDate'] },
                                1000 * 60 * 60 * 24 * 30 // Convert to months
                            ]
                        }
                    }
                },
                {
                    $group: {
                        _id: null,
                        avgTenure: { $avg: '$tenure' }
                    }
                }
            ]),

            // Top skills
            Employee.aggregate([
                { $unwind: '$skills.technical' },
                {
                    $group: {
                        _id: '$skills.technical.name',
                        count: { $sum: 1 },
                        avgLevel: { $avg: '$skills.technical.level' }
                    }
                },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ])
        ]);

        return {
            total,
            byDepartment: byDepartment.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            byStatus: byStatus.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            averageTenure: avgTenure[0]?.avgTenure || 0,
            topSkills: topSkills.map(skill => ({
                skill: skill._id,
                count: skill.count,
                avgLevel: Math.round(skill.avgLevel * 10) / 10
            }))
        };
    }
    /**
     * Delete employee
     */
    async deleteEmployee(id) {
        const employee = await Employee.findByIdAndDelete(id);

        if (!employee) {
            const error = new Error('Employee not found');
            error.statusCode = 404;
            throw error;
        }

        logger.info(`Employee deleted: ${employee.employeeId}`);
        return { success: true, message: 'Employee deleted' };
    }
}

module.exports = new EmployeeService();
