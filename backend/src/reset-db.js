import { resetDatabase } from './database.js';

const databaseFile = resetDatabase();
console.log(`Порожню базу даних створено. Робочі таблиці готові до заповнення: ${databaseFile}`);
