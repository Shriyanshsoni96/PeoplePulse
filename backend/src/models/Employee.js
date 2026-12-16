const { Schema, model } = require('mongoose');
const { text, id, balance } = require('./fields');

const employeeSchema = new Schema(
  {
    employeeId: id,
    name: text,
    role: text,
    department: text,
    onProbation: { type: Boolean, required: true },
    leaveBalance: { CL: balance, EL: balance },
  },
  { timestamps: true },
);

module.exports = model('Employee', employeeSchema, 'employees');
