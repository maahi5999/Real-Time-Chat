const Message = require('../models/Message');
const Room = require('../models/Room');

exports.sendMessage = async (req, res) => {
  try {
    const { content, roomId, recipientId, fileUrl, fileType, fileName } =
      req.body;

    if (!content && !fileUrl) {
      return res.status(400).json({
        success: false,
        message: 'Message content or file is required',
      });
    }

    if (!roomId && !recipientId) {
      return res.status(400).json({
        success: false,
        message: 'Room ID or Recipient ID is required',
      });
    }

    const message = await Message.create({
      content,
      sender: req.user.id,
      room: roomId,
      recipient: recipientId,
      fileUrl,
      fileType,
      fileName,
    });

    const populatedMessage = await message
      .populate('sender', 'username avatar')
      .populate('recipient', 'username avatar');

    // Update room's last activity
    if (roomId) {
      await Room.findByIdAndUpdate(roomId, {
        lastMessage: message._id,
        lastActivityAt: new Date(),
      });
    }

    res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const { roomId, recipientId, limit = 50, skip = 0 } = req.query;

    if (!roomId && !recipientId) {
      return res.status(400).json({
        success: false,
        message: 'Room ID or Recipient ID is required',
      });
    }

    let query = {};

    if (roomId) {
      query.room = roomId;
    } else if (recipientId) {
      query.$or = [
        { sender: req.user.id, recipient: recipientId },
        { sender: recipientId, recipient: req.user.id },
      ];
    }

    const messages = await Message.find(query)
      .populate('sender', 'username avatar')
      .populate('recipient', 'username avatar')
      .sort({ createdAt: 1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    const total = await Message.countDocuments(query);

    res.status(200).json({
      success: true,
      messages,
      total,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Content is required',
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res
        .status(404)
        .json({ success: false, message: 'Message not found' });
    }

    if (message.sender.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to edit this message',
      });
    }

    const updatedMessage = await Message.findByIdAndUpdate(
      messageId,
      { content, isEdited: true, editedAt: new Date() },
      { new: true }
    )
      .populate('sender', 'username avatar')
      .populate('recipient', 'username avatar');

    res.status(200).json({
      success: true,
      message: updatedMessage,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);

    if (!message) {
      return res
        .status(404)
        .json({ success: false, message: 'Message not found' });
    }

    if (message.sender.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this message',
      });
    }

    await Message.findByIdAndDelete(messageId);

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({
        success: false,
        message: 'Emoji is required',
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res
        .status(404)
        .json({ success: false, message: 'Message not found' });
    }

    if (!message.reactions.has(emoji)) {
      message.reactions.set(emoji, []);
    }

    const reactions = message.reactions.get(emoji);
    if (!reactions.includes(req.user.id)) {
      reactions.push(req.user.id);
    }

    message.reactions.set(emoji, reactions);
    await message.save();

    const updatedMessage = await message
      .populate('sender', 'username avatar')
      .populate('recipient', 'username avatar');

    res.status(200).json({
      success: true,
      message: updatedMessage,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({
        success: false,
        message: 'Emoji is required',
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res
        .status(404)
        .json({ success: false, message: 'Message not found' });
    }

    if (message.reactions.has(emoji)) {
      const reactions = message.reactions.get(emoji);
      const index = reactions.indexOf(req.user.id);
      if (index > -1) {
        reactions.splice(index, 1);
      }

      if (reactions.length === 0) {
        message.reactions.delete(emoji);
      } else {
        message.reactions.set(emoji, reactions);
      }

      await message.save();
    }

    const updatedMessage = await message
      .populate('sender', 'username avatar')
      .populate('recipient', 'username avatar');

    res.status(200).json({
      success: true,
      message: updatedMessage,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
