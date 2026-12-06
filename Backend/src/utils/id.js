const { customAlphabet } = require('nanoid');

// URL-safe alphabet without easily-confused characters (no 0/O, 1/I/l)
const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nanoid = customAlphabet(alphabet, 8);

module.exports.newShortId = () => nanoid();
