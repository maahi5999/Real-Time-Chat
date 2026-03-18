const express = require('express');
const {
  register,
  login,
  getCurrentUser,
  updateProfile,
  addFriend,
  blockUser,
  searchUsers,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getCurrentUser);
router.put('/profile', protect, updateProfile);
router.post('/friends', protect, addFriend);
router.post('/block', protect, blockUser);
router.get('/search', protect, searchUsers);

module.exports = router;
