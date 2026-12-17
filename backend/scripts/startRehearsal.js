// Runs the normal server on the test database, in any shell. dotenv does not override
// variables that are already set.
process.env.MONGODB_DB_NAME = require('./testDatabase').TEST_DB;
require('../src/server');
