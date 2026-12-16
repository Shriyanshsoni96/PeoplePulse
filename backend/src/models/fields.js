// Shared field definitions.
const text = { type: String, required: true, trim: true };
const id = { type: String, required: true, unique: true, immutable: true };
const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };
const balance = { type: Number, required: true, min: 0, validate: wholeNumber };
const optionalCount = { type: Number, min: 0, default: null };

const exactlyThreeQuestions = {
  type: [String],
  required: true,
  validate: {
    validator: (items) => items.length === 3 && items.every((item) => item?.trim()),
    message: '{PATH} must contain exactly three questions',
  },
};

module.exports = { text, id, wholeNumber, balance, optionalCount, exactlyThreeQuestions };
