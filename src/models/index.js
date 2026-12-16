const { Sequelize, DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = require('./user')(sequelize, DataTypes);
const Book = require('./book')(sequelize, DataTypes);
const Category = require('./category')(sequelize, DataTypes);
const BookCategory = require('./bookCategory')(sequelize, DataTypes);
const ReadingSession = require('./readingSession')(sequelize, DataTypes);
const JournalEntry = require('./journalEntry')(sequelize, DataTypes);
const Review = require('./review')(sequelize, DataTypes);

const db = {
  User,
  Book,
  Category,
  BookCategory,
  ReadingSession,
  JournalEntry,
  Review,
};

Object.values(db).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
