const { Router } = require('express');
const { validate } = require('../middleware/validate');
const { EmployeeParams } = require('../schemas/hrCopilot');
const { listEmployees, getEmployee } = require('../controllers/employeeController');

const router = Router();
router.get('/', listEmployees);
router.get('/:employeeId', validate({ params: EmployeeParams }), getEmployee);

module.exports = router;
