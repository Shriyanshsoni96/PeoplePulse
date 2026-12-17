const { Employee } = require('../models');
const { AppError } = require('../utils/errors');

// Fields are listed explicitly so that new model fields are never exposed by accident.
const summary = ({ employeeId, name, role, department }) => ({ employeeId, name, role, department });
const profile = (employee) => ({
  ...summary(employee),
  onProbation: employee.onProbation,
  leaveBalance: { CL: employee.leaveBalance.CL, EL: employee.leaveBalance.EL },
});

async function listEmployees(req, res) {
  const employees = await Employee.find().sort('employeeId').limit(100).lean();
  res.json({ success: true, traceId: req.traceId, data: employees.map(summary) });
}

async function getEmployee(req, res) {
  const employee = await Employee.findOne({ employeeId: req.valid.params.employeeId }).lean();
  if (!employee) throw new AppError(404, 'EMPLOYEE_NOT_FOUND', 'The employee was not found.');
  res.json({ success: true, traceId: req.traceId, data: profile(employee) });
}

module.exports = { listEmployees, getEmployee };
