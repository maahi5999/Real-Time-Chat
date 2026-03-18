const express = require('express');
const {
  createRoom,
  getRooms,
  getUserRooms,
  getRoomById,
  joinRoom,
  leaveRoom,
  updateRoom,
  deleteRoom,
} = require('../controllers/roomController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/', createRoom);
router.get('/', getRooms);
router.get('/user/rooms', getUserRooms);
router.get('/:id', getRoomById);
router.post('/join', joinRoom);
router.post('/leave', leaveRoom);
router.put('/:id', updateRoom);
router.delete('/:id', deleteRoom);

module.exports = router;
