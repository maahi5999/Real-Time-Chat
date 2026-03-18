const Room = require('../models/Room');
const Message = require('../models/Message');
const User = require('../models/User');

exports.createRoom = async (req, res) => {
  try {
    const { name, description, isPrivate } = req.body;

    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: 'Please provide a room name' });
    }

    const room = await Room.create({
      name,
      description,
      isPrivate: isPrivate || false,
      owner: req.user.id,
      members: [{ user: req.user.id }],
      moderators: [req.user.id],
    });

    const populatedRoom = await room.populate('owner', 'username avatar');

    res.status(201).json({
      success: true,
      room: populatedRoom,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const rooms = await Room.find({ isPrivate: false })
      .populate('owner', 'username avatar')
      .populate('lastMessage')
      .sort({ lastActivityAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      rooms,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUserRooms = async (req, res) => {
  try {
    const rooms = await Room.find({
      'members.user': req.user.id,
    })
      .populate('owner', 'username avatar')
      .populate('lastMessage')
      .sort({ lastActivityAt: -1 });

    res.status(200).json({
      success: true,
      rooms,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRoomById = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id)
      .populate('owner', 'username avatar')
      .populate('members.user', 'username avatar status');

    if (!room) {
      return res
        .status(404)
        .json({ success: false, message: 'Room not found' });
    }

    res.status(200).json({
      success: true,
      room,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.joinRoom = async (req, res) => {
  try {
    const { roomId } = req.body;

    const room = await Room.findByIdAndUpdate(
      roomId,
      {
        $addToSet: {
          members: { user: req.user.id },
        },
      },
      { new: true }
    ).populate('owner', 'username avatar');

    res.status(200).json({
      success: true,
      room,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.leaveRoom = async (req, res) => {
  try {
    const { roomId } = req.body;

    const room = await Room.findByIdAndUpdate(
      roomId,
      {
        $pull: {
          members: { user: req.user.id },
        },
      },
      { new: true }
    );

    res.status(200).json({
      success: true,
      room,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateRoom = async (req, res) => {
  try {
    const { name, description, avatar } = req.body;

    const room = await Room.findById(req.params.id);

    if (!room) {
      return res
        .status(404)
        .json({ success: false, message: 'Room not found' });
    }

    if (room.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this room',
      });
    }

    const updatedRoom = await Room.findByIdAndUpdate(
      req.params.id,
      { name, description, avatar },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      room: updatedRoom,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteRoom = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);

    if (!room) {
      return res
        .status(404)
        .json({ success: false, message: 'Room not found' });
    }

    if (room.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this room',
      });
    }

    // Delete all messages in the room
    await Message.deleteMany({ room: req.params.id });

    // Delete the room
    await Room.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Room deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
